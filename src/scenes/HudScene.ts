import Phaser from "phaser";
import type { PickupKind } from "../sprites";
import { onResize } from "../layout";
import { cycleVolume, playSfx, soundPrefs } from "../sfx";
import { tr } from "../i18n";
import type { ToolId } from "../territories";
import { drawMinimap, minimapSize, type MinimapView } from "./hud/minimap";
import { addLabel, HINT_TEXT, type Label } from "../ui";

export interface HudTool {
  id: ToolId;
  key: number;
  name: string;
  locked: boolean;
  /** Recharge, 0..1 (1 = ready). */
  ready: number;
}

export interface HudState {
  territory: string;
  /** The run flow's line: "Vague 2/3", or the room's name. */
  label: string;
  /** Rooms of the level map, null for a single arena. */
  minimap: MinimapView | null;
  hp: number;
  hpMax: number;
  /** Null while the Graine can't be hurt (caged in the Cœur, or not in the room): no bar. */
  seedHp: number | null;
  seedMax: number;
  loot: Record<PickupKind, number>;
  buffs: string[];
  tools: HudTool[];
  /** Assaut d'équipe gauge, 0..1. */
  assault: number;
  /** Team order, when there is a team. */
  order: string | null;
  boss: { name: string; hp: number; hpMax: number } | null;
  /** The touch overlay draws its own buttons. */
  touch: boolean;
}

const SLOT = 20;
/** The level map's right edge, from the screen's: the touch arm buttons take a column there. */
const MINIMAP_AT = { top: 50, margin: 8, touchMargin: 52 };
/** The sound button, right of the Graine-Lumière bar (clear of the touch buttons on the right). */
const SOUND_BUTTON = { x: 184, y: 18, w: 18, h: 14 };

// Runs on top of the Faille Noire, on its own camera, so the world camera's
// filters (bloom, grade, vignette) never blur the interface.
export class HudScene extends Phaser.Scene {
  private source?: () => HudState;
  private text!: Label;
  private status!: Label;
  private banner!: Label;
  private bossName!: Label;
  private orderText!: Label;
  private bars!: Phaser.GameObjects.Graphics;
  private hint!: Label;
  private icons: Phaser.GameObjects.Image[] = [];
  private keys: Label[] = [];
  private choice: Phaser.GameObjects.Container | null = null;
  private fiche: Phaser.GameObjects.Container | null = null;
  private pending: [string, number] | null = null;
  /** False until create() has run: Game calls in right after launching, before it does. */
  private ready = false;
  private soundRect = new Phaser.Geom.Rectangle();
  private crosshair!: Phaser.GameObjects.Image;
  /** The crosshair replaces the system cursor (desktop, no dialog open). */
  private aiming = false;
  private pointerIn = true;

  constructor() {
    super("Hud");
  }

  bind(source: () => HudState): void {
    this.source = source;
  }

