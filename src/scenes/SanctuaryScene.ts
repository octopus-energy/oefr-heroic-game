import Phaser from "phaser";
import { addCap, addContactShadows, neighbourMask } from "../autotile";
import { addCameraFx, addUiCamera, isWebGL, lit } from "../fx/render";
import { addSky, addWater } from "../fx/shaders";
import { Shadows } from "../fx/shadows";
import { createMoveKeys, facing, readMove, type Dir, type MoveKeys } from "../input";
import {
  ELITE_PALIER,
  isUnlocked,
  loadSave,
  ownedCompanions,
  selectedCompanion,
  writeSave,
  urlFlags,
  type Save,
} from "../progress";
import { COMPANIONS } from "../faille/companions";
import { ENEMIES, type EnemyKind } from "../faille/enemies";
import { playSfx, startMusic, stopMusic, toggleMute } from "../sfx";
import {
  BIG,
  DOOR,
  FURN,
  FX,
  GROUND,
  HOUSE,
  PLANT,
  PROP,
  RIFT,
  TILE,
  TILE_SIZE as T,
  TREE,
  VILLAGE,
} from "../sprites";
import { onResize } from "../layout";
import { TERRITORIES, TERRITORY_ORDER, type TerritoryId } from "../territories";
import { tr } from "../i18n";
import { addDialogue, addLabel, addLangToggle, HINT_TEXT, type Label } from "../ui";
import type { TouchBinding, TouchScene } from "./TouchScene";

// Le Sanctuaire: the village around l'Arbre-Mère, in 3/4 view like the Faille
// Noire. A grassy terrace and its cliff close the north, a waterfall feeds the
// pond, cottages smoke, the Moulin-Chanteur turns over the wheat, hens peck in
// their yard, butterflies and birds pass by.
//
//   T raised terrace   c cliff face   # hedge   . lawn
//   = dirt path        o cobbles      s tilled soil   f fence
const MAP = [
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "cccccccccccccccccccccccccccccccccc",
  "#................................#",
  "#................................#",
  "#.........==============.........#",
  "#...............==...............#",
  "#...............==...............#",
  "#..............oooo..............#",
  "#.............oooooo.............#",
  "#..=.....=....oooooo...=.........#",
  "#=============oooooo=============#",
  "#....=........oooooo....=........#",
  "#.fff=fff.=....oooo.....=........#",
  "#.fsssssf.=.....==....ff=fffffff.#",
  "#.fsssssf.=.....==....f........f.#",
  "#.fsssssf.============f........f.#",
  "#.fffffff.......==....f........f.#",
  "#...............==....f........f.#",
  "#...............==....ffffffffff.#",
  "#...............==...............#",
  "#...............==...............#",
  "################==################",
];
const COLS = MAP[0]!.length;
const ROWS = MAP.length;
const W = COLS * T;
const H = ROWS * T;

const cell = (c: number, r: number): string => MAP[r]?.[c] ?? "#";
const isHedge = (c: number, r: number): boolean => cell(c, r) === "#";
const isFence = (c: number, r: number): boolean => cell(c, r) === "f";

// Ground overlays on the grass, bottom to top. The path runs under the plaza,
// so a band of dirt shows round the cobbles; past the gate it leaves the map.
const GROUND_LAYERS: { base: number; depth: number; on: (c: number, r: number) => boolean }[] = [
  { base: GROUND.path, depth: 0.2, on: (c, r) => r >= ROWS || "=o".includes(cell(c, r)) },
  { base: GROUND.soil, depth: 0.3, on: (c, r) => cell(c, r) === "s" },
  { base: GROUND.cobble, depth: 0.4, on: (c, r) => cell(c, r) === "o" },
];

// Features in pixels
const POND = { x: 25 * T, y: 3 * T, w: 192, h: 128 };
const FIELD = { x: 2 * T, y: 18 * T, w: 192, h: 128 };
/** The hen yard's inside, where the hens wander. */
const YARD = { x: 23 * T + 8, y: 15 * T + 8, w: 8 * T - 16, h: 4 * T - 12 };
// Each arch sits on its own district's plaza-facing edge.
const DISTRICTS = {
  goudron: { x: 0, y: 0, w: 12 * T, h: 13 * T },
  brumes: { x: 21 * T, y: 0, w: 13 * T, h: 13 * T },
  cendres: { x: 0, y: 13 * T, w: 12 * T, h: 10 * T },
  rouille: { x: 21 * T, y: 13 * T, w: 13 * T, h: 10 * T },
} satisfies Record<TerritoryId, { x: number; y: number; w: number; h: number }>;
function sill(id: TerritoryId) {
  const { x, y, w } = DISTRICTS[id];
  return { x: x || w, y: (y ? 17 : 6) * T, direction: x ? 1 : -1 };
}
const TREE_SCALE = [1, 0.55, 0.75, 0.95, 1.15];

// Sources sit on the village paths and clearings, inside the root lines.
const BLIGHT = {
  goudron: {
    ground: 0x514359,
    shade: 0x231536,
    roots: 0x69c2be,
    mote: FX.bubble,
    patrols: [
      ["visqueux", 212, 334, 188],
      ["cracheur", 337, 232, 378],
    ],
    sources: [
      [116, 154],
      [301, 173],
      [194, 351],
      [308, 366],
    ],
  },
  brumes: {
    ground: 0xaaa454,
    shade: 0x30351c,
    roots: 0xc4dd69,
    mote: FX.gas,
    patrols: [
      ["pouffeur", 776, 718, 190],
      ["brumeux", 850, 944, 378],
    ],
    sources: [
      [743, 159],
      [873, 178],
      [985, 273],
      [761, 350],
    ],
  },
  cendres: {
    ground: 0x784b38,
    shade: 0x381920,
    roots: 0xff8646,
    mote: FX.ember,
    patrols: [
      ["golem", 310, 340, 516],
      ["escarbille", 245, 132, 689],
    ],
    sources: [
      [121, 484],
      [326, 472],
      [220, 611],
      [323, 701],
    ],
  },
  rouille: {
    ground: 0x535575,
    shade: 0x121a3b,
    roots: 0xde7950,
    mote: FX.drop,
    patrols: [
      ["rouilleux", 817, 748, 562],
      ["pince", 808, 946, 444],
    ],
    sources: [
      [756, 446],
      [866, 537],
      [758, 648],
      [975, 695],
    ],
  },
} satisfies Record<
  TerritoryId,
  {
    ground: number;
    shade: number;
    roots: number;
    mote: number;
    patrols: [kind: EnemyKind, fromX: number, toX: number, feetY: number][];
    sources: [number, number][];
  }
