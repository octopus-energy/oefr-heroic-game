import Phaser from "phaser";
import { isWebGL, lit } from "../../fx/render";
import { addFog, addTarPool } from "../../fx/shaders";
import { DECOR, FX, TILE_SIZE as T } from "../../sprites";
import type { Companion } from "../companion";
import type { LevelTerritoryDef } from "../level/types";
import type { Arena, Faille, GroundZone, ArenaTerritoryDef, Trap } from "../types";
import { standardWave } from "../waves";
import { buildRoom } from "./room";

// Marais de Goudron (Pétrole). « La fumée du Troll cache le soleil. » A tar
// swamp under a smoky sky: black oily pools with a rainbow sheen, rotting
// boardwalks, drowned trees, a pumpjack still nodding for Mazoutor, and four
// grassy islets, the only refuge from the Grand Gluant's Marée noire.
//
//   # bank (cap)   f bank face, 2 tiles   s face, 1 tile   . peat
//   = | boardwalk planks   _ broken plank   o stepping stones
const MAP = [
  "############################",
  "#ffffffffffffffffffffffffff#",
  "#ffffffffffffffffffffffffff#",
  "#..........................#",
  "#..........o....o..........#",
  "#..........................#",
  "#...##...........===.......#",
  "#...##.....................#",
  "#...ss.............|.......#",
  "#..................|.......#",
  "#..................|.......#",
  "#..................|.......#",
  "#.....................##...#",
  "#.....................##...#",
  "#.........=__=........ss...#",
  "#............|.............#",
  "#............|.............#",
  "#............|.............#",
  "#............|.............#",
  "############################",
];

/** Frame indexes in goudron-floor.png (FLOOR_TILES in scripts/sprites/goudron.mjs). */
const MARSH_TILE = {
  peat: 0,
  peatB: 1,
  peatGrass: 2,
  mudCracked: 3,
  moss: 4,
  tarStain: 5,
  roots: 6,
  bones: 7,
  plankH: 8,
  plankV: 9,
  plankBroken: 10,
  stones: 11,
  drain: 12,
} as const;

/** Floor tiles of the peat and how often each is drawn. */
const MARSH_FLOOR: [frame: number, weight: number][] = [
  [MARSH_TILE.peat, 30],
  [MARSH_TILE.peatB, 26],
  [MARSH_TILE.peatGrass, 14],
  [MARSH_TILE.moss, 9],
  [MARSH_TILE.roots, 5],
  [MARSH_TILE.tarStain, 4],
  [MARSH_TILE.mudCracked, 3],
  [MARSH_TILE.bones, 0.6],
  [MARSH_TILE.drain, 0.4],
];

/** Frame indexes in goudron-props.png (marshProp in the generator). */
const MARSH_PROP = {
  reeds: 0, // 2 sway frames
  cattails: 2, // 2 sway frames
  stump: 4,
  boulder: 5,
  drum: 6,
  pipe: 7,
  valve: 8,
  skull: 9,
  lilies: 10,
  mushrooms: 11,
  jerrycan: 12,
  sign: 13,
  lantern: 14,
  roots: 15,
} as const;

/** Frame indexes in goudron-fx.png (marshFx in the generator). */
export const MARSH_FX = {
  wisp: 0,
  bubble: 1,
  paw: 2,
  sun: 3,
  fluff: 4,
  tarDrop: 5,
  rain: 6,
} as const;

/** Frames of goudron-puddle.png: welling up, then active. */
export const PUDDLE_F = { rise: 0, active: 3 } as const;

/** Tiles overlaid on the peat for the map's special characters. */
const OVERLAY: Record<string, number> = {
  "=": MARSH_TILE.plankH,
  "|": MARSH_TILE.plankV,
  _: MARSH_TILE.plankBroken,
  o: MARSH_TILE.stones,
};

/** Where the Graine-Lumière stands (centre of the dais). */
const SEED_POS = { x: 14 * T, y: 10.5 * T };

/** Grassy islets: refuges from the Marée noire, clean of trap puddles. [x, y in tiles, decal variant] */
const ISLETS: [c: number, r: number, v: number][] = [
  [6.5, 4.6, 0],
  [8, 14.5, 1],
  [21.5, 5.2, 1],
  [20, 16.3, 0],
];

