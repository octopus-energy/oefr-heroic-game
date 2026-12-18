import Phaser from "phaser";
import { addCap, addContactShadows } from "../autotile";
import { addCameraFx, isWebGL, lit } from "../fx/render";
import { addSky, addWater } from "../fx/shaders";
import { Shadows } from "../fx/shadows";
import { createMoveKeys, facing, readMove, type Dir, type MoveKeys } from "../input";
import { isUnlocked, loadSave, urlFlags, type Save } from "../progress";
import { playSfx } from "../sfx";
import { FX, PLANT, PROP, RIFT, TILE, TILE_SIZE as T, VILLAGE } from "../sprites";
import { onResize } from "../layout";
import {
  TERRITORIES,
  TERRITORY_ORDER,
  WAVES_PER_TERRITORY,
  type TerritoryId,
} from "../territories";
import { tr } from "../i18n";
import { addLangToggle, HINT_FONT, UI_FONT } from "../ui";
import type { TouchBinding, TouchScene } from "./TouchScene";

// Le Sanctuaire: the village around l'Arbre-Mère, in 3/4 view like the Faille
// Noire. A grassy terrace and its cliff close the north, a waterfall feeds the
// pond, cottages smoke, wheat sways, butterflies and birds pass by.
//
//   T raised terrace   c cliff face   # hedge   . village ground
const MAP = [
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "cccccccccccccccccccccccccccc",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#############..#############",
];
const COLS = MAP[0]!.length;
const ROWS = MAP.length;
const W = COLS * T;
const H = ROWS * T;

const cell = (c: number, r: number): string => MAP[r]?.[c] ?? "#";
const isHedge = (c: number, r: number): boolean => cell(c, r) === "#";

type Rect = [c0: number, r0: number, c1: number, r1: number];
// Ground features, in tiles (inclusive)
const PLAZA: Rect = [11, 7, 16, 11];
const PATHS: Rect[] = [
  [9, 4, 18, 4], // the parvis in front of the Brèches
  [13, 5, 14, 6], // parvis to the plaza
  [13, 12, 14, 17], // plaza to the gate
  [1, 9, 10, 9], // west road
  [17, 9, 26, 9], // east road
  [4, 7, 4, 8], // NW cottage door
  [22, 14, 22, 15], // SE cottage door
  [15, 15, 22, 15],
];
const inRect = (c: number, r: number, [c0, r0, c1, r1]: Rect): boolean =>
  c >= c0 && c <= c1 && r >= r0 && r <= r1;
// Features in pixels
const POND = { x: 19 * T, y: 3 * T, w: 192, h: 128 };
const FIELD = { x: 2 * T, y: 11 * T, w: 192, h: 128 };
// The Brèches stand against the cliff, one per territory in TERRITORY_ORDER,
// left to right: x of each arch's centre, and the y of their sills.
const RIFT_X = [332, 408, 484, 560];
const RIFT_Y = 150;
/** Half width of the mouth: Constantine enters when her feet reach the sill inside it. */
const MOUTH = 12;
/** How close Constantine must come for a Brèche to show its name. */
const LABEL_RANGE = 90;

export interface SanctuaryData {
  /** The territory Constantine comes back from: she steps out of its Brèche. */
  from?: TerritoryId;
  /** A territory freshly opened by a liberation: its brambles part on arrival. */
  opened?: TerritoryId;
}

/** What lights up an open Brèche: its swirl, motes and glow. */
type Glow =
  | Phaser.GameObjects.Sprite
  | Phaser.GameObjects.Particles.ParticleEmitter
  | Phaser.GameObjects.PointLight;

interface Rift {
  id: TerritoryId;
  x: number;
  open: boolean;
  label: Phaser.GameObjects.Text;
}

// Late-afternoon sun from the north-west, relative to the camera centre
const SUN_OFFSET = { x: -700, y: -900 };

interface Butterfly {
  s: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  tx: number;
  ty: number;
  nextTarget: number;
  phase: number;
}

interface Flicker {
  light: Phaser.GameObjects.Light;
  base: number;
  seed: number;
}