>;

/** Half the arch footprint; the path runs through its centre. */
const ARCH = { halfWidth: 19, halfHeight: 16 };
/** How close Constantine must come for a Brèche to show its name. */
const LABEL_RANGE = 90;

// Cottages: [tile column of the door, roof]. Each stands on row 10, its door
// opening onto a path down to the road.
const HOUSES: [col: number, roof: number][] = [
  [3, HOUSE.coral],
  [9, HOUSE.moss],
  [23, HOUSE.data],
];
// Image anchors: the feet line of each sheet, as a fraction of the frame height
const HOUSE_FEET = 122 / 128;
const MILL_FEET = 168 / 176;
const MOTHER_FEET = 166 / 176;
const TREE_FEET = 104 / 112;
const FURN_FEET = 44 / 48;
const BIG_FEET = 74 / 80;

/** [x, y] in tiles of a thing's feet, then its blocking footprint in pixels (0 = none). */
type Placement = [frame: number, c: number, r: number, solidW: number, solidH: number];

// Village trees and the oaks on the terrace above the cliff
const TREES: [frame: number, c: number, r: number][] = [
  [TREE.cherry, 31.6, 9.7],
  [TREE.cherry, 19.3, 21.7],
  [TREE.oak, 13.8, 21.7],
  [TREE.apple, 26.5, 21.6],
  [TREE.oak, 31.2, 21.8],
  [TREE.apple, 2.4, 21.8],
];
const TERRACE_TREES: [frame: number, c: number][] = [
  [TREE.oak, 1.0],
  [TREE.apple, 4.4],
  [TREE.oak, 7.9],
  [TREE.cherry, 10],
  [TREE.oak, 15.0],
  [TREE.oak, 19.3],
  [TREE.cherry, 23.2],
  [TREE.oak, 31.0],
  [TREE.apple, 33.4],
];

const FURNISHING: Placement[] = [
  // doorsteps: flowers, mailboxes, a barrel
  [FURN.planterPink, 2.3, 10.2, 12, 6],
  [FURN.planterBlue, 4.7, 10.2, 12, 6],
  [FURN.mailbox, 5.6, 10.7, 6, 6],
  [FURN.planterPink, 8.3, 10.2, 12, 6],
  [FURN.planterPink, 10.2, 10.2, 12, 6],
  [FURN.mailbox, 10.9, 10.7, 6, 6],
  [FURN.planterBlue, 22.3, 10.2, 12, 6],
  [FURN.planterBlue, 24.7, 10.2, 12, 6],
  [FURN.mailbox, 25.6, 10.7, 6, 6],
  [FURN.crates, 26.5, 10.4, 22, 8],
  // by the woodshed
  [FURN.stump, 6.1, 10.6, 16, 6],
  [FURN.logs, 7.4, 10.5, 18, 6],
  // the vegetable garden
  [FURN.wateringCan, 3.5, 13.9, 0, 0],
  [FURN.scarecrow, 7.5, 15.9, 8, 6],
  [FURN.sacks, 1.5, 15.4, 18, 8],
  [FURN.barrel, 1.5, 14.2, 14, 8],
  // around the market stalls
  [FURN.crates, 15.35, 17.9, 22, 8],
  [FURN.sacks, 17.85, 15.8, 18, 8],
  [FURN.barrel, 15.2, 15.9, 14, 8],
  // the hen yard: hay, a water barrel
  [FURN.hay, 23.9, 15.8, 24, 10],
  [FURN.hay, 25.1, 18.6, 24, 10],
  [FURN.barrel, 27.2, 15.6, 14, 8],
  // bushes along the hedges and the terrace foot
  [FURN.berryBush, 1.6, 11.8, 18, 8],
  [FURN.flowerBush, 13.1, 12.9, 18, 8],
  [FURN.berryBush, 32.4, 14.1, 18, 8],
  [FURN.flowerBush, 8.8, 4.4, 18, 8],
  [FURN.berryBush, 24.4, 4.2, 18, 8],
  [FURN.flowerBush, 1.6, 4.6, 18, 8],
  [FURN.flowerBush, 32.4, 17.6, 18, 8],
  [FURN.berryBush, 9.0, 21.6, 18, 8],
  [FURN.flowerBush, 23.2, 21.8, 18, 8],
];

// Garden rows on the tilled soil (columns 3-7, rows 14-16)
const CROPS: number[] = [FURN.cabbage, FURN.sprouts, FURN.pumpkin];

const BIG_FURNISHING: Placement[] = [
  [BIG.woodshed, 6.5, 9.9, 60, 18],
  [BIG.well, 13.5, 8.8, 46, 18],
  [BIG.stallCoral, 13.9, 15.8, 56, 16],
  [BIG.stallData, 19.1, 15.8, 56, 16],
  [BIG.bench, 13.9, 18.1, 52, 10],
  [BIG.bench, 19.1, 18.1, 52, 10],
  [BIG.bench, 27.6, 9.4, 52, 10],
  [BIG.coop, 29.4, 17.7, 50, 18],
  [BIG.cart, 31.0, 11.8, 54, 18],
];