/** Walkable top of an islet around its centre, in pixels. */
const ISLET_R = { x: 36, y: 15 };

/** Whether a point stands on an islet (a zone of kind "islet"): the Grand Gluant's tide spares them. */
export function onIslet(f: Faille, x: number, y: number): boolean {
  return f.zones.some(
    (z) => z.kind === "islet" && ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 < 1,
  );
}

/**
 * Black water pools (shader blobs): [x, y in tiles, w, h in px]. Pairs leave a
 * gap for a boardwalk to cross. They slow Constantine but are the marsh
 * itself ("bog"), not tar: the Lanterne doesn't melt them, the Gluant doesn't drink them.
 */
const POOLS: [c: number, r: number, w: number, h: number][] = [
  [9.5, 9.5, 100, 48],
  [17.6, 11, 70, 50],
  [21, 11, 70, 50],
  [12, 16.6, 76, 40],
  [15.2, 16.6, 76, 40],
  [2.2, 12, 60, 60],
  [14, 4.3, 90, 34],
  [25.5, 9.5, 56, 48],
];
const BOG_SLOW = 0.6;

/** Drowned trees: [x, feet y in tiles, variant]. Solid at the trunk. */
const TREES: [c: number, r: number, v: number][] = [
  [2.3, 4.9, 0],
  [15.6, 8.2, 1],
  [4, 15.9, 2],
  [25.3, 15.8, 1],
  [10.6, 6.2, 2],
];

/** Lanterns on posts: [x, feet y in tiles]. The arena's warm lights. */
const LANTERNS: [c: number, r: number][] = [
  [11.6, 14.2],
  [16.6, 6.4],
  [12.4, 3.7],
  [25.6, 13],
  [5.2, 12.2],
];

/** The sunken pumpjack, Mazoutor's well: feet position in tiles. */
const PUMP = { c: 24.9, r: 5.6 };

/** Floor props: [frame, x, feet y in tiles, solid]. */
const PROPS: [frame: number, c: number, r: number, solid: boolean][] = [
  [MARSH_PROP.reeds, 7.6, 9.4, false],
  [MARSH_PROP.cattails, 11.4, 10, false],
  [MARSH_PROP.reeds, 16.2, 12.2, false],
  [MARSH_PROP.cattails, 22.6, 10.4, false],
  [MARSH_PROP.reeds, 10.8, 17.3, false],
  [MARSH_PROP.cattails, 16.9, 17.2, false],
  [MARSH_PROP.reeds, 3.2, 12.9, false],
  [MARSH_PROP.cattails, 13.2, 4.9, false],
  [MARSH_PROP.reeds, 24.6, 10.3, false],
  [MARSH_PROP.cattails, 1.6, 7.4, false],
  [MARSH_PROP.stump, 8.6, 3.6, true],
  [MARSH_PROP.boulder, 18.4, 3.8, true],
  [MARSH_PROP.boulder, 1.7, 17.6, true],
  [MARSH_PROP.drum, 23.4, 3.6, true],
  [MARSH_PROP.drum, 25.9, 17.6, true],
  [MARSH_PROP.valve, 26.3, 6.9, true],
  [MARSH_PROP.pipe, 6.7, 11.7, true],
  [MARSH_PROP.pipe, 24.2, 13.9, true],
  [MARSH_PROP.skull, 17.4, 15.1, false],
  [MARSH_PROP.lilies, 9.2, 11.4, false],
  [MARSH_PROP.lilies, 19, 8.7, false],
  [MARSH_PROP.mushrooms, 3.4, 3.8, false],
  [MARSH_PROP.mushrooms, 22.5, 17.6, false],
  [MARSH_PROP.jerrycan, 15.6, 14.4, false],
  [MARSH_PROP.sign, 12.3, 7.3, false],
  [MARSH_PROP.roots, 6.2, 17.2, false],
  [MARSH_PROP.roots, 26, 3.9, false],
];

/** Flat props drawn on the ground rather than sorted by their feet. */
const FLAT_PROPS = new Set<number>([MARSH_PROP.skull, MARSH_PROP.lilies, MARSH_PROP.roots]);

/** Rusty pipes on the north bank, dripping tar: x in tiles. */
const WALL_PIPES = [5.5, 13.5, 20.5];