  create(): void {
    this.ready = false;
    this.icons = [];
    this.keys = [];
    this.choice = this.fiche = null;
    this.aiming = false;
    this.pointerIn = true;
    this.bars = this.add.graphics();
    // drawn by the HUD so the world camera's filters and zoom never blur it
    this.crosshair = this.add
      .image(0, 0, "crosshair", 0)
      .setOrigin(7.5 / 16)
      .setDepth(10001)
      .setVisible(false);
    this.input.on(Phaser.Input.Events.GAME_OUT, () => (this.pointerIn = false));
    this.input.on(Phaser.Input.Events.GAME_OVER, () => (this.pointerIn = true));
    const sound = this.add
      .zone(0, 0, SOUND_BUTTON.w, SOUND_BUTTON.h)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    sound.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => cycleVolume(this));
    this.text = addLabel(this, 8, 6, "");
    this.status = addLabel(this, 8, 34, "", { color: 0xffd23f });
    this.bossName = addLabel(this, 0, 0, "").setOrigin(0.5, 1);
    this.orderText = addLabel(this, 0, 0, "").setOrigin(1, 0);
    this.banner = addLabel(this, 0, 0, "", { scale: 2, align: "center" })
      .setOrigin(0.5)
      .setAlpha(0);
    this.hint = addLabel(this, 0, 0, tr("hudHint"), HINT_TEXT).setOrigin(1, 1);
    onResize(this, () => {
      this.soundRect.setTo(SOUND_BUTTON.x, SOUND_BUTTON.y, SOUND_BUTTON.w, SOUND_BUTTON.h);
      sound.setPosition(this.soundRect.x, this.soundRect.y);
      this.bossName.setPosition(this.scale.width / 2, 30);
      this.orderText.setPosition(this.scale.width - 8, 34);
      this.choice?.setPosition(this.scale.width / 2, this.scale.height / 2);
      this.banner.setPosition(this.scale.width / 2, this.scale.height / 2 - 50);
      this.hint.setPosition(this.scale.width - 8, this.scale.height - 6);
    });
    this.ready = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ready = false;
      // the canvas is shared: give the other scenes their cursor back
      this.input.setDefaultCursor("");
    });
    if (this.pending) this.showBanner(...this.pending);
  }

  private updateCrosshair(touch: boolean): void {
    // dialogs get the system cursor back, for their buttons
    const aiming = !touch && !this.choice;
    if (aiming !== this.aiming) {
      this.aiming = aiming;
      this.input.setDefaultCursor(aiming ? "none" : "");
    }
    const p = this.input.activePointer;
    // over a button the hand cursor shows instead
    const show = aiming && this.pointerIn && !this.onButton(p.x, p.y);
    this.crosshair
      .setVisible(show)
      .setPosition(Math.round(p.x), Math.round(p.y))
      .setFrame(p.leftButtonDown() ? 1 : 0);
  }

  /** True over the sound button, so the click doesn't also fire the Lance-Graines. */
  onButton(x: number, y: number): boolean {
    return this.sys.isActive() && this.soundRect.contains(x, y);
  }

  showBanner(text: string, hideAfter = 2200): void {
    if (!this.ready) {
      this.pending = [text, hideAfter];
      return;
    }
    this.pending = null;
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setAlpha(0).setScale(1.4);
    this.tweens.add({
      targets: this.banner,
      alpha: 1,
      scale: 1,
      duration: 260,
      ease: "Back.easeOut",
    });
    if (hideAfter)
      this.tweens.add({ targets: this.banner, alpha: 0, delay: hideAfter, duration: 400 });
  }

  /** A dialog with buttons (the palier: go on or go home). */
  showChoice(title: string, options: string[], onPick: (i: number) => void): void {
    this.hideChoice();
    const { width, height } = this.scale;
    const c = this.add.container(width / 2, height / 2);
    const w = 260;
    const h = 46 + options.length * 24;
    const bg = this.add.graphics();
    bg.fillStyle(0x100030, 0.88).fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    bg.lineStyle(1, 0xffd23f, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, 6);
    c.add(bg);
    c.add(addLabel(this, 0, -h / 2 + 16, title, { color: 0xffd23f }).setOrigin(0.5));
    options.forEach((label, i) => {
      const y = -h / 2 + 42 + i * 24;
      const text = addLabel(this, 0, y, label).setOrigin(0.5);
      const btn = this.add
        .rectangle(0, y, text.width + 16, 18, 0x2a1f4d)
        .setInteractive({ useHandCursor: true });
      btn.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => onPick(i));
      btn.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
        text.setColor(0xffd23f);
        playSfx(this, "ui-click");
      });
      btn.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => text.setColor(0xf0ffff));
      c.add([btn, text]);
    });
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: "Back.easeOut" });
    this.choice = c;
  }

  hideChoice(): void {
    this.choice?.destroy();
    this.choice = null;
  }

  /** The short card presenting a monster on its first appearance. */
  showFiche(name: string, text: string, texture: string): void {
    this.fiche?.destroy();
    const { width } = this.scale;
    const w = 230;
    const c = this.add.container(width + w, 70);
    const body = addLabel(this, -w + 44, 20, text, { wrap: w - 52 });
    // the card grows with the description (bosses get two or three lines more)
    const h = Math.max(52, body.y + body.height + 6);
    const bg = this.add.graphics();
    bg.fillStyle(0x100030, 0.85).fillRoundedRect(-w, 0, w, h, 5);
    bg.lineStyle(1, 0xf050f8, 0.9).strokeRoundedRect(-w, 0, w, h, 5);
    c.add(bg);
    // bosses are drawn big: shrink their portrait to fit the card
    const portrait = this.add.sprite(-w + 22, h / 2, texture, 0);
    c.add(portrait.setScale(Math.min(1, 40 / Math.max(portrait.width, portrait.height))));
    c.add(addLabel(this, -w + 44, 6, name, { color: 0xf050f8 }));
    c.add(body);
    this.fiche = c;
    this.tweens.chain({
      targets: c,
      tweens: [
        { x: width - 8, duration: 350, ease: "Back.easeOut" },
        { x: width + w, delay: 4200, duration: 350, ease: "Quad.easeIn" },
      ],
      onComplete: () => c.destroy(),
    });
  }

  override update(): void {
    const s = this.source?.();
    if (!s) return;
    const { width, height } = this.scale;
    this.hint.setVisible(!s.touch);
    this.text.setText(
      tr("hudLine", {
        territory: s.territory,
        label: s.label,
        seve: s.loot.seve,
        eclat: s.loot.eclat,
      }),
    );
    this.status.setText(s.buffs.join("  "));
    this.orderText.setText(s.order ? tr("hudOrder", { order: s.order }) : "");

    const g = this.bars.clear();
    // Constantine: pink pips (Coral mascot colour), with a bevel
    for (let i = 0; i < s.hpMax; i++) {
      const x = 8 + i * 11;
      g.fillStyle(0x100030).fillRect(x, 21, 10, 9);
      if (i < s.hp) {
        g.fillStyle(0xc42aa6).fillRect(x + 1, 22, 8, 7);
        g.fillStyle(0xff47d7).fillRect(x + 1, 22, 8, 5);
        g.fillStyle(0xff9bea).fillRect(x + 2, 23, 3, 1);
      } else {
        g.fillStyle(0x2a1f4d).fillRect(x + 1, 22, 8, 7);
      }
    }
    // Graine-Lumière bar
    if (s.seedHp !== null) this.drawSeedBar(g, 14 + s.hpMax * 11, s.seedHp, s.seedMax);

    this.drawSoundButton(g);
    if (s.minimap?.rooms.length) {
      const size = minimapSize(s.minimap);
      const margin = s.touch ? MINIMAP_AT.touchMargin : MINIMAP_AT.margin;
      drawMinimap(g, s.minimap, width - margin - size.w, MINIMAP_AT.top);
    }
    this.updateCrosshair(s.touch);

    // boss bar, top centre
    this.bossName.setText(s.boss?.name ?? "");
    if (s.boss) {
      const bw = 200;
      const bx = width / 2 - bw / 2;
      g.fillStyle(0x100030).fillRect(bx - 1, 32, bw + 2, 7);
      g.fillStyle(0x6a2f9a).fillRect(bx, 33, bw, 5);
      g.fillStyle(0xf050f8).fillRect(bx, 33, (bw * Math.max(0, s.boss.hp)) / s.boss.hpMax, 5);
    }

    // arms and the Assaut gauge, bottom centre (the touch overlay has its own buttons)
    const tools = s.touch ? [] : s.tools.filter((t) => !t.locked);
    this.syncIcons(tools);
    const total = (tools.length + 1) * SLOT;
    const tx = width / 2 - total / 2;
    const ty = height - 44;
    ["lance", ...tools.map((t) => t.id)].forEach((_, i) => {
      const x = tx + i * SLOT;
      const t = i > 0 ? tools[i - 1]! : null;
      g.fillStyle(0x100030, 0.8).fillRect(x, ty, SLOT - 2, SLOT - 2);
      if (t && t.ready < 1) {
        // recharge shade drains from the top
        g.fillStyle(0x100030, 0.7).fillRect(x, ty, SLOT - 2, (SLOT - 2) * (1 - t.ready));
      }
      g.lineStyle(1, t && t.ready >= 1 ? 0xffd23f : 0x5e4d7d).strokeRect(x, ty, SLOT - 2, SLOT - 2);
      this.icons[i]!.setPosition(x + (SLOT - 2) / 2, ty + (SLOT - 2) / 2).setAlpha(
        t && t.ready < 1 ? 0.45 : 1,
      );
      this.keys[i]!.setPosition(x + 1, ty - 1).setText(t ? String(t.key) : tr("hudClick"));
    });
    if (!s.touch) {
      const ax = tx;
      const ay = ty + SLOT;
      g.fillStyle(0x100030, 0.8).fillRect(ax, ay, total - 2, 4);
      const full = s.assault >= 1;
      const pulse = full && Math.floor(this.time.now / 200) % 2;
      g.fillStyle(pulse ? 0xfff4b0 : 0xffd23f).fillRect(ax + 1, ay + 1, (total - 4) * s.assault, 2);
    }
  }

  /** The Graine-Lumière's life bar beside Constantine's pips, blinking when low. */
  private drawSeedBar(g: Phaser.GameObjects.Graphics, x0: number, hp: number, max: number): void {
    const w = 96;
    const fill = (w * hp) / max;
    const low = hp <= max * 0.3;
    g.fillStyle(0x100030).fillRect(x0, 21, w + 2, 9);
    g.fillStyle(0x2a1f4d).fillRect(x0 + 1, 22, w, 7);
    g.fillStyle(low ? 0xb02848 : 0xe89a1c).fillRect(x0 + 1, 22, fill, 7);
    g.fillStyle(low ? 0xff3e68 : 0xffd23f).fillRect(x0 + 1, 22, fill, 5);
    g.fillStyle(0xfff4b0).fillRect(x0 + 1, 23, fill, 1);
    if (low && Math.floor(this.time.now / 250) % 2)
      g.lineStyle(1, 0xff3e68).strokeRect(x0, 21, w + 2, 9);
  }

  /** A speaker: two waves at full volume, one at half, a cross when muted. */
  private drawSoundButton(g: Phaser.GameObjects.Graphics): void {
    const { x, y, width: w, height: h } = this.soundRect;
    g.fillStyle(0x100030, 0.8).fillRect(x, y, w, h);
    g.lineStyle(1, 0x5e4d7d).strokeRect(x, y, w, h);
    const cx = x + 5;
    const cy = y + h / 2;
    g.fillStyle(0xf0ffff).fillRect(cx - 2, cy - 2, 3, 4);
    g.fillTriangle(cx, cy - 2, cx + 4, cy - 5, cx + 4, cy + 5).fillTriangle(
      cx,
      cy - 2,
      cx + 4,
      cy + 5,
      cx,
      cy + 2,
    );
    const prefs = soundPrefs();
    if (prefs.mute) {
      g.lineStyle(1, 0xff3e68).lineBetween(cx + 6, cy - 3, cx + 11, cy + 3);
      g.lineBetween(cx + 6, cy + 3, cx + 11, cy - 3);
      return;
    }
    const waves = prefs.volume >= 1 ? 2 : 1;
    g.lineStyle(1, 0xffd23f);
    for (let i = 0; i < waves; i++) {
      g.beginPath();
      g.arc(cx + 4, cy, 3 + i * 3, -0.9, 0.9);
      g.strokePath();
    }
  }

  private syncIcons(tools: HudTool[]): void {
    const want = tools.length + 1;
    while (this.icons.length < want) {
      this.icons.push(this.add.image(0, 0, "tool-lance"));
      this.keys.push(addLabel(this, 0, 0, "", { ...HINT_TEXT, font: "font-tiny" }));
    }
    this.icons.forEach((img, i) => {
      const on = i < want;
      img.setVisible(on);
      this.keys[i]!.setVisible(on);
      if (on && i > 0) img.setTexture(`tool-${tools[i - 1]!.id}`);
      else if (on) img.setTexture("tool-lance");
    });
  }
}
