import Phaser from "phaser";
import { COMPANIONS } from "../faille/companions";
import { onResize } from "../layout";
import {
  loadSave,
  ownedCompanions,
  selectedCompanion,
  urlFlags,
  writeSave,
  type Save,
} from "../progress";
import { playSfx } from "../sfx";
import { FX } from "../sprites";
import { TERRITORIES, TERRITORY_ORDER, type CompanionId, type TerritoryId } from "../territories";
import { tr } from "../i18n";
import { addLabel, addLangToggle, HINT_TEXT, type Label } from "../ui";
import type { TouchBinding, TouchScene } from "./TouchScene";

const CARD = { w: 136, h: 190, gap: 14, y: 84 };
/** Backdrop width: wider than any landscape screen, so a resize never shows its edge. */
const SPAN = 2400;

export class MapScene extends Phaser.Scene {
  private save!: Save;
  private owned!: CompanionId[];
  private hint!: Label;
  private selected = 0;
  private cards: Phaser.GameObjects.Container[] = [];
  private frame!: Phaser.GameObjects.Graphics;

  constructor() {
    super("Map");
  }

  create(): void {
    this.save = loadSave();
    const { admin } = urlFlags();
    this.owned = ownedCompanions(this.save, admin);
    const active = selectedCompanion(this.save, admin);
    this.cards = [];
    this.selected = Math.max(
      0,
      TERRITORY_ORDER.findIndex((t) => TERRITORIES[t].companion === active),
    );

    const bg = this.add.graphics();
    bg.fillStyle(0x100030, 0.55).fillRect(0, 0, SPAN, SPAN);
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

    const title = addLabel(this, 0, 22, tr("mapTitle"), { scale: 2 }).setOrigin(0.5);
    const loot = addLabel(
      this,
      0,
      44,
      tr("mapLoot", { seve: this.save.seve, eclat: this.save.eclat }),
      { color: 0xffd23f },
    ).setOrigin(0.5);
    TERRITORY_ORDER.forEach((t) => this.addCard(t, TERRITORIES[t].companion === active));
    this.frame = this.add.graphics();
    this.hint = addLabel(this, 0, 0, tr("mapHint"), HINT_TEXT).setOrigin(1, 1);
    const total = TERRITORY_ORDER.length * CARD.w + (TERRITORY_ORDER.length - 1) * CARD.gap;
    onResize(this, () => {
      const { width, height } = this.scale;
      title.setX(width / 2);
      loot.setX(width / 2);
      this.hint.setPosition(width - 8, height - 6);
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
    kb.on(E.KEY_DOWN + "ENTER", () =>
      this.choose(TERRITORIES[TERRITORY_ORDER[this.selected]!].companion),
    );
    kb.on(E.KEY_DOWN + "C", (event: KeyboardEvent) => {
      if (!event.repeat) this.close();
    });

    const touch = this.scene.get("Touch") as TouchScene;
    this.scene.bringToTop();
    this.scene.bringToTop("Touch");
    const binding: TouchBinding = {
      swapLabel: tr("swapSanctuary"),
      aim: false,
      onSwap: () => this.close(),
      ignore: (x, y) =>
        this.cards.some(
          (card) => x >= card.x && x <= card.x + CARD.w && y >= card.y && y <= card.y + CARD.h,
        ),
    };
    touch.bind(binding);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => touch.unbind(binding));
    addLangToggle(this, 8, 6);
  }

  private addCard(t: TerritoryId, active: boolean): void {
    const m = TERRITORIES[t];
    const comp = COMPANIONS[m.companion];
    const open = this.owned.includes(m.companion);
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
      addLabel(this, CARD.w / 2, 12, comp.name.split(",")[0]!, { scale: 2 })
        .setOrigin(0.5, 0)
        .setAlpha(open ? 1 : 0.5),
    );
    const state = active ? tr("companionActive") : open ? tr("companionChoose") : tr("locked");
    c.add(
      addLabel(this, CARD.w / 2, CARD.h - 13, state, {
        color: active ? 0xa6f57e : open ? 0xffd23f : 0xa49fc8,
      }).setOrigin(0.5),
    );
    // the captive companion, silhouetted until rescued
    const pet = this.add.sprite(CARD.w / 2, 74, comp.texture).setScale(2);
    pet.play(comp.idle);
    if (!open) pet.setTint(0x100030).setAlpha(0.8);
    c.add(pet);
    c.add(
      addLabel(this, CARD.w / 2, 148, m.name, {
        ...HINT_TEXT,
        align: "center",
        wrap: CARD.w - 12,
      }).setOrigin(0.5),
    );
    c.add(
      addLabel(this, CARD.w / 2, 101, tr(m.companion), {
        wrap: CARD.w - 8,
        align: "center",
      })
        .setOrigin(0.5, 0)
        .setAlpha(open ? 1 : 0.6),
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
      this.selected = i;
      this.choose(m.companion);
    });
    this.cards.push(c);
  }

  private choose(id: CompanionId): void {
    if (!this.owned.includes(id)) {
      this.cameras.main.shake(120, 0.004);
      playSfx(this, "ui-deny");
      return;
    }
    if (!writeSave({ ...this.save, selectedCompanion: id })) {
      this.hint.setText(tr("companionSaveFailed"));
      playSfx(this, "ui-deny");
      return;
    }
    playSfx(this, "companion-join");
    this.close();
  }

  private close(): void {
    this.scene.stop().resume("Sanctuary");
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