// Trap tuning: puddles of crude oil well up from the peat
const TRAP = {
  /** Time between two puddles at trap level 0.25 and 1. */
  every: [8000, 2800],
  /** Puddle half-width at level 0.25 and 1 (height is 0.42 of it). */
  size: [15, 26],
  /** Bubbling warning before it sticks; Sol smells it sooner. */
  warn: 1400,
  warnSol: 2400,
  /** How long an active puddle stays. */
  life: [9000, 14_000],
  /** Most puddles at once, at level 0.25 and 1. */
  max: [3, 9],
  slow: 0.5,
  /** Share of puddles that well up near Constantine. */
  nearPlayer: 0.55,
};

interface Lamp {
  light: Phaser.GameObjects.Light | null;
  glow: Phaser.GameObjects.PointLight | null;
  seed: number;
}

interface Wisp {
  glow: Phaser.GameObjects.PointLight | null;
  dot: Phaser.GameObjects.Image;
  cx: number;
  cy: number;
  seed: number;
}

export function buildGoudronArena(scene: Phaser.Scene): Arena {
  const webgl = isWebGL(scene);
  const rnd = new Phaser.Math.RandomDataGenerator(["marais-de-goudron"]);
  const room = buildRoom(scene, {
    map: MAP,
    rnd,
    floorSheet: "goudron-floor",
    floorFrames: MARSH_FLOOR,
    wallSheet: "goudron-walls",
  });
  const { solids } = room;
  const W = room.width;
  const H = room.height;
  const floor = room.floor;

  // --- Boardwalks and stepping stones over the peat and the pools -------------
  for (let r = 0; r < room.rows; r++)
    for (let c = 0; c < room.cols; c++) {
      const frame = OVERLAY[room.cell(c, r)];
      if (frame === undefined) continue;
      lit(
        scene.add
          .image(c * T, r * T, "goudron-floor", frame)
          .setOrigin(0)
          .setDepth(1.7),
      );
      // the posts of the boardwalk, sunk in the bog
      if (frame !== MARSH_TILE.stones && rnd.frac() < 0.5)
        scene.add
          .image(c * T + 4, r * T + T - 2, "blob-shadow")
          .setScale(0.25, 0.2)
          .setDepth(1.6);
    }

  // --- Black water pools (shader, or a flat decal in Canvas) -------------------
  const zones: GroundZone[] = [];
  const bubbles = scene.add
    .particles(0, 0, "goudron-fx", {
      frame: MARSH_FX.bubble,
      emitting: false,
      lifespan: 900,
      scale: { start: 0.5, end: 1.3 },
      alpha: { start: 1, end: 0 },
    })
    .setDepth(1.75);
  const bubbleZones: Phaser.Geom.Ellipse[] = [];
  POOLS.forEach(([c, r, w, h], i) => {
    const x = c * T;
    const y = r * T;
    if (webgl) addTarPool(scene, x, y, w, h, i * 5.1 + 2.3).setDepth(1.5);
    else
      scene.add
        .image(x, y, "decor", DECOR.tarPuddle)
        .setScale(w / 26, h / 12)
        .setDepth(1.5);
    zones.push({ kind: "bog", x, y, rx: w * 0.38, ry: h * 0.38, slow: BOG_SLOW });
    bubbleZones.push(new Phaser.Geom.Ellipse(x, y, w * 0.6, h * 0.5));
  });

  // --- Islets ---------------------------------------------------------------
  for (const [c, r, v] of ISLETS) {
    zones.push({ kind: "islet", x: c * T, y: r * T, rx: ISLET_R.x, ry: ISLET_R.y });
    lit(
      scene.add
        .image(c * T, r * T + 2, "goudron-island", v)
        .setDepth(1.8)
        .setFlipX(rnd.frac() < 0.5),
    );
  }

  // --- Dais of the Graine-Lumière --------------------------------------------
  lit(
    scene.add
      .image(SEED_POS.x, SEED_POS.y + 2, "dais")
      .setOrigin(0.5, 0.62)
      .setDepth(2),
  );

  // --- Drowned trees, the pumpjack, props -------------------------------------
  for (const [c, r, v] of TREES) {
    const x = c * T;
    const y = r * T;
    lit(
      scene.add
        .image(x, y, "goudron-trees", v)
        .setOrigin(0.5, 0.95)
        .setDepth(y)
        .setFlipX(rnd.frac() < 0.5),
    );
    room.addSolid(x, y - 4, 18, 10);
  }
  const pump = lit(
    scene.add
      .sprite(PUMP.c * T, PUMP.r * T, "goudron-pump")
      .setOrigin(0.5, 0.92)
      .setDepth(PUMP.r * T)
      .play("goudron-pump"),
  );
  room.addSolid(pump.x - 4, pump.y - 6, 64, 14);

  for (const [frame, c, r, solid] of PROPS) {
    const x = c * T;
    const y = r * T;
    const flat = FLAT_PROPS.has(frame);
    const p = lit(
      scene.add
        .sprite(x, y, "goudron-props", frame)
        .setOrigin(0.5, 0.9)
        .setDepth(flat ? 2 : y)
        .setFlipX(rnd.frac() < 0.4),
    );
    if (frame === MARSH_PROP.reeds || frame === MARSH_PROP.cattails)
      p.play({
        key: frame === MARSH_PROP.reeds ? "goudron-reeds" : "goudron-cattails",
        startFrame: rnd.between(0, 1),
        frameRate: 1.4 + rnd.frac(),
      });
    if (!flat)
      scene.add
        .image(x, y - 1, "blob-shadow")
        .setScale(solid ? 0.75 : 0.5, 0.5)
        .setDepth(3);
    if (solid) room.addSolid(x, y - 4, 18, 9);
    if (frame === MARSH_PROP.mushrooms && webgl) {
      const g = scene.add.pointlight(x, y - 10, 0x9fe86a, 14, 0.14, 0.14).setDepth(y + 1);
      scene.tweens.add({
        targets: g,
        intensity: 0.05,
        duration: 1600 + rnd.between(0, 900),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  // --- Lanterns: the warm lights of the marsh ---------------------------------
  const lamps: Lamp[] = [];
  for (const [c, r] of LANTERNS) {
    const x = c * T;
    const y = r * T;
    lit(scene.add.image(x, y, "goudron-props", MARSH_PROP.lantern).setOrigin(0.5, 0.9).setDepth(y));
    scene.add
      .image(x, y - 1, "blob-shadow")
      .setScale(0.4, 0.4)
      .setDepth(3);
    room.addSolid(x, y - 3, 8, 6);
    // the lamp hangs at the end of the arm, right of the post
    const lx = x + 4;
    const ly = y - 14;
    const lamp: Lamp = { light: null, glow: null, seed: rnd.frac() * 100 };
    if (webgl) {
      lamp.light = scene.lights.addLight(lx, ly + 16, 150, 0xffb050, 1.3, 50);
      lamp.glow = scene.add.pointlight(lx, ly, 0xffa040, 16, 0.35, 0.12).setDepth(y + 1);
    }
    lamps.push(lamp);
    // moths circling the flame
    scene.add
      .particles(lx, ly, "fx", {
        frame: FX.dust,
        frequency: 700,
        lifespan: 2400,
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Circle(0, 0, 9),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        speed: { min: 4, max: 12 },
        alpha: { values: [0, 1, 0.8, 0] },
        tint: 0xffe0b0,
      })
      .setDepth(y + 2);
  }

  // --- North bank: rusty pipes dripping tar -----------------------------------
  const northDepth = 3 * T + 2;
  const ripples = scene.add
    .particles(0, 0, "fx", {
      frame: FX.ripple,
      emitting: false,
      lifespan: 500,
      scaleX: { start: 0.3, end: 1.2 },
      scaleY: { start: 0.15, end: 0.6 },
      alpha: { start: 0.6, end: 0 },
    })
    .setDepth(2);
  for (const c of WALL_PIPES) {
    const x = c * T;
    lit(scene.add.image(x, 2.3 * T, "decor", DECOR.pipe).setDepth(northDepth + 1));
    scene.add
      .particles(x, 3 * T - 4, "fx", {
        frame: FX.drop,
        frequency: 800 + rnd.between(0, 700),
        lifespan: 160,
        gravityY: 600,
        deathCallback: (p: Phaser.GameObjects.Particles.Particle) => ripples.explode(1, x, p.y + 4),
      })
      .setDepth(3 * T + 6);
    lit(
      scene.add
        .image(x, 3 * T + 6, "tar-trail")
        .setScale(0.7)
        .setDepth(1),
    );
  }

  // --- Ambient life -----------------------------------------------------------
  // oily bubbles popping on the pools
  scene.time.addEvent({
    delay: 160,
    loop: true,
    callback: () => {
      const z = rnd.pick(bubbleZones);
      const p = z.getRandomPoint();
      bubbles.explode(1, p.x, p.y);
    },
  });

  // low mist creeping over the ground
  scene.add
    .particles(0, 0, "fx", {
      frame: FX.smoke,
      emitZone: {
        type: "random",
        source: floor,
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      frequency: 220,
      lifespan: { min: 5000, max: 8000 },
      speedX: { min: 3, max: 10 },
      speedY: { min: -2, max: 2 },
      scale: { start: 1.5, end: 3 },
      alpha: { values: [0, 0.16, 0.12, 0] },
      tint: [0x8a9a8c, 0x6c6a80],
      advance: 6000,
    })
    .setDepth(8_600);

  // the Troll's smoke drifting over the marsh, reed fluff on the wind
  scene.add
    .particles(0, 0, "fx", {
      frame: FX.smoke,
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Rectangle(-60, 0, W, H),
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      frequency: 380,
      lifespan: 9000,
      speedX: { min: 8, max: 16 },
      speedY: { min: -3, max: 1 },
      scale: { start: 3, end: 5 },
      alpha: { values: [0, 0.1, 0.08, 0] },
      tint: 0x3a3040,
      advance: 9000,
    })
    .setDepth(8_850);
  scene.add
    .particles(0, 0, "goudron-fx", {
      frame: MARSH_FX.fluff,
      emitZone: {
        type: "random",
        source: floor,
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      frequency: 500,
      lifespan: 6000,
      speedX: { min: 6, max: 14 },
      speedY: { min: -6, max: 2 },
      rotate: { min: 0, max: 360 },
      alpha: { values: [0, 0.9, 0.7, 0] },
      advance: 5000,
    })
    .setDepth(8_400);

  // will-o'-wisps drifting over the pools
  const wisps: Wisp[] = [];
  for (const [c, r] of [POOLS[0]!, POOLS[3]!, POOLS[5]!, POOLS[7]!]) {
    const dot = scene.add
      .image(c * T, r * T - 14, "goudron-fx", MARSH_FX.wisp)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(8_500);
    const glow = webgl
      ? scene.add.pointlight(dot.x, dot.y, 0x8ff0b0, 20, 0.2, 0.1).setDepth(8_499)
      : null;
    wisps.push({ glow, dot, cx: dot.x, cy: dot.y, seed: rnd.frac() * 100 });
  }

  // shafts of pale sunlight piercing the smoke
  for (const [x, a] of [
    [7 * T, 0.07],
    [19 * T, 0.05],
  ] as const) {
    const ray = scene.add
      .image(x, H * 0.35, "gradient")
      .setScale(14, 12)
      .setAngle(24)
      .setTint(0xfff0c0)
      .setAlpha(a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(8_700);
    scene.tweens.add({
      targets: ray,
      alpha: a * 0.3,
      duration: 4000 + rnd.between(0, 2000),
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  if (webgl) {
    addFog(scene, 0, 0, W, H, 0.3).setDepth(8_800);
    // the red warning lamp of the pumpjack
    const red = scene.add
      .pointlight(pump.x + 31, pump.y - 28, 0xff3e68, 14, 0.4, 0.1)
      .setDepth(pump.depth + 1);
    scene.tweens.add({ targets: red, intensity: 0.05, duration: 500, yoyo: true, repeat: -1 });
  }

  const update = (time: number): void => {
    for (const l of lamps) {
      const n = Math.sin(time * 0.009 + l.seed) * 0.6 + Math.sin(time * 0.031 + l.seed * 3) * 0.4;
      l.light?.setIntensity(1.3 + n * 0.12);
      if (l.glow) l.glow.intensity = 0.32 + n * 0.06;
    }
    for (const w of wisps) {
      const t = time * 0.0004 + w.seed;
      const x = w.cx + Math.sin(t * 1.3) * 34 + Math.sin(t * 3.1) * 8;
      const y = w.cy + Math.sin(t * 1.7) * 12 + Math.sin(t * 5) * 3;
      const pulse = 0.6 + 0.4 * Math.sin(time * 0.004 + w.seed);
      w.dot.setPosition(x, y).setAlpha(pulse);
      w.glow?.setPosition(x, y);
      if (w.glow) w.glow.intensity = 0.12 + pulse * 0.1;
    }
  };

  return {
    solids,
    width: W,
    height: H,
    floor,
    seedPos: SEED_POS,
    zones,
    isOpen: room.isOpen,
    update,
  };
}

// -----------------------------------------------------------------------------
// The trap: puddles of crude oil welling up from the peat
// -----------------------------------------------------------------------------

const lerp = ([a, b]: number[], t: number): number => Phaser.Math.Linear(a!, b!, t);

function createPuddleTrap(f: Faille): Trap {
  const scene = f.scene;
  let next = f.time.now + 4000;
  let live = 0;

  const placeFor = (r: number): Phaser.Math.Vector2 | null => {
    const p = f.player;
    const b = f.arena.floor;
    for (let i = 0; i < 20; i++) {
      const near = Math.random() < TRAP.nearPlayer;
      const a = Math.random() * Math.PI * 2;
      const d = Phaser.Math.Between(50, 130);
      const x = near ? p.x + Math.cos(a) * d : Phaser.Math.Between(b.left + 30, b.right - 30);
      const y = near
        ? p.y + 10 + Math.sin(a) * d * 0.7
        : Phaser.Math.Between(b.top + 20, b.bottom - 16);
      if (!b.contains(x, y) || !f.arena.isOpen(x, y) || onIslet(f, x, y)) continue;
      if (Phaser.Math.Distance.Between(x, y, f.objective().x, f.objective().y) < 50) continue;
      if (
        f.zones.some(
          (z) => z.kind !== "islet" && Phaser.Math.Distance.Between(x, y, z.x, z.y) < z.rx + r,
        )
      )
        continue;
      return new Phaser.Math.Vector2(x, y);
    }
    return null;
  };

  const sol = (): Companion | undefined => f.companions().find((c) => c.def.id === "sol" && !c.out);

  const well = (): void => {
    const lvl = (f.trapLevel - 0.25) / 0.75;
    const rx = lerp(TRAP.size, lvl);
    const at = placeFor(rx);
    if (!at) return;
    live++;
    const dog = sol();
    const warn = dog ? TRAP.warnSol : TRAP.warn;
    const scale = (rx * 2) / 40;
    const s = lit(
      scene.add
        .sprite(at.x, at.y, "goudron-puddle", PUDDLE_F.rise)
        .setScale(scale)
        .setDepth(1.9)
        .play("goudron-puddle-rise"),
    );
    f.fx.drops.explode(2, at.x, at.y);
    // Sol smells it first: a golden paw print and a ring, and he points at it
    let mark: Phaser.GameObjects.Image | null = null;
    if (dog) {
      mark = scene.add
        .image(at.x, at.y - rx * 0.4 - 6, "goudron-fx", MARSH_FX.paw)
        .setDepth(9_000)
        .setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({
        targets: mark,
        y: mark.y - 4,
        alpha: 0.5,
        yoyo: true,
        repeat: -1,
        duration: 400,
      });
      f.telegraph({ x: at.x, y: at.y, r: rx * 1.1 }, warn, 0xffd23f);
      dog.vars.sniffX = at.x;
      dog.vars.sniffY = at.y;
      dog.vars.sniffUntil = f.time.now + 900;
    }
    s.once(Phaser.GameObjects.Events.DESTROY, () => {
      live--;
      mark?.destroy();
    });
    f.time.delayedCall(warn, () => {
      if (!s.active) return;
      mark?.destroy();
      mark = null;
      s.play("goudron-puddle");
      f.fx.drops.explode(4, at.x, at.y);
      const life = lerp(TRAP.life, lvl);
      f.addZone({
        kind: "tar",
        x: at.x,
        y: at.y,
        rx: rx * 0.9,
        ry: rx * 0.38,
        slow: TRAP.slow,
        until: f.time.now + life,
        obj: s,
      });
      scene.tweens.add({ targets: s, alpha: 0, delay: life - 800, duration: 800 });
    });
  };

  return {
    update(time) {
      if (time < next) return;
      const lvl = (f.trapLevel - 0.25) / 0.75;
      next = time + lerp(TRAP.every, lvl) * Phaser.Math.FloatBetween(0.75, 1.25);
      if (live < Math.round(lerp(TRAP.max, lvl))) well();
    },
  };
}

export const GOUDRON: ArenaTerritoryDef = {
  kind: "arena",
  ambient: 0x666276,
  camera: { bloom: 0.45, vignette: 0.42 },
  anims: [
    ["goudron-reeds", "goudron-props", [MARSH_PROP.reeds, MARSH_PROP.reeds + 1], 2, -1],
    ["goudron-cattails", "goudron-props", [MARSH_PROP.cattails, MARSH_PROP.cattails + 1], 2, -1],
    ["goudron-pump", "goudron-pump", [0, 1, 2, 3, 2, 1], 3, -1],
    ["goudron-puddle-rise", "goudron-puddle", [0, 1, 2, 1, 2], 6, -1],
    ["goudron-puddle", "goudron-puddle", [3, 4], 2, -1],
    ["rain-cloud", "rain-cloud", [1, 2], 8, -1],
    // Pétrole monsters (src/faille/enemies/petrole.ts)
    ["cracheur-move", "cracheur", [0, 1, 2, 3], 8, -1],
    ["cracheur-spit", "cracheur", [4, 5, 5, 6, 7], 10, 0],
    ["tar-shot", "tar-shot", [0, 1], 10, -1],
    ["grosse-flaque-move", "grosse-flaque", [0, 1, 2, 3], 5, -1],
    ["grosse-flaque-hit", "grosse-flaque", [4, 5, 4], 12, 0],
    ["grosse-flaque-split", "grosse-flaque", [6, 7], 6, 0],
    ["flaquette-move", "flaquette", [0, 1, 2, 3], 10, -1],
    ["grand-gluant-move", "grand-gluant", [0, 1, 2, 3], 4, -1],
    ["grand-gluant-throw", "grand-gluant", [4, 4, 5, 6], 6, 0],
    ["grand-gluant-absorb", "grand-gluant", [7, 8], 4, -1],
    ["grand-gluant-tide", "grand-gluant", [9, 9, 10], 3, 0],
    ["grand-gluant-hurt", "grand-gluant", [11], 8, 0],
    ["gluant-bomb", "gluant-bomb", [0, 1], 10, -1],
    // Sol (src/faille/companions/sol.ts)
    ["sol-idle", "sol", [0, 1], 3, -1],
    ["sol-run", "sol", [2, 3, 4, 5], 12, -1],
    ["sol-bite", "sol", [6, 7, 8], 18, 0],
    ["sol-sniff", "sol", [9, 10], 6, -1],
    ["sol-eclat", "sol", [11, 12, 12], 8, 0],
  ],
  buildArena: buildGoudronArena,
  createTrap: createPuddleTrap,
  waves: (w) => {
    const spec = standardWave(w, {
      base: "visqueux",
      second: "cracheur",
      mini: "grosseFlaque",
      champion: "grandGluant",
      previous: [],
    });
    // the first territory: Visqueux stay the crowd, one Cracheur in three until wave 3
    if (w < 3) {
      let n = 0;
      spec.spawns = spec.spawns.map((k) => (k === "cracheur" && n++ % 3 ? "visqueux" : k));
    }
    return spec;
  },
};

// TEMP (Task 8): the Marais as a bare generated level, for ?territory=goudron&level.
// Its floor, walls and monsters with nothing on the floor and a cage that draws
// nothing; Task 8 turns GOUDRON itself into the level and deletes this.
export const GOUDRON_LEVEL: LevelTerritoryDef = {
  kind: "level",
  ambient: GOUDRON.ambient,
  camera: GOUDRON.camera,
  voidColor: 0x07040e,
  anims: [],
  floorSheet: "goudron-floor",
  floorFrames: MARSH_FLOOR,
  wallSheet: "goudron-walls",
  dress: () => ({}),
  pieces: [],
  family: {
    base: "visqueux",
    second: "cracheur",
    mini: "grosseFlaque",
    champion: "grandGluant",
    previous: [],
  },
  createTrap: createPuddleTrap,
  prison: { build: () => ({ free() {}, destroy() {} }) },
};