// Lanterns along the paths, feet in tiles
const LANTERNS: [c: number, r: number][] = [
  [14.9, 8.5],
  [19.1, 8.5],
  [14.9, 13.5],
  [19.1, 13.5],
  [15.4, 21.7],
  [18.6, 21.7],
  [25.4, 11.9],
];

export interface SanctuaryData {
  showCompanions?: boolean;
  /** The territory Constantine comes back from: she steps out of its Brèche. */
  from?: TerritoryId;
  /** First victory: watch the tree grow and the district awaken. */
  restored?: boolean;
}

/** What lights up an open Brèche: its swirl, motes and glow. */
type Glow =
  | Phaser.GameObjects.Sprite
  | Phaser.GameObjects.Particles.ParticleEmitter
  | Phaser.GameObjects.PointLight;

interface Rift extends ReturnType<typeof sill> {
  id: TerritoryId;
  label: Label;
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

interface Hen {
  s: Phaser.GameObjects.Sprite;
  tx: number;
  ty: number;
  /** When it leaves its spot for another. */
  next: number;
}

/** Hen walking speed, px/s. */
const HEN_SPEED = 18;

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
  private hint!: Label;
  /** Draws the screen-pinned labels, clear of the main camera's filters. */
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private shadows!: Shadows;
  private dir: Dir = "down";
  private flip = false;
  private webgl = false;
  private sun: Phaser.GameObjects.Light | null = null;
  private flickers: Flicker[] = [];
  private butterflies: Butterfly[] = [];
  private hens: Hen[] = [];
  private rifts: Rift[] = [];
  private save!: Save;
  private admin = false;
  /** Set once Constantine steps into a Brèche, so the fade-out runs once. */
  private leaving = false;
  private stage = 0;
  private revealing = false;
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
    this.hens = [];
    this.rifts = [];
    this.save = loadSave();
    this.admin = urlFlags().admin;
    this.leaving = false;
    this.stage = TERRITORY_ORDER.filter((id) => this.save.liberated.includes(id)).length;
    const restored =
      data.restored && data.from && this.save.liberated.includes(data.from) ? data.from : undefined;
    const intro =
      !data.from &&
      !data.showCompanions &&
      !this.admin &&
      !this.save.introSeen &&
      !this.stage &&
      !this.save.companions.length &&
      !this.save.seen.length;
    this.revealing = intro || !!restored;
    this.lean.set(0, 0);
    this.rnd = new Phaser.Math.RandomDataGenerator(["sanctuaire-3d"]);
    if (this.webgl) this.lights.enable().setAmbientColor(0x9890b4);

    const solids = this.physics.add.staticGroup();
    this.shadows = new Shadows(this, 1);
    this.buildGround(solids);
    this.buildPond(solids);
    this.buildField(solids);
    this.placeScenery(solids, !!restored);
    this.buildRifts(solids, restored);
    this.addLife();
    if (this.awake("rouille")) this.addHens();
    this.shadeDistricts(solids, restored);

    // Resume facing the next arch; after a victory, watch from the plaza instead.
    const door = data.from
      ? this.rifts.find((r) => r.id === data.from)
      : this.rifts.find((r) => !this.save.liberated.includes(r.id));
    const [px, py] =
      this.revealing || !door
        ? [17 * T, 13.6 * T]
        : [door.x - door.direction * 76, door.y - ARCH.halfHeight - 10];
    this.dir = this.revealing || !door ? "up" : "side";
    this.flip = !!door && (data.from ? door.direction > 0 : door.direction < 0);
    this.player = this.physics.add.sprite(px, py, "constantine").play(`idle-${this.dir}`);
    this.player.body!.setSize(14, 10, false);
    (this.player.body as Phaser.Physics.Arcade.Body).setOffset(9, 20);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(py + 12);
    lit(this.player);
    this.shadows.add(this.player, 18, 13);
    this.physics.add.collider(this.player, solids);
    this.physics.world.setBounds(T, 3 * T, W - 2 * T, H - 3 * T);

    this.createCamera();
    if (restored) this.reveal(restored);

