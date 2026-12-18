import Phaser from "phaser";
import { COMPANIONS } from "../faille/companions";
import { TOOLS } from "../faille/tools";
import { onResize } from "../layout";
import { isUnlocked, loadSave, urlFlags, type Save } from "../progress";
import { playSfx } from "../sfx";
import { FX } from "../sprites";
import {
  TERRITORIES,
  TERRITORY_ORDER,
  WAVES_PER_TERRITORY,
  type TerritoryId,
} from "../territories";
import { tr } from "../i18n";
import { addLangToggle, HINT_FONT, UI_FONT } from "../ui";
import type { TouchBinding, TouchScene } from "./TouchScene";

// The map of the Faille Noire: the four territories along the rift, in the
// order they are freed. A freed territory opens the next one and its arms.

const CARD = { w: 136, h: 190, gap: 14, y: 84 };
/** Backdrop width: wider than any landscape screen, so a resize never shows its edge. */
const SPAN = 2400;

export class MapScene extends Phaser.Scene {
  private save!: Save;
  private admin = false;
  private selected = 0;
  private cards: Phaser.GameObjects.Container[] = [];
  private frame!: Phaser.GameObjects.Graphics;

  constructor() {
    super("Map");
  }

  create(): void {
    this.save = loadSave();
    this.admin = urlFlags().admin;
    this.cards = [];
    // start on the first territory still to free
    const next = TERRITORY_ORDER.findIndex((t) => !this.save.liberated.includes(t) && this.open(t));
    this.selected = Math.max(0, next);

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x100030, 0x100030, 0x2a1f4d, 0x2a1f4d, 1).fillRect(0, 0, SPAN, SPAN);
    // the rift: a jagged crack running under the cards, glowing violet
    const crack = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const rnd = new Phaser.Math.RandomDataGenerator(["faille-map"]);
    const pts: Phaser.Math.Vector2[] = [];
    for (let x = -10; x <= SPAN; x += 22)
      pts.push(new Phaser.Math.Vector2(x, CARD.y + CARD.h / 2 + rnd.between(-10, 10)));
    crack.lineStyle(9, 0x5840ff, 0.25).strokePoints(pts);
    crack.lineStyle(3, 0xf050f8, 0.6).strokePoints(pts);
    crack.lineStyle(1, 0xffffff, 0.8).strokePoints(pts);
    this.tweens.add({ targets: crack, alpha: 0.55, duration: 1600, yoyo: true, repeat: -1 });
    this.add.particles(0, 0, "fx", {
      frame: [FX.ember, FX.dust],
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Rectangle(0, CARD.y + 60, SPAN, 70),
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      frequency: 90,
      lifespan: 2600,
      speedY: { min: -30, max: -10 },
      alpha: { start: 0.8, end: 0 },
      tint: [0xf050f8, 0x8f80ff, 0xffd23f],
      blendMode: Phaser.BlendModes.ADD,
    });

    const title = this.add
      .text(0, 22, tr("mapTitle"), { ...UI_FONT, fontSize: "18px" })
      .setOrigin(0.5);
    const loot = this.add
      .text(0, 44, tr("mapLoot", { seve: this.save.seve, eclat: this.save.eclat }), {
        ...HINT_FONT,
        color: "#FFD23F",
      })
      .setOrigin(0.5);
    TERRITORY_ORDER.forEach((t) => this.addCard(t));
    this.frame = this.add.graphics();
    const hint = this.add.text(0, 0, tr("mapHint"), HINT_FONT).setOrigin(1, 1);
    const total = TERRITORY_ORDER.length * CARD.w + (TERRITORY_ORDER.length - 1) * CARD.gap;
    onResize(this, () => {
      const { width, height } = this.scale;
      title.setX(width / 2);
      loot.setX(width / 2);
      hint.setPosition(width - 8, height - 6);
      this.cards.forEach((c, i) => c.setX(width / 2 - total / 2 + i * (CARD.w + CARD.gap)));
    });

    const kb = this.input.keyboard!;
    const E = Phaser.Input.Keyboard.Events;
    const move = (d: number) => {
      this.selected = Phaser.Math.Wrap(this.selected + d, 0, TERRITORY_ORDER.length);
      playSfx(this, "ui-click");
    };
    for (const k of ["LEFT", "Q", "A"]) kb.on(E.KEY_DOWN + k, () => move(-1));
    for (const k of ["RIGHT", "D"]) kb.on(E.KEY_DOWN + k, () => move(1));
    kb.on(E.KEY_DOWN + "ENTER", () => this.enter(TERRITORY_ORDER[this.selected]!));
    kb.on(E.KEY_DOWN + "TAB", () => this.scene.start("Sanctuary"));
    kb.addCapture("TAB");