export class SanctuaryScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private tree!: Phaser.GameObjects.Image;
  private keys!: MoveKeys;
  private touch!: TouchScene;
  private hint!: Phaser.GameObjects.Text;
  private shadows!: Shadows;
  private dir: Dir = "down";
  private flip = false;
  private webgl = false;
  private sun: Phaser.GameObjects.Light | null = null;
  private flickers: Flicker[] = [];
  private butterflies: Butterfly[] = [];
  private rifts: Rift[] = [];
  private save!: Save;
  private admin = false;
  /** Set once Constantine steps into a Brèche, so the fade-out runs once. */
  private leaving = false;
  private nextDeny = 0;
  private camTarget = new Phaser.Math.Vector2();
  private lean = new Phaser.Math.Vector2();
  private nextStep = 0;
  private steps!: Phaser.GameObjects.Particles.ParticleEmitter;
  private splash!: Phaser.GameObjects.Particles.ParticleEmitter;
  private ripples!: Phaser.GameObjects.Particles.ParticleEmitter;
  private rnd = new Phaser.Math.RandomDataGenerator(["sanctuaire-3d"]);

  constructor() {
    super("Sanctuary");
  }

  create(data: SanctuaryData = {}): void {
    this.webgl = isWebGL(this);
    this.sun = null;
    this.flickers = [];
    this.butterflies = [];
    this.rifts = [];
    this.save = loadSave();
    this.admin = urlFlags().admin;
    this.leaving = false;
    this.nextDeny = 0;
    this.rnd = new Phaser.Math.RandomDataGenerator(["sanctuaire-3d"]);
    if (this.webgl) this.lights.enable().setAmbientColor(0x9890b4);

    const solids = this.physics.add.staticGroup();
    this.shadows = new Shadows(this, 1);
    this.buildGround(solids);
    this.buildPond(solids);
    this.buildField(solids);
    this.placeScenery(solids);
    this.buildRifts(solids, data.opened);
    this.addLife();

    // back from a territory, Constantine steps out of its Brèche
    const from = data.from ? TERRITORY_ORDER.indexOf(data.from) : -1;
    const [px, py] = from >= 0 ? [RIFT_X[from]!, RIFT_Y + 26] : [13.5 * T, 15.5 * T];
    if (from >= 0) this.dir = "down";
    this.player = this.physics.add.sprite(px, py, "constantine").play(`idle-${this.dir}`);
    this.player.body!.setSize(14, 10, false);
    (this.player.body as Phaser.Physics.Arcade.Body).setOffset(9, 20);
    this.player.setCollideWorldBounds(true);
    lit(this.player);
    this.shadows.add(this.player, 18, 13);
    this.physics.add.collider(this.player, solids);
    this.physics.world.setBounds(T, 3 * T, W - 2 * T, H - 3 * T);

    this.createCamera();

    this.keys = createMoveKeys(this);
    const kb = this.input.keyboard!;
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + "TAB", () => this.scene.start("Map"));
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + "T", () =>
      this.tree.setFrame(String(this.tree.frame.name) === "0" ? 1 : 0),
    );
    kb.addCapture("TAB");

    this.touch = this.scene.get("Touch") as TouchScene;
    this.scene.bringToTop("Touch");
    const touchBinding: TouchBinding = {
      swapLabel: tr("swapMap"),
      aim: false,
      onSwap: () => this.scene.start("Map"),
    };
    this.touch.bind(touchBinding);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.touch.unbind(touchBinding));

    this.add.text(8, 6, tr("sanctuaryTitle"), UI_FONT).setScrollFactor(0).setDepth(10_000);
    addLangToggle(this, 8, 20);
    this.hint = this.add
      .text(0, 0, tr("sanctuaryHint"), HINT_FONT)
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(10_000);
    onResize(this, () => this.hint.setPosition(this.scale.width - 8, this.scale.height - 6));
    this.cameras.main.fadeIn(600, 16, 0, 48);
  }

  // ---------------------------------------------------------------------------
  // Ground, terrace, cliff and hedges
  // ---------------------------------------------------------------------------

  private groundFrame(c: number, r: number): number {
    if (inRect(c, r, PLAZA)) return TILE.cobble;
    if (PATHS.some((p) => inRect(c, r, p))) return TILE.path;
    const roll = this.rnd.frac();
    return roll < 0.1 ? TILE.grassFlowers : roll < 0.45 ? TILE.grassB : TILE.grass;
  }

  private buildGround(solids: Phaser.Physics.Arcade.StaticGroup): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = cell(c, r);
        if (ch === "c") {
          const frame = VILLAGE.cliff + (this.rnd.frac() < 0.2 ? 3 : this.rnd.between(0, 2));
          lit(
            this.add
              .image(c * T, r * T, "village", frame)
              .setOrigin(0)
              .setDepth(3 * T),
          );
          if (c === 21 || c === 22)
            this.add
              .sprite(c * T, r * T, "village", VILLAGE.waterfall)
              .setOrigin(0)
              .setDepth(3 * T + 1)
              .play({ key: "waterfall", startFrame: c % 3 });
          continue;
        }
        const frame = ch === "." ? this.groundFrame(c, r) : TILE.grass;
        lit(
          this.add
            .image(c * T, r * T, "tiles", frame)
            .setOrigin(0)
            .setDepth(0),
        );
        // Constantine walks behind the south hedge, in front of the side ones
        if (ch === "#")
          addCap(
            this,
            "village",
            VILLAGE.hedge,
            VILLAGE.nub,
            c,
            r,
            isHedge,
            r === ROWS - 1 ? H + 2 : H + 4,
          );
        // the cliff and the hedges shade the grass at their foot
        if (ch === ".")
          addContactShadows(this, c, r, {
            north: cell(c, r - 1) === "c" ? 0.7 : 0,
            west: isHedge(c - 1, r) ? 0.3 : 0,
            east: isHedge(c + 1, r) ? 0.3 : 0,
          });
      }
    }
    // hedges: side walls, and the south hedge with a gate to the Faille Noire.
    // The south hedge's collider is tucked so Constantine walks behind its top.
    for (let r = 3; r < ROWS; r++)
      for (const c of [0, COLS - 1]) this.solid(solids, c * T + 16, r * T + 16, T, T);
    this.solid(solids, 6.5 * T, (ROWS - 1) * T + 23, 13 * T, 18);
    this.solid(solids, (COLS - 6.5) * T, (ROWS - 1) * T + 23, 13 * T, 18);

    // oaks along the terrace, above the cliff
    for (const [c, v] of [
      [1.2, 0],
      [4.6, 1],
      [8.3, 0],
      [12.4, 0],
      [16.3, 1],
      [19.4, 0],
      [25.2, 1],
      [27.4, 0],
    ] as const) {
      const o = lit(
        this.add
          .image(c * T, 2.1 * T, "oak", v)
          .setOrigin(0.5, 1)
          .setDepth(2.1 * T),
      );
      this.add
        .image(o.x, o.y - 4, "blob-shadow")
        .setScale(1.3, 0.7)
        .setDepth(o.depth - 1);
    }
  }

  private buildPond(solids: Phaser.Physics.Arcade.StaticGroup): void {
    const { x, y, w, h } = POND;
    if (this.webgl) addWater(this, x + 4, y, w - 8, h - 12, [96, 4]).setDepth(1.5);
    else
      this.add
        .rectangle(x + 4, y, w - 8, h - 12, 0x3e8fd8)
        .setOrigin(0)
        .setDepth(1.5);
    lit(this.add.image(x, y, "pond-rim").setOrigin(0).setDepth(2));
    this.solid(solids, x + w / 2, y + 52, w - 6, 104);
    this.solid(solids, x + w / 2, y + 108, w - 40, 12);
    // lily pads drifting on the water
    for (const [px, py, f] of [
      [40, 60, PLANT.lilyPad],
      [130, 80, PLANT.lilyFlower],
      [150, 40, PLANT.lilyPad],
      [70, 95, PLANT.lilyFlower],
      [30, 30, PLANT.lilyPad],
    ] as const) {
      const pad = lit(
        this.add
          .image(x + px, y + py, "plants", f)
          .setOrigin(0.5, 0.85)
          .setDepth(1.8),
      );
      this.tweens.add({
        targets: pad,
        x: pad.x + this.rnd.between(-3, 3),
        y: pad.y + this.rnd.between(-2, 2),
        duration: 2500 + this.rnd.between(0, 1500),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
    // reeds along the south bank
    for (let i = 0; i < 7; i++) {
      const rx = x + 14 + i * 27 + this.rnd.between(-5, 5);
      const ry = y + (i === 0 || i === 6 ? 96 : 114) + this.rnd.between(0, 4);
      lit(
        this.add
          .sprite(rx, ry, "plants")
          .setOrigin(0.5, 1)
          .setDepth(ry)
          .play({ key: "reeds-sway", startFrame: i % 2 }),
      );
    }
  }

  private buildField(solids: Phaser.Physics.Arcade.StaticGroup): void {
    const { x, y, w, h } = FIELD;
    lit(this.add.image(x, y, "field-bed").setOrigin(0).setDepth(1));
    this.solid(solids, x + w / 2, y + h / 2 + 4, w, h - 8);
    // Blé-d'Or in rows; each stalk sways in the breeze, offset like a wave
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 13; col++) {
        const s = lit(
          this.add
            .sprite(x + 14 + col * 13.5 + (row % 2) * 6, y + 20 + row * 12, "plants")
            .setOrigin(0.5, 1)
            .setDepth(y + 20 + row)
            .play("wheat-sway"),
        );
        s.anims.setProgress(((col + row * 0.5) % 4) / 4);
      }
    }
    // Fleurs-Soleil along the north edge of the field
    for (let i = 0; i < 6; i++) {
      const f = lit(
        this.add
          .sprite(x + 16 + i * 32, y - 2, "sun-flower")
          .setOrigin(0.5, 1)
          .play({ key: "sun-flower-sway", startFrame: i % 2 }),
      );
      f.setDepth(f.y - 3);
      this.add
        .image(f.x, f.y - 3, "blob-shadow")
        .setScale(0.4, 0.3)
        .setDepth(1);
    }
  }

  // ---------------------------------------------------------------------------
  // Buildings, trees, props, lights
  // ---------------------------------------------------------------------------

  private placeScenery(solids: Phaser.Physics.Arcade.StaticGroup): void {
    // L'Arbre-Mère, home of Mère Nature (frame 0 Souche, frame 1 Grand arbre)
    this.tree = lit(this.add.image(14 * T, 10.4 * T, "mother-tree", 1).setOrigin(0.5, 1));
    this.tree.setDepth(this.tree.y - 6);
    this.solid(solids, this.tree.x, this.tree.y - 14, 34, 16);
    if (this.webgl) {
      const heart = this.lights.addLight(this.tree.x, this.tree.y - 22, 90, 0xffd23f, 1.2, 20);
      this.tweens.add({
        targets: heart,
        intensity: 0.7,
        duration: 1600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

    // Cottages: smoke from the chimney, warm light from the windows
    for (const [c, r, v] of [
      [4.5, 7.05, 0],
      [22.5, 14.05, 1],
    ] as const) {
      const hx = c * T;
      const hy = r * T;
      lit(this.add.image(hx, hy, "house", v).setOrigin(0.5, 1).setDepth(hy));
      this.add
        .image(hx, hy - 2, "blob-shadow")
        .setScale(2.8, 0.7)
        .setDepth(1);
      this.solid(solids, hx, hy - 22, 74, 40);
      this.solid(solids, hx, hy - 62, 92, 40);
      this.add
        .particles(hx + 22, hy - 110, "fx", {
          frame: FX.smoke,
          frequency: 320,
          lifespan: 2600,
          speedY: { min: -16, max: -8 },
          speedX: { min: 4, max: 12 },
          scale: { start: 0.3, end: 1.4 },
          alpha: { start: 0.45, end: 0 },
          tint: 0xe8e0f0,
        })
        .setDepth(8_700);
      if (this.webgl) {
        for (const wx of [-21, 21]) {
          const g = this.add
            .pointlight(hx + wx, hy - 25, 0xffc060, 14, 0.18, 0.12)
            .setDepth(hy + 1);
          this.tweens.add({
            targets: g,
            intensity: 0.1,
            duration: 900 + this.rnd.between(0, 600),
            yoyo: true,
            repeat: -1,
          });
        }
      }
    }

    // Moulins-Chanteurs
    for (const [c, r] of [
      [8.6, 6.4],
      [25.4, 16.4],
    ] as const) {
      const m = lit(
        this.add
          .sprite(c * T, r * T, "windmill")
          .setOrigin(0.5, 1)
          .play("windmill-spin"),
      );
      m.anims.setProgress(c / 30);
      m.setDepth(m.y - 4);
      this.solid(solids, m.x, m.y - 8, 26, 12);
    }

    // Village oaks
    for (const [c, r, v] of [
      [1.8, 16.7, 1],
      [26.2, 12.2, 0],
      [17.6, 16.8, 0],
      [9.8, 16.6, 1],
    ] as const) {
      const o = lit(this.add.image(c * T, r * T, "oak", v).setOrigin(0.5, 1));
      o.setDepth(o.y - 4);
      this.add
        .image(o.x, o.y - 4, "blob-shadow")
        .setScale(1.4, 0.8)
        .setDepth(1);
      this.solid(solids, o.x, o.y - 6, 14, 10);
    }

    // Graine-Lumière brought back from a liberated territory
    const seed = lit(
      this.add
        .sprite(17.5 * T, 13 * T, "light-seed")
        .setOrigin(0.5, 1)
        .play("light-seed-pulse"),
    );
    seed.setDepth(seed.y - 4);
    this.add
      .image(seed.x, seed.y - 5, "blob-shadow")
      .setScale(0.8, 0.5)
      .setDepth(1);
    this.solid(solids, seed.x, seed.y - 8, 20, 10);
    if (this.webgl) {
      const l = this.lights.addLight(seed.x, seed.y - 20, 90, 0xffd27a, 0.6, 24);
      this.tweens.add({ targets: l, intensity: 0.9, duration: 1000, yoyo: true, repeat: -1 });
    }

    // Lanterns along the roads
    for (const [c, r] of [
      [11.6, 7],
      [16.3, 7],
      [10.5, 12.2],
      [17.5, 12.2],
      [12.4, 16.6],
      [15.6, 16.6],
      [6, 8.7],
      [21.5, 8.7],
    ] as const) {
      const x = c * T;
      const y = r * T;
      lit(
        this.add
          .image(x, y, "lantern")
          .setOrigin(0.5, 1)
          .setDepth(y - 2),
      );
      this.add
        .image(x, y - 1, "blob-shadow")
        .setScale(0.35, 0.3)
        .setDepth(1);
      this.solid(solids, x, y - 3, 8, 6);
      if (this.webgl) {
        this.add.pointlight(x, y - 38, 0xffc060, 10, 0.25, 0.12).setDepth(y - 1);
        this.flickers.push({
          light: this.lights.addLight(x, y - 30, 64, 0xffa850, 0.35, 26),
          base: 0.35,
          seed: this.rnd.frac() * 100,
        });
      }
    }

    // Props
    const props: [number, number, number][] = [
      [24.6, 7.8, PROP.bush],
      [18.4, 6.6, PROP.bush],
      [1.6, 6.4, PROP.boulder],
      [8.2, 12.6, PROP.seedCrate],
      [12.4, 13.6, PROP.bush],
      [24.5, 10.6, PROP.boulder],
      [26.6, 6.4, PROP.boulder],
      [7.6, 4.0, PROP.bush],
      [20.6, 12.8, PROP.bush],
    ];
    for (const [c, r, f] of props) {
      const p = lit(this.add.image(c * T, r * T, "props", f).setOrigin(0.5, 0.875));
      p.setDepth(p.y - 4);
      this.add
        .image(p.x, p.y - 1, "blob-shadow")
        .setScale(0.7, 0.5)
        .setDepth(1);
      this.solid(solids, p.x, p.y - 4, 18, 8);
    }
    const sign = lit(this.add.image(12.3 * T, 16.2 * T, "plants", PLANT.sign).setOrigin(0.5, 1));
    sign.setDepth(sign.y);
  }

  // ---------------------------------------------------------------------------
  // The Brèches: the way into each territory of the Faille Noire
  // ---------------------------------------------------------------------------

  private buildRifts(solids: Phaser.Physics.Arcade.StaticGroup, opened?: TerritoryId): void {
    TERRITORY_ORDER.forEach((id, i) => {
      const m = TERRITORIES[id];
      const x = RIFT_X[i]!;
      const y = RIFT_Y;
      const open = this.admin || isUnlocked(this.save, id);
      const unseal = open && id === opened;
      // the sill sits on row 78 of the 80 px frame
      const gate = lit(
        this.add
          .image(x, y, "rift-gate", open && !unseal ? RIFT.open : RIFT.sealed)
          .setOrigin(0.5, 78 / 80)
          .setDepth(y),
      );
      this.add
        .image(x, y - 2, "blob-shadow")
        .setScale(2.2, 0.6)
        .setDepth(1);
      // pillars and the back of the arch; a sealed mouth is blocked by its brambles
      this.solid(solids, x - 19, y - 6, 14, 12);
      this.solid(solids, x + 19, y - 6, 14, 12);
      this.solid(solids, x, y - 26, 64, 24);
      if (!open) this.solid(solids, x, y - 8, MOUTH * 2 + 2, 12);

      const label = this.add
        .text(x, y - 84, `${m.name}\n${this.riftState(id, open)}`, {
          ...HINT_FONT,
          align: "center",
          color: open ? "#F0FFFF" : "#A49FC8",
        })
        .setOrigin(0.5, 1)
        .setDepth(9_600)
        .setAlpha(0);
      this.rifts.push({ id, x, open, label });
      if (!open) return;

      const swirl = this.add
        .sprite(x, y - 34, "rift-swirl")
        .setOrigin(0.5, 26 / 48)
        .setDepth(y + 0.5)
        .setTint(m.glow)
        .setBlendMode(Phaser.BlendModes.ADD)
        .play({ key: "rift-swirl", startFrame: i % 4 });
      const motes = this.add
        .particles(x, y - 30, "fx", {
          frame: [FX.twinkle, FX.dot],
          emitZone: {
            type: "random",
            source: new Phaser.Geom.Ellipse(0, 0, 22, 40),
          } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
          frequency: 260,
          lifespan: 1400,
          speedY: { min: -16, max: -6 },
          scale: { start: 0.5, end: 0 },
          alpha: { start: 0.9, end: 0 },
          tint: [m.glow, 0xffffff],
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(y + 1);
      const glows: Glow[] = [swirl, motes];
      if (this.webgl) {
        glows.push(this.add.pointlight(x, y - 30, m.glow, 30, 0.22, 0.1).setDepth(y + 1));
        const l = this.lights.addLight(x, y - 24, 80, m.glow, 0.6, 22);
        this.tweens.add({ targets: l, intensity: 0.35, duration: 1300, yoyo: true, repeat: -1 });
      }
      if (unseal) this.unseal(gate, glows, x, y);
    });
  }

  private riftState(id: TerritoryId, open: boolean): string {
    if (!open) {
      const prev = TERRITORY_ORDER[TERRITORY_ORDER.indexOf(id) - 1];
      return prev ? tr("sealedAfter", { name: TERRITORIES[prev].name }) : tr("sealed");
    }
    if (this.save.liberated.includes(id)) return tr("freed");
    const palier = this.save.palier[id] ?? 0;
    return palier
      ? tr("resumeWave", { wave: palier + 1, waves: WAVES_PER_TERRITORY })
      : tr("reconquer");
  }

  /** A liberation opened this Brèche: Mère Nature's brambles part as Constantine arrives. */
  private unseal(gate: Phaser.GameObjects.Image, glows: Glow[], x: number, y: number): void {
    for (const g of glows) g.setAlpha(0);
    this.time.delayedCall(900, () => {
      gate.setFrame(RIFT.open);
      this.steps.explode(24, x, y - 30);
      this.cameras.main.shake(160, 0.003);
      playSfx(this, "companion-join");
      this.tweens.add({ targets: glows, alpha: 1, duration: 700 });
    });
  }

  /** Walking into an open Brèche enters its territory; a sealed one pushes back. */
  private updateRifts(time: number): void {
    const p = this.player;
    const feet = p.y + 14;
    // the Brèches stand closer than their names are wide: only the nearest one speaks
    const nearest = this.rifts.reduce<Rift | null>(
      (best, r) => (!best || Math.abs(p.x - r.x) < Math.abs(p.x - best.x) ? r : best),
      null,
    );
    const inRange =
      nearest && Phaser.Math.Distance.Between(p.x, feet, nearest.x, RIFT_Y) < LABEL_RANGE;
    for (const r of this.rifts) {
      const shown = inRange && r === nearest;
      r.label.setAlpha(Phaser.Math.Linear(r.label.alpha, shown ? 1 : 0, 0.2));
      if (this.leaving || Math.abs(p.x - r.x) > MOUTH) continue;
      if (r.open && feet < RIFT_Y + 2) this.enter(r.id);
      else if (!r.open && p.body!.blocked.up && feet < RIFT_Y + 12 && time > this.nextDeny) {
        this.nextDeny = time + 900;
        this.cameras.main.shake(120, 0.004);
        playSfx(this, "ui-deny");
      }
    }
  }

  private enter(id: TerritoryId): void {
    this.leaving = true;
    this.player.setVelocity(0, 0);
    playSfx(this, "ui-confirm");
    this.tweens.add({ targets: this.player, alpha: 0, scale: 0.6, duration: 380 });
    this.cameras.main.fadeOut(400, 16, 0, 48);
    this.time.delayedCall(420, () => this.scene.start("Game", { territory: id }));
  }

  // ---------------------------------------------------------------------------
  // Life: grass, flowers, butterflies, birds, leaves, pollen, the waterfall
  // ---------------------------------------------------------------------------

  private isLawn(x: number, y: number): boolean {
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (cell(c, r) !== "." || inRect(c, r, PLAZA) || PATHS.some((p) => inRect(c, r, p)))
      return false;
    const inBox = (b: { x: number; y: number; w: number; h: number }, pad: number) =>
      x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
    return !inBox(POND, 6) && !inBox(FIELD, 6);
  }

  private addLife(): void {
    // grass tufts and flowers swaying on the lawn
    let placed = 0;
    for (let i = 0; i < 400 && placed < 110; i++) {
      const x = this.rnd.between(T + 8, W - T - 8);
      const y = this.rnd.between(3 * T + 10, H - T - 4);
      if (!this.isLawn(x, y)) continue;
      placed++;
      if (this.rnd.frac() < 0.75) {
        const t = lit(
          this.add
            .sprite(x, y, "plants")
            .setOrigin(0.5, 1)
            .setDepth(y)
            .play({ key: "tuft-sway", startFrame: this.rnd.between(0, 3) }),
        );
        t.anims.setProgress((x / W) % 1);
      } else {
        const f = this.rnd.pick([PLANT.flowerPink, PLANT.flowerYellow, PLANT.flowerWhite]);
        lit(this.add.image(x, y, "plants", f).setOrigin(0.5, 1).setDepth(y));
      }
    }

    // pollen and dandelion seeds carried by the wind
    this.add
      .particles(0, 0, "fx", {
        frame: [FX.dust, FX.dot],
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Rectangle(-40, 0, W, H),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 110,
        lifespan: { min: 5000, max: 9000 },
        speedX: { min: 8, max: 22 },
        speedY: { min: -6, max: 4 },
        scale: { min: 0.15, max: 0.4 },
        alpha: { start: 0.8, end: 0 },
        tint: [0xffffff, 0xfff4b0, 0xffd6f4],
        advance: 8000,
      })
      .setDepth(8_600);

    // leaves falling from l'Arbre-Mère's canopy
    this.add
      .particles(14 * T, 5 * T, "fx", {
        frame: [FX.leaf, FX.leaf, FX.petal],
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Ellipse(0, 0, 80, 40),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 700,
        lifespan: 3200,
        speedX: { min: 6, max: 20 },
        speedY: { min: 14, max: 26 },
        rotate: { start: 0, end: 360 },
        alpha: { start: 1, end: 0, ease: "Quad.easeIn" },
      })
      .setDepth(8_500);

    // the waterfall: foam and mist where it lands, splashes from fish
    this.add
      .particles(POND.x + 96, POND.y + 8, "fx", {
        frame: [FX.dot, FX.dust],
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Rectangle(-24, -2, 48, 6),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 40,
        lifespan: { min: 500, max: 1100 },
        speed: { min: 8, max: 30 },
        angle: { min: 200, max: 340 },
        scale: { start: 0.45, end: 0.1 },
        alpha: { start: 0.9, end: 0 },
        tint: 0xf0ffff,
      })
      .setDepth(3 * T + 4);
    this.splash = this.add
      .particles(0, 0, "fx", {
        frame: FX.drop,
        emitting: false,
        lifespan: 450,
        speed: { min: 30, max: 70 },
        angle: { min: 230, max: 310 },
        gravityY: 260,
        tint: 0x8fd0ff,
      })
      .setDepth(2.5);
    this.ripples = this.add
      .particles(0, 0, "fx", {
        frame: FX.ripple,
        emitting: false,
        lifespan: 900,
        scaleX: { start: 0.3, end: 1.6 },
        scaleY: { start: 0.15, end: 0.8 },
        alpha: { start: 0.8, end: 0 },
      })
      .setDepth(1.9);
    this.time.addEvent({
      delay: 2600,
      loop: true,
      callback: () => {
        const x = POND.x + this.rnd.between(30, POND.w - 30);
        const y = POND.y + this.rnd.between(36, POND.h - 34);
        this.splash.explode(6, x, y);
        this.ripples.explode(1, x, y + 2);
        this.time.delayedCall(250, () => this.ripples.explode(1, x, y + 2));
      },
    });

    // footsteps on the grass
    this.steps = this.add
      .particles(0, 0, "fx", {
        frame: [FX.leaf, FX.dust],
        emitting: false,
        lifespan: 380,
        speedX: { min: -16, max: 16 },
        speedY: { min: -18, max: -6 },
        gravityY: 60,
        scale: { start: 0.6, end: 0.2 },
        alpha: { start: 0.8, end: 0 },
      })
      .setDepth(4);

    // butterflies flitting between flowers
    for (let i = 0; i < 8; i++) {
      const x = this.rnd.between(3 * T, W - 3 * T);
      const y = this.rnd.between(5 * T, H - 3 * T);
      const s = this.add
        .sprite(x, y, "critters")
        .setDepth(9_000)
        .play({
          key: `butterfly-${this.rnd.pick(["pink", "yellow", "blue"])}`,
          startFrame: i % 2,
        });
      const shadow = this.add
        .image(x, y + 14, "blob-shadow")
        .setScale(0.15, 0.1)
        .setDepth(2);
      this.butterflies.push({ s, shadow, tx: x, ty: y, nextTarget: 0, phase: i * 1.3 });
    }

    // a flock of birds crosses high above every now and then
    this.time.addEvent({ delay: 9000, loop: true, startAt: 6000, callback: () => this.flock() });

    // cloud shadows and sun rays over everything
    if (this.webgl) addSky(this, W, H).setDepth(8_800);
  }

  private flock(): void {
    const n = this.rnd.between(3, 5);
    const y0 = this.rnd.between(2 * T, H - 6 * T);
    const rise = this.rnd.between(20, 60);
    const duration = 9000 + this.rnd.between(0, 2000);
    for (let i = 0; i < n; i++) {
      const ox = -i * 14 - 40;
      const oy = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9;
      const b = this.add
        .sprite(ox, y0 + oy, "critters", 6)
        .setDepth(9_500)
        .play({ key: "bird", startFrame: i % 2 });
      // birds fly high: their shadow lands far below and to the side
      const sh = this.add
        .image(ox + 30, y0 + oy + 90, "blob-shadow")
        .setScale(0.2, 0.12)
        .setAlpha(0.5)
        .setDepth(2);
      this.tweens.add({
        targets: [b, sh],
        x: `+=${W + 160}`,
        y: `-=${rise}`,
        duration,
        onComplete: () => {
          b.destroy();
          sh.destroy();
        },
      });
    }
  }

  private updateButterflies(time: number): void {
    for (const b of this.butterflies) {
      if (time > b.nextTarget) {
        b.nextTarget = time + this.rnd.between(1500, 4000);
        b.tx = Phaser.Math.Clamp(b.s.x + this.rnd.between(-90, 90), 2 * T, W - 2 * T);
        b.ty = Phaser.Math.Clamp(b.s.y + this.rnd.between(-60, 60), 4 * T, H - 2 * T);
      }
      const dx = b.tx - b.s.x;
      const dy = b.ty - b.s.y;
      b.s.x += Phaser.Math.Clamp(dx * 0.012, -0.7, 0.7);
      b.s.y += Phaser.Math.Clamp(dy * 0.012, -0.5, 0.5) + Math.sin(time * 0.006 + b.phase) * 0.35;
      b.s.setFlipX(dx < 0);
      const height = 12 + Math.sin(time * 0.003 + b.phase) * 4;
      b.shadow.setPosition(b.s.x + 2, b.s.y + height);
    }
  }

  // ---------------------------------------------------------------------------
  // Camera, lighting and the loop
  // ---------------------------------------------------------------------------

  private createCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W, H);
    this.camTarget.set(this.player.x, this.player.y);
    cam.startFollow(this.camTarget, true, 0.1, 0.1);
    addCameraFx(cam, {
      bloom: { threshold: 0.86, blendAmount: 0.3 },
      vignette: { radius: 1, strength: 0.25 },
      aberration: 0.008,
      grain: 0.02,
    });
    // one huge, high light that follows the camera, so normal maps read as sunlight
    if (this.webgl) this.sun = this.lights.addLight(0, 0, 2400, 0xfff0d0, 1.05, 620);
  }

  private solid(
    group: Phaser.Physics.Arcade.StaticGroup,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    group.add(this.add.zone(x, y, w, h));
  }

  override update(time: number): void {
    const p = this.player;
    if (this.leaving) return;
    const stick = this.touch.active ? this.touch.move : null;
    const move = stick && stick.lengthSq() > 0 ? stick : readMove(this.keys);
    const moving = move.lengthSq() > 0;
    this.hint.setVisible(!this.touch.active);
    p.setVelocity(move.x * 110, move.y * 110);
    if (moving) ({ dir: this.dir, flip: this.flip } = facing(move.x, move.y));
    p.play(`${moving ? "walk" : "idle"}-${this.dir}`, true);
    p.setFlipX(this.flip);
    p.setDepth(p.y + 12);
    if (moving && time > this.nextStep) {
      this.nextStep = time + 190;
      this.steps.explode(this.isLawn(p.x, p.y + 12) ? 2 : 1, p.x, p.y + 12);
    }

    // the camera looks a little ahead of where Constantine walks
    this.lean.lerp(move, 0.05);
    this.camTarget.set(p.x + this.lean.x * 50, p.y + this.lean.y * 36);

    const cam = this.cameras.main;
    const sun = { x: cam.midPoint.x + SUN_OFFSET.x, y: cam.midPoint.y + SUN_OFFSET.y };
    this.sun?.setPosition(sun.x, sun.y);
    for (const f of this.flickers) {
      const n = Math.sin(time * 0.013 + f.seed) * 0.6 + Math.sin(time * 0.037 + f.seed * 3) * 0.4;
      f.light.setIntensity(f.base * (0.92 + n * 0.08));
    }
    this.updateButterflies(time);
    this.updateRifts(time);
    this.shadows.update(sun);
  }
}