    this.keys = createMoveKeys(this);
    const kb = this.input.keyboard!;
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + "C", (event: KeyboardEvent) => {
      if (!event.repeat) this.openCompanions();
    });
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + "M", () => toggleMute(this));

    // kept playing across a restart; fades out as Constantine leaves the village
    startMusic(this, "music-sanctuaire");
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => stopMusic(this));

    this.touch = this.scene.get("Touch") as TouchScene;
    this.scene.bringToTop("Touch");
    const picker = this.companionPicker();
    const touchBinding: TouchBinding = {
      swapLabel: tr("swapMap"),
      aim: false,
      onSwap: () => this.openCompanions(),
      ignore: picker?.contains,
    };
    const dialogue = intro ? this.introduction(touchBinding) : [];
    if (!intro) this.touch.bind(touchBinding);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.touch.unbind(touchBinding));

    const title = addLabel(this, 8, 6, tr("sanctuaryTitle"));
    const lang = addLangToggle(this, 8, 20);
    this.hint = addLabel(this, 0, 0, tr("sanctuaryHint"), HINT_TEXT).setOrigin(1, 1);
    onResize(this, () => this.hint.setPosition(this.scale.width - 8, this.scale.height - 6));
    this.uiCam = addUiCamera(this, [title, lang, this.hint, ...dialogue, ...(picker?.ui ?? [])]);
    const resume = () => {
      if (this.uiCam.visible) return;
      this.uiCam.setVisible(true);
      this.save = loadSave();
      picker?.refresh();
      touchBinding.swapLabel = tr("swapMap");
      this.touch.bind(touchBinding);
      // The language can change while the picker is open.
      title.setText(tr("sanctuaryTitle"));
      lang.setText(tr("langToggle"));
      this.hint.setText(tr("sanctuaryHint"));
      for (const { id, label } of this.rifts) {
        label.setText(`${TERRITORIES[id].name}\n${this.riftState(id)}`);
      }
    };
    this.events.on(Phaser.Scenes.Events.RESUME, resume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.events.off(Phaser.Scenes.Events.RESUME, resume),
    );
    if (data.showCompanions) this.openCompanions();
    else {
      this.cameras.main.fadeIn(600, 16, 0, 48);
      this.uiCam.fadeIn(600, 16, 0, 48);
    }
  }

  private introduction(binding: TouchBinding): Phaser.GameObjects.GameObject[] {
    return addDialogue(
      this,
      tr("motherTree"),
      [
        { text: tr("treeCall"), prompt: tr("treeNext") },
        { text: tr("treeQuest"), prompt: tr("treeAccept") },
      ],
      () => {
        this.save.introSeen = true;
        writeSave(this.save);
        this.touch.bind(binding);
        this.revealing = false;
      },
    );
  }

  private openCompanions(): void {
    if (this.leaving || this.revealing) return;
    this.player.setVelocity(0, 0);
    this.cameras.main.resetFX();
    this.uiCam.setVisible(false);
    this.scene.pause().launch("Map");
  }

  private companionPicker() {
    const owned = ownedCompanions(this.save, this.admin);
    const selected = selectedCompanion(this.save, this.admin);
    if (!selected) return null;
    const panel = this.add
      .rectangle(8, 40, 176, 44, 0x100030, 0.88)
      .setOrigin(0)
      .setStrokeStyle(1, 0xffd23f);
    const pet = this.add.sprite(27, 62, COMPANIONS[selected].texture);
    const title = addLabel(this, 46, 44, "", { color: 0xffd23f });
    const details = addLabel(this, 46, 57, "");
    // Each rescue waits beside its own Brèche, clear of the entrance.
    const residents = owned.map((id, i) => {
      const def = COMPANIONS[id];
      const door = this.rifts.find((r) => TERRITORIES[r.id].companion === id);
      const x = door ? door.x - door.direction * 12 : (15 + i) * T;
      const y = (door ? door.y + 42 : 14 * T) - def.shadow[1];
      const sprite = lit(this.add.sprite(x, y, def.texture))
        .play(def.idle)
        .setDepth(y + def.shadow[1])
        .setFlipX(door?.direction === 1);
      this.shadows.add(sprite, def.shadow[0], def.shadow[1]);
      const short = def.name.split(",")[0]!;
      const name = addLabel(this, x, y - 20, short)
        .setOrigin(0.5)
        .setDepth(10000);
      const zone = this.add.zone(x, y - 6, 46, 44).setInteractive({ useHandCursor: true });
      zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => choose(i));
      return { name, short, bounds: zone.getBounds() };
    });
    const show = () => {
      const id = selectedCompanion(this.save, this.admin);
      if (!id) return;
      const def = COMPANIONS[id];
      pet.play(def.idle);
      title.setText(`${def.name.split(",")[0]} · ${tr("changeCompanion")}`);
      details.setText(tr(id));
      residents.forEach(({ name, short }, i) => {
        const active = owned[i] === id;
        name.setText(active ? `> ${short} <` : short).setColor(active ? 0xffd23f : 0xf0ffff);
      });
    };
    const choose = (i: number) => {
      if (this.leaving || owned[i] === selectedCompanion(this.save, this.admin)) return;
      this.save.selectedCompanion = owned[i]!;
      writeSave(this.save);
      playSfx(this, "companion-join");
      show();
    };
    show();
    panel
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.openCompanions());
    const card = panel.getBounds();
    return {
      refresh: show,
      ui: [panel, pet, title, details],
      contains: (x: number, y: number) => {
        const point = this.cameras.main.getWorldPoint(x, y);
        return (
          card.contains(x, y) || residents.some(({ bounds }) => bounds.contains(point.x, point.y))
        );
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Ground, terrace, cliff and hedges
  // ---------------------------------------------------------------------------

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
          if (c === 27 || c === 28)
            this.add
              .sprite(c * T, r * T, "village", VILLAGE.waterfall)
              .setOrigin(0)
              .setDepth(3 * T + 1)
              .play({ key: "waterfall", startFrame: c % 3 });
          continue;
        }
        const roll = this.rnd.frac();
        const grass = roll < 0.1 ? TILE.grassFlowers : roll < 0.45 ? TILE.grassB : TILE.grass;
        lit(
          this.add
            .image(c * T, r * T, "tiles", ch === "T" ? TILE.grass : grass)
            .setOrigin(0)
            .setDepth(0),
        );
        for (const g of GROUND_LAYERS)
          if (g.on(c, r)) addCap(this, "ground", g.base, g.base + GROUND.nub, c, r, g.on, g.depth);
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
        if (ch === "f") this.addFence(solids, c, r);
        // the cliff and the hedges shade the ground at their foot
        if (r > 2 && ch !== "#")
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
    const gate = MAP[ROWS - 1]!.indexOf("=");
    this.solid(solids, (gate / 2) * T, (ROWS - 1) * T + 23, gate * T, 18);
    this.solid(solids, W - (gate / 2) * T, (ROWS - 1) * T + 23, gate * T, 18);

    // trees on the terrace, above the cliff
    for (const [v, c] of TERRACE_TREES) {
      const o = lit(
        this.add
          .image(c * T, 2.1 * T, "tree", v)
          .setOrigin(0.5, TREE_FEET)
          .setDepth(2.1 * T),
      );
      this.add
        .image(o.x, o.y - 4, "blob-shadow")
        .setScale(1.8, 0.8)
        .setDepth(o.depth - 1);
    }
  }

  /** A post-and-rail fence piece, autotiled with its neighbours, and its colliders. */
  private addFence(solids: Phaser.Physics.Arcade.StaticGroup, c: number, r: number): void {
    const mask = neighbourMask(isFence, c, r);
    lit(
      this.add
        .image(c * T, r * T - 16, "fence", mask)
        .setOrigin(0)
        .setDepth(r * T + 26),
    );
    // tucked to the feet of the posts, so Constantine can stand behind a fence
    if (mask & (2 | 8)) this.solid(solids, c * T + 16, r * T + 22, T, 10);
    if (mask & (1 | 4)) this.solid(solids, c * T + 16, r * T + 16, 8, T);
    if (!mask) this.solid(solids, c * T + 16, r * T + 22, 8, 8);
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
    // the vegetable garden: two rows of crops, then Fleurs-Soleil at the back fence
    for (let c = 3; c <= 7; c++) {
      for (let r = 14; r <= 15; r++) {
        if (c === 7 && r === 15) continue; // the scarecrow stands there
        const crop = CROPS[(c + r) % CROPS.length]!;
        const px = c * T + 16 + this.rnd.between(-3, 3);
        const py = r * T + 26;
        lit(this.add.image(px, py, "furniture", crop).setOrigin(0.5, FURN_FEET).setDepth(py));
      }
      const f = lit(
        this.add
          .sprite(c * T + 16, 16 * T + 28, "sun-flower")
          .setOrigin(0.5, 1)
          .play({ key: "sun-flower-sway", startFrame: c % 2 }),
      );
      f.setDepth(f.y - 3);
      this.add
        .image(f.x, f.y - 3, "blob-shadow")
        .setScale(0.4, 0.3)
        .setDepth(1);
    }
  }

  // ---------------------------------------------------------------------------
  // Buildings, trees, furniture, lights
  // ---------------------------------------------------------------------------

  /** A standing object with its feet at (x, y): a blob shadow, and a collider if solidW > 0. */
  private stand<O extends Phaser.GameObjects.Image>(
    solids: Phaser.Physics.Arcade.StaticGroup,
    o: O,
    shadowW: number,
    solidW = 0,
    solidH = 0,
  ): O {
    lit(o).setDepth(o.y);
    this.add
      .image(o.x, o.y - 2, "blob-shadow")
      .setScale(shadowW / 32, shadowW / 80)
      .setDepth(1);
    if (solidW) this.solid(solids, o.x, o.y - solidH / 2, solidW, solidH);
    return o;
  }

  private placeScenery(solids: Phaser.Physics.Arcade.StaticGroup, growing: boolean): void {
    // L'Arbre-Mère, home of Mère Nature (frame 0 Souche, frame 1 Grand arbre)
    const start = this.stage - Number(growing);
    this.tree = this.stand(
      solids,
      this.add
        .image(17 * T, 12.7 * T, "mother-tree", start ? 1 : 0)
        .setOrigin(0.5, MOTHER_FEET)
        .setScale(TREE_SCALE[start]!),
      70,
      40,
      18,
    );
    if (this.webgl) {
      const heart = this.lights.addLight(this.tree.x, this.tree.y - 24, 80, 0xffd23f, 0.8, 20);
      this.tweens.add({
        targets: heart,
        intensity: 0.45,
        duration: 1600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

    // Cottages: smoke from the chimney, warm light from the windows
    for (const [door, roof] of HOUSES) {
      const hx = (door + 0.5) * T;
      const hy = 10 * T;
      this.stand(
        solids,
        this.add.image(hx, hy, "house", roof).setOrigin(0.5, HOUSE_FEET),
        104,
        88,
        46,
      );
      if (!this.awake(hx < W / 2 ? "goudron" : "brumes")) continue;
      this.add
        .particles(hx + 28, hy - 120, "fx", {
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
        for (const [wx, wy] of [
          [-25, -22],
          [25, -22],
          [0, -66],
        ] as const) {
          const g = this.add
            .pointlight(hx + wx, hy + wy, 0xffc060, 16, 0.18, 0.12)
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

    // the Moulin-Chanteur grinds the Blé-d'Or, the tallest roof in the village
    const mill = this.stand(
      solids,
      this.add.sprite(9.7 * T, 21.5 * T, "windmill").setOrigin(0.5, MILL_FEET),
      60,
      46,
      20,
    );
    if (this.awake("cendres")) mill.play("windmill-spin");
    if (this.webgl && this.awake("cendres"))
      for (const wy of [-90, -48])
        this.add.pointlight(mill.x, mill.y + wy, 0xffc060, 12, 0.16, 0.12).setDepth(mill.y + 1);

    for (const [v, c, r] of TREES)
      this.stand(
        solids,
        this.add.image(c * T, r * T, "tree", v).setOrigin(0.5, TREE_FEET),
        56,
        14,
        10,
      );
    for (const [f, c, r, sw, sh] of BIG_FURNISHING)
      this.stand(
        solids,
        this.add.image(c * T, r * T, "furniture-big", f).setOrigin(0.5, BIG_FEET),
        sw,
        sw,
        sh,
      );
    for (const [f, c, r, sw, sh] of FURNISHING)
      this.stand(
        solids,
        this.add.image(c * T, r * T, "furniture", f).setOrigin(0.5, FURN_FEET),
        Math.max(sw, 14),
        sw,
        sh,
      );

    // Graine-Lumière brought back from a liberated territory
    if (this.stage) {
      const seed = this.stand(
        solids,
        this.add.sprite(19.5 * T, 9.7 * T, "light-seed").setOrigin(0.5, 1),
        26,
        20,
        10,
      );
      seed.play("light-seed-pulse");
      if (this.webgl) {
        const l = this.lights.addLight(seed.x, seed.y - 20, 90, 0xffd27a, 0.6, 24);
        this.tweens.add({ targets: l, intensity: 0.9, duration: 1000, yoyo: true, repeat: -1 });
      }
    }

    for (const [c, r] of LANTERNS) {
      const x = c * T;
      const y = r * T;
      this.stand(solids, this.add.image(x, y, "lantern").setOrigin(0.5, 1), 12, 8, 6);
      if (this.webgl && (x < DISTRICTS.brumes.x || this.awake("brumes"))) {
        this.add.pointlight(x, y - 38, 0xffc060, 10, 0.25, 0.12).setDepth(y - 1);
        this.flickers.push({
          light: this.lights.addLight(x, y - 30, 64, 0xffa850, 0.35, 26),
          base: 0.35,
          seed: this.rnd.frac() * 100,
        });
      }
    }
    for (const [c, r] of [
      [1.6, 7.6],
      [32.3, 20.4],
      [14.2, 4.0],
    ] as const)
      this.stand(
        solids,
        this.add.image(c * T, r * T, "props", PROP.boulder).setOrigin(0.5, 0.875),
        22,
        18,
        8,
      );
    lit(this.add.image(15.3 * T, 20.6 * T, "plants", PLANT.sign).setOrigin(0.5, 1)).setDepth(
      20.6 * T,
    );
  }

  /** The hens of the yard: they wander, stop, peck, and wander again. */
  private addHens(): void {
    for (let i = 0; i < 5; i++) {
      const s = lit(
        this.add.sprite(
          YARD.x + this.rnd.between(0, YARD.w),
          YARD.y + this.rnd.between(0, YARD.h),
          "hen",
        ),
      ).setOrigin(0.5, 0.875);
      this.shadows.add(s, 12, 0);
      this.hens.push({ s, tx: s.x, ty: s.y, next: this.rnd.between(0, 2000) });
    }
  }

  private updateHens(time: number, delta: number): void {
    for (const h of this.hens) {
      const dx = h.tx - h.s.x;
      const dy = h.ty - h.s.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        const step = Math.min(d, (HEN_SPEED * delta) / 1000);
        h.s.x += (dx / d) * step;
        h.s.y += (dy / d) * step;
        h.s.setFlipX(dx < 0);
        h.s.play("hen-walk", true);
      } else if (time > h.next) {
        // a new spot to scratch at, then a bout of pecking on arrival
        h.next = time + this.rnd.between(1500, 4500);
        h.tx = Phaser.Math.Clamp(h.s.x + this.rnd.between(-50, 50), YARD.x, YARD.x + YARD.w);
        h.ty = Phaser.Math.Clamp(h.s.y + this.rnd.between(-30, 30), YARD.y, YARD.y + YARD.h);
      } else if (h.s.anims.currentAnim?.key !== "hen-peck") h.s.play("hen-peck");
      h.s.setDepth(h.s.y);
    }
  }

  // ---------------------------------------------------------------------------
  // The Brèches: the way into each territory of the Faille Noire
  // ---------------------------------------------------------------------------

  private awake(id: TerritoryId): boolean {
    return this.admin || this.save.liberated.includes(id);
  }

  private addBlight(id: TerritoryId, veil: Phaser.GameObjects.GameObject[]): void {
    const { sources, mote, patrols } = BLIGHT[id];
    // Only borrow the monsters' appearance: no physics, targeting or attacks.
    for (const [kind, from, to, feet] of patrols) {
      const { texture, anim, shadow } = ENEMIES[kind];
      const guard = this.add
        .sprite(from, feet - shadow[1], texture)
        .play(anim)
        .setFlipX(to < from)
        .setDepth(9055);
      this.shadows.add(guard, ...shadow).setDepth(9054);
      veil.push(guard);
      const patrol = this.tweens.add({
        targets: guard,
        x: to,
        duration: Math.abs(to - from) * 32,
        hold: 450,
        repeatDelay: 450,
        yoyo: true,
        repeat: -1,
        onYoyo: () => guard.setFlipX(to > from),
        onRepeat: () => guard.setFlipX(to < from),
      });
      guard.once(Phaser.GameObjects.Events.DESTROY, () => patrol.stop());
    }
    sources.forEach(([x, y], i) => {
      const size = i % 2 ? 1.35 : 1;
      switch (id) {
        case "goudron":
          veil.push(
            this.add
              .sprite(x, y, "goudron-puddle")
              .play("goudron-puddle")
              .setScale(size * 1.4, size)
              .setDepth(9051),
          );
          break;
        case "brumes":
          veil.push(
            this.add
              .sprite(x, y, "brumes-cloud")
              .play({ key: "brumes-cloud", startFrame: i })
              .setScale(size)
              .setFlipX(i % 2 === 0)
              .setAlpha(0.53)
              .setDepth(9051),
          );
          break;
        case "cendres":
          veil.push(
            this.add.image(x, y, "cendres-hole").setDepth(9051),
            this.add
              .sprite(x, y - 5, "flame")
              .play("flame")
              .setScale(size)
              .setDepth(9052),
            this.add
              .sprite(x + 3, y - 23, "cendres-soot")
              .play("cendres-soot")
              .setAlpha(0.55)
              .setDepth(9053),
          );
          break;
        case "rouille":
          if (i % 2) veil.push(this.add.image(x - 25, y - 16, "rouille-props", 2).setDepth(9051));
          veil.push(
            this.add
              .image(x + 8, y, "rouille-slick")
              .setScale(size)
              .setDepth(9051),
            this.add.image(x - 12, y - 8, "rouille-props", 3).setDepth(9052),
          );
          break;
      }
      const gas = id === "brumes";
      const oil = id === "rouille";
      veil.push(
        this.add
          .particles(x, y, "fx", {
            frame: mote,
            x: { min: -12, max: 12 },
            frequency: gas ? 480 : 220,
            lifespan: oil ? 800 : 1800,
            speedX: { min: -5, max: 6 },
            speedY: oil ? -28 : { min: -25, max: -12 },
            gravityY: oil ? 80 : 0,
            scale: gas ? { start: 0.6, end: 2 } : { start: 1.2, end: 0.5 },
            alpha: { start: gas ? 0.35 : 0.9, end: 0 },
            tint: TERRITORIES[id].glow,
            advance: 1800,
          })
          .setDepth(9054),
      );
    });
  }

  private shadeDistricts(solids: Phaser.Physics.Arcade.StaticGroup, restored?: TerritoryId): void {
    for (const id of TERRITORY_ORDER) {
      if (this.awake(id) && id !== restored) continue;
      const { x, y, w, h } = DISTRICTS[id];
      // The low roots sit between the road and the garden fence.
      const rootY = (y || h) - 20;
      if (id !== restored) {
        const top = y ? rootY - 7 : y;
        this.solid(solids, x + w / 2, (top + y + h) / 2, w, y + h - top);
      }
      const { x: edge, y: gateY, direction } = sill(id);
      const hasGate = this.rifts.some((r) => r.id === id);
      const veil: Phaser.GameObjects.GameObject[] = [];
      this.addBlight(id, veil);
      // Echo the arena floor beneath the scenery, keeping the village paths visible.
      veil.push(this.add.rectangle(x, y, w, h, BLIGHT[id].ground, 0.68).setOrigin(0).setDepth(0.9));
      // Feather the mist into the roots without relying on WebGL filters.
      for (let i = 0; i < 6; i++) {
        const inset = i * 5;
        veil.push(
          this.add
            .rectangle(
              x ? x + inset : x,
              y ? y + inset : y,
              w - inset,
              h - inset,
              BLIGHT[id].shade,
              0.18,
            )
            .setOrigin(0)
            .setDepth(9050),
        );
      }
      const root = (rx: number, ry: number, frame: number, angle = 0) => {
        veil.push(
          this.add
            .image(rx, ry, "doors", frame + DOOR.frames - 1)
            .setAngle(angle)
            .setScale(1, frame === DOOR.growH ? 0.5 : 1)
            .setTint(BLIGHT[id].roots)
            .setDepth(9060),
        );
      };
      for (let row = Math.max(3 * T, y); row < y + h; row += T) {
        // Bend the final root segments behind the far and near stone pillars.
        if (hasGate && row === gateY - 3 * T) {
          root(edge - direction * 3, gateY - 76, DOOR.growV, direction * 17);
        } else if (hasGate && row === gateY + T) {
          root(edge + direction * 10, gateY + 22, DOOR.growV, direction * 8);
        } else if (!hasGate || row < gateY - 3 * T || row > gateY + T) {
          root(edge + direction * 6, row, DOOR.growV);
        }
      }
      // The southern district owns the shared root line until it opens.
      if (y || this.awake(x ? "rouille" : "cendres"))
        for (let col = x; col < x + w; col += T) root(col + T / 2, rootY, DOOR.growH);
      if (id === restored)
        this.tweens.add({
          targets: veil,
          alpha: 0,
          delay: 1550,
          duration: 850,
          onComplete: () => veil.forEach((o) => o.destroy()),
        });
    }
  }

  private reveal(id: TerritoryId): void {
    const { x, y, w, h } = DISTRICTS[id];
    const cleared = sill(id);
    const next = TERRITORY_ORDER[TERRITORY_ORDER.indexOf(id) + 1];
    const focus = next ? sill(next) : { x: x + w / 2, y: y + h / 2 };
    this.camTarget.set(this.tree.x, this.tree.y - 54);
    this.time.delayedCall(600, () => {
      if (this.stage === 1) this.tree.setFrame(1).setScale(0.25);
      this.tweens.add({
        targets: this.tree,
        scale: TREE_SCALE[this.stage]!,
        duration: 700,
        ease: "Back.easeOut",
      });
      playSfx(this, "companion-join");
    });
    // Show the cleared border before crossing the plaza to the next arch.
    this.tweens.chain({
      targets: this.camTarget,
      tweens: [
        { x: cleared.x, y: cleared.y, delay: 1100, duration: 550, ease: "Sine.easeInOut" },
        { x: focus.x, y: focus.y, delay: 400, duration: 650, ease: "Sine.easeInOut" },
        { x: this.player.x, y: this.player.y, delay: 500, duration: 550, ease: "Sine.easeInOut" },
      ],
      onComplete: () => {
        this.revealing = false;
      },
    });
  }

  private buildRifts(solids: Phaser.Physics.Arcade.StaticGroup, restored?: TerritoryId): void {
    TERRITORY_ORDER.forEach((id, i) => {
      if (!this.admin && !isUnlocked(this.save, id)) return;
      const m = TERRITORIES[id];
      const { x, y, direction } = sill(id);
      const depth = this.awake(id) ? y : 9061;
      const unseal = !!restored && TERRITORY_ORDER[i - 1] === restored;
      // The face sits five pixels plaza-side of the stonework's centre.
      const mouthX = x - direction * 5;
      const mouthY = y - 33;
      const gate = lit(
        this.add
          .image(x, y, "rift-gate", unseal ? RIFT.sealed : RIFT.open)
          .setOrigin(0.5, 76 / 80)
          .setFlipX(direction > 0)
          .setDepth(depth),
      );
      this.add
        .image(x, y - 10, "blob-shadow")
        .setScale(1.6, 0.85)
        .setDepth(1);
      this.solid(solids, x, y - ARCH.halfHeight, ARCH.halfWidth * 2, ARCH.halfHeight * 2);

      const label = addLabel(this, x, y - 84, `${m.name}\n${this.riftState(id)}`, {
        align: "center",
        color: 0xf0ffff,
      })
        .setOrigin(0.5, 1)
        .setDepth(9_600)
        .setAlpha(0);
      this.rifts.push({ id, x, y, direction, label });

      const swirl = this.add
        .sprite(mouthX, mouthY, "rift-swirl")
        .setOrigin(0.5, 26 / 48)
        .setFlipX(direction > 0)
        .setDepth(depth + 0.5)
        .setTint(m.glow)
        .setBlendMode(Phaser.BlendModes.ADD)
        .play({ key: "rift-swirl", startFrame: i % 4 });
      const motes = this.add
        .particles(mouthX, mouthY, "fx", {
          frame: [FX.twinkle, FX.dot],
          emitZone: {
            type: "random",
            source: new Phaser.Geom.Ellipse(0, 0, 16, 34),
          } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
          frequency: 260,
          lifespan: 1400,
          speedY: { min: -16, max: -6 },
          scale: { start: 0.5, end: 0 },
          alpha: { start: 0.9, end: 0 },
          tint: [m.glow, 0xffffff],
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(depth + 1);
      const glows: Glow[] = [swirl, motes];
      if (this.webgl) {
        glows.push(this.add.pointlight(mouthX, mouthY, m.glow, 30, 0.22, 0.1).setDepth(depth + 1));
        const l = this.lights.addLight(mouthX, mouthY + 6, 80, m.glow, 0.6, 22);
        this.tweens.add({ targets: l, intensity: 0.35, duration: 1300, yoyo: true, repeat: -1 });
      }
      if (unseal) this.unseal(gate, glows, mouthX, mouthY);
    });
  }

  private riftState(id: TerritoryId): string {
    if (this.save.liberated.includes(id)) return tr("freed");
    const palier = this.save.palier[id] ?? 0;
    return palier >= ELITE_PALIER ? tr("resumeHeartShort") : tr("reconquer");
  }

  /** A liberation opened this Brèche: Mère Nature's brambles part as Constantine arrives. */
  private unseal(gate: Phaser.GameObjects.Image, glows: Glow[], x: number, y: number): void {
    for (const g of glows) g.setAlpha(0);
    this.time.delayedCall(2700, () => {
      gate.setFrame(RIFT.open);
      this.steps.explode(24, x, y);
      this.cameras.main.shake(160, 0.003);
      playSfx(this, "companion-join");
      this.tweens.add({ targets: glows, alpha: 1, duration: 700 });
    });
  }

  private updateRifts(): void {
    const p = this.player;
    const feet = p.y + 14;
    for (const r of this.rifts) {
      const shown = Math.hypot(p.x - r.x, feet - r.y) < LABEL_RANGE;
      r.label.setAlpha(Phaser.Math.Linear(r.label.alpha, shown ? 1 : 0, 0.2));
      const approach = (r.x - p.x) * r.direction;
      if (
        approach > 0 &&
        approach <= ARCH.halfWidth + p.body!.halfWidth + 1 &&
        Math.abs(feet - (r.y - ARCH.halfHeight)) <= ARCH.halfHeight &&
        p.body!.velocity.x * r.direction > 0
      )
        this.enter(r);
    }
  }

  private enter({ id, x, y }: Rift): void {
    this.leaving = true;
    this.player.setVelocity(0, 0);
    this.player.setDepth(9064);
    playSfx(this, "ui-confirm");
    this.tweens.add({ targets: this.player, x, y: y - 32, alpha: 0, scale: 0.6, duration: 380 });
    this.cameras.main.fadeOut(400, 16, 0, 48);
    this.uiCam.fadeOut(400, 16, 0, 48);
    this.time.delayedCall(420, () => this.scene.start("Game", { territory: id }));
  }

  // ---------------------------------------------------------------------------
  // Life: grass, flowers, butterflies, birds, leaves, pollen, the waterfall
  // ---------------------------------------------------------------------------

  private isLawn(x: number, y: number): boolean {
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (cell(c, r) !== ".") return false;
    const inBox = (b: { x: number; y: number; w: number; h: number }, pad: number) =>
      x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
    return !inBox(POND, 6) && !inBox(FIELD, 6) && !inBox(YARD, 8);
  }

  private addLife(): void {
    // grass tufts and flowers swaying on the lawn
    let placed = 0;
    for (let i = 0; i < 400 && placed < 110; i++) {
      const x = this.rnd.between(T + 8, W - T - 8);
      const y = this.rnd.between(3 * T + 10, H - T - 4);
      if (!this.isLawn(x, y)) continue;
      // Reserve the full root line even when it has receded, so the lawn stays stable.
      if (Math.abs(x - DISTRICTS.goudron.w) < 28 || Math.abs(x - DISTRICTS.brumes.x) < 28) continue;
      if (
        (x < DISTRICTS.goudron.w || x > DISTRICTS.brumes.x) &&
        Math.abs(y - DISTRICTS.cendres.y) < 32
      )
        continue;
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
    if (this.stage)
      this.add
        .particles(this.tree.x, this.tree.y - 115 * TREE_SCALE[this.stage]!, "fx", {
          frame: [FX.leaf, FX.leaf, FX.petal],
          emitZone: {
            type: "random",
            source: new Phaser.Geom.Ellipse(0, 0, 110, 50),
          } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
          frequency: 1800 / this.stage,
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

  override update(time: number, delta: number): void {
    const p = this.player;
    if (this.leaving) return;
    const stick = this.touch.active ? this.touch.move : null;
    const move = stick && stick.lengthSq() > 0 ? stick : readMove(this.keys);
    const moving = move.lengthSq() > 0;
    this.hint.setVisible(!this.touch.active && !this.revealing);
    if (!this.revealing) {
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
      this.updateRifts();
    }

    const cam = this.cameras.main;
    const sun = { x: cam.midPoint.x + SUN_OFFSET.x, y: cam.midPoint.y + SUN_OFFSET.y };
    this.sun?.setPosition(sun.x, sun.y);
    for (const f of this.flickers) {
      const n = Math.sin(time * 0.013 + f.seed) * 0.6 + Math.sin(time * 0.037 + f.seed * 3) * 0.4;
      f.light.setIntensity(f.base * (0.92 + n * 0.08));
    }
    this.updateButterflies(time);
    this.updateHens(time, delta);
    this.shadows.update(sun);
  }
}