    const touch = this.scene.get("Touch") as TouchScene;
    this.scene.bringToTop("Touch");
    const binding: TouchBinding = {
      swapLabel: tr("swapSanctuary"),
      aim: false,
      onSwap: () => this.scene.start("Sanctuary"),
    };
    touch.bind(binding);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => touch.unbind(binding));
    addLangToggle(this, 8, 6);
    this.cameras.main.fadeIn(500, 16, 0, 48);
  }

  private open(t: TerritoryId): boolean {
    return this.admin || isUnlocked(this.save, t);
  }

  private addCard(t: TerritoryId): void {
    const m = TERRITORIES[t];
    const open = this.open(t);
    const freed = this.save.liberated.includes(t);
    const c = this.add.container(0, CARD.y);
    const bg = this.add.graphics();
    const tone = Phaser.Display.Color.IntegerToColor(m.color);
    const dark = open ? tone.clone().darken(45).color : 0x1a1229;
    bg.fillStyle(0x100030, 0.9).fillRoundedRect(0, 0, CARD.w, CARD.h, 6);
    bg.fillGradientStyle(dark, dark, 0x100030, 0x100030, 1).fillRoundedRect(
      3,
      3,
      CARD.w - 6,
      CARD.h - 6,
      5,
    );
    bg.lineStyle(1, open ? m.color : 0x3a2e54, 1).strokeRoundedRect(0, 0, CARD.w, CARD.h, 6);
    c.add(bg);
    c.add(
      this.add
        .text(CARD.w / 2, 14, m.name, {
          ...UI_FONT,
          align: "center",
          wordWrap: { width: CARD.w - 12 },
        })
        .setOrigin(0.5, 0)
        .setAlpha(open ? 1 : 0.5),
    );
    c.add(
      this.add
        .text(CARD.w / 2, 44, m.family, { ...HINT_FONT, color: open ? "#F0FFFF" : "#5E4D7D" })
        .setOrigin(0.5, 0),
    );
    const palier = this.save.palier[t] ?? 0;
    const state = !open
      ? tr("locked")
      : freed
        ? tr("freed")
        : palier
          ? tr("resumeWave", { wave: palier + 1, waves: WAVES_PER_TERRITORY })
          : tr("reconquer");
    c.add(
      this.add
        .text(CARD.w / 2, CARD.h - 13, state, {
          ...UI_FONT,
          fontSize: "8px",
          color: freed ? "#A6F57E" : open ? "#FFD23F" : "#5E4D7D",
        })
        .setOrigin(0.5),
    );
    // the companion waiting at wave 2, silhouetted until purified
    const comp = COMPANIONS[m.companion];
    const won = this.save.companions.includes(m.companion);
    const pet = this.add.sprite(CARD.w / 2, 86, comp.texture).setScale(2);
    pet.play(comp.idle);
    if (!won) pet.setTint(0x100030).setAlpha(open ? 0.8 : 0.3);
    c.add(pet);
    c.add(
      this.add
        .text(CARD.w / 2, 112, won ? comp.name.split(",")[0]! : "?", {
          ...HINT_FONT,
          color: won ? "#FFD23F" : "#5E4D7D",
        })
        .setOrigin(0.5),
    );
    // arms gained when this territory opens
    m.tools.forEach((id, i) => {
      const ix = CARD.w / 2 + (i - (m.tools.length - 1) / 2) * 22;
      c.add(this.add.image(ix, 134, `tool-${id}`).setAlpha(open ? 1 : 0.25));
    });
    c.add(
      this.add
        .text(CARD.w / 2, 146, m.tools.map((id) => TOOLS[id].name).join("\n"), {
          ...HINT_FONT,
          fontSize: "6px",
          align: "center",
        })
        .setOrigin(0.5, 0)
        .setAlpha(open ? 1 : 0.3),
    );
    if (!open) {
      const lock = this.add.graphics();
      lock.fillStyle(0x5e4d7d).fillRoundedRect(CARD.w / 2 - 8, 76, 16, 12, 2);
      lock.lineStyle(2, 0x5e4d7d).strokeCircle(CARD.w / 2, 75, 5);
      c.add(lock);
    }
    const i = TERRITORY_ORDER.indexOf(t);
    c.setSize(CARD.w, CARD.h).setInteractive(
      new Phaser.Geom.Rectangle(CARD.w / 2, CARD.h / 2, CARD.w, CARD.h),
      Phaser.Geom.Rectangle.Contains,
    );
    c.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
      if (this.selected !== i) playSfx(this, "ui-click");
      this.selected = i;
    });
    c.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (this.selected === i) this.enter(t);
      this.selected = i;
    });
    this.cards.push(c);
  }

  private enter(t: TerritoryId): void {
    if (!this.open(t)) {
      this.cameras.main.shake(120, 0.004);
      playSfx(this, "ui-deny");
      return;
    }
    playSfx(this, "ui-confirm");
    this.cameras.main.fadeOut(400, 16, 0, 48);
    this.time.delayedCall(420, () => this.scene.start("Game", { territory: t }));
  }

  override update(time: number): void {
    const c = this.cards[this.selected];
    if (!c) return;
    const pulse = 0.6 + 0.4 * Math.sin(time * 0.006);
    this.frame
      .clear()
      .lineStyle(2, 0xffd23f, pulse)
      .strokeRoundedRect(c.x - 3, c.y - 3, CARD.w + 6, CARD.h + 6, 8);
    this.cards.forEach((card, i) => card.setY(CARD.y + (i === this.selected ? -4 : 0)));
  }
}
