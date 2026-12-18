import Phaser from "phaser";
import { lit } from "../../fx/render";
import { addFog, addTarPool } from "../../fx/shaders";
import { DECOR, FX, TILE_SIZE as T } from "../../sprites";
import type { Companion } from "../companion";
import type {
  DressContext,
  LevelRoom,
  LevelTerritoryDef,
  RoomDressing,
  SetPiece,
} from "../level/types";
import type { Faille, GroundZone, Trap } from "../types";

// Marais de Goudron (Pétrole). « La fumée du Troll cache le soleil. » A tar
// swamp under a smoky sky: black oily pools with a rainbow sheen, rotting
// boardwalks, drowned trees, a pumpjack still nodding for Mazoutor, and grassy
// islets, the only refuge from the Grand Gluant's Marée noire.
//
// Played as a generated level: every room is dressed by the rules below
// (pools, drowned trees, reeds, lanterns, pipes dripping from the north bank,
// mist), and the set pieces bring the marsh's landmarks: the pumpjack, the
// islets, a boardwalk over the bog, and the Graine's dais in the Cœur.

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
const PUDDLE_F = { rise: 0, active: 3 } as const;

/** Tiles overlaid on the peat for the set pieces' characters. */
const OVERLAY: Record<string, number> = {
  "=": MARSH_TILE.plankH,
  "|": MARSH_TILE.plankV,
  _: MARSH_TILE.plankBroken,
  o: MARSH_TILE.stones,
};

/** Walkable top of an islet around its centre, in pixels. */
const ISLET_R = { x: 36, y: 15 };

/** Whether a point stands on an islet (a zone of kind "islet"): the Grand Gluant's tide spares them. */
export function onIslet(f: Faille, x: number, y: number): boolean {
  return f.zones.some(
    (z) => z.kind === "islet" && ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 < 1,
  );
}

/**
 * How a room of the Marais is dressed, by its floor area (per 100 floor tiles;
 * a middle room has about 250). The pools are the marsh itself ("bog"), not
 * tar: they slow Constantine, the Lanterne doesn't melt them, the Gluant
 * doesn't drink them.
 */
const MARSH_DRESS = {
  /** Black water pools per 100 tiles, and their size range in px. */
  pools: { per100: 1.5, w: [56, 100], h: [34, 54] },
  /** Speed multiplier in a pool. */
  bogSlow: 0.6,
  /** Reeds, cattails and lilies on each pool's rim. */
  rim: [1, 3],
  /** Drowned trees per 100 tiles. */
  trees: { per100: 1 },
  /** Loose props per 100 tiles (on top of the rims), drawn from PROP_WEIGHTS. */
  props: { per100: 4.5 },
  /** Lanterns on posts: the room's real lights. One, two in a room above `twoFrom` tiles; `nearCentre` px from the centre when it is kept clear. */
  lanterns: { twoFrom: 220, radius: 240, intensity: 1.4, nearCentre: 96 },
  /** One rusty pipe on the north bank per this many tiles of wall. */
  pipeEvery: 8,
  /** Will-o'-wisps: over this share of the pools, at most `max` a room. */
  wisps: { share: 0.5, max: 2 },
  /** Kept free around the centre of rooms that use it (start, gift, cage), px. */
  centreClear: 60,
  /** Kept free from the room's edges, px. */
  edge: 22,
  /** Shafts of pale sunlight: alpha range. */
  ray: [0.04, 0.07],
} as const;

/** Loose props: frame, weight, solid. */
const PROP_WEIGHTS: [frame: number, weight: number, solid: boolean][] = [
  [MARSH_PROP.reeds, 6, false],
  [MARSH_PROP.cattails, 5, false],
  [MARSH_PROP.stump, 2, true],
  [MARSH_PROP.boulder, 2, true],
  [MARSH_PROP.drum, 2, true],
  [MARSH_PROP.valve, 0.8, true],
  [MARSH_PROP.pipe, 1.2, true],
  [MARSH_PROP.skull, 1, false],
  [MARSH_PROP.mushrooms, 2, false],
  [MARSH_PROP.jerrycan, 1, false],
  [MARSH_PROP.sign, 0.6, false],
  [MARSH_PROP.roots, 1.6, false],
];

/** What grows on a pool's rim. */
const RIM_PROPS = [MARSH_PROP.reeds, MARSH_PROP.cattails, MARSH_PROP.lilies];

/** Flat props drawn on the ground rather than sorted by their feet. */
const FLAT_PROPS = new Set<number>([MARSH_PROP.skull, MARSH_PROP.lilies, MARSH_PROP.roots]);

/** Rooms whose centre stays clear: Constantine starts there, the gift lands there, the cage stands there. */
const CLEAR_CENTRE = new Set<LevelRoom["role"]>(["entree", "tresor", "prison"]);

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

/** Depth of the overlays: mist under the fluff, the smoke and sun rays above, the fog on top. */
const DEPTH = { fluff: 8_400, wisp: 8_500, mist: 8_600, ray: 8_700, fog: 8_800, smoke: 8_850 };

// -----------------------------------------------------------------------------
// The marsh's things, shared by the room dressing and the set pieces
// -----------------------------------------------------------------------------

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

/** Everything a room's dressing makes, gathered so it can be lit, updated and put to sleep. */
class Marsh {
  readonly zones: GroundZone[] = [];
  readonly lights: Phaser.GameObjects.Light[] = [];
  readonly lamps: Lamp[] = [];
  readonly wisps: Wisp[] = [];
  /**
   * What only draws while the room is awake: emitters, glows, the pools' shaders (a draw
   * call each), animated props. Asleep they hide, and emitters and animations pause.
   */
  readonly sleepers: (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible)[] = [];
  /** Looping tweens on the sleepers, paused with them. */
  readonly loops: Phaser.Tweens.Tween[] = [];
  /** Pools where oily bubbles pop. */
  readonly bubbleZones: Phaser.Geom.Ellipse[] = [];
  private bubbles: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private nextBubble = 0;

  constructor(
    readonly scene: Phaser.Scene,
    readonly ctx: DressContext,
  ) {}

  /**
   * A black water pool (shader, or a flat decal in Canvas): a bog zone. Only its look
   * sleeps: the zone keeps slowing whoever wades in.
   */
  pool(x: number, y: number, w: number, h: number): void {
    const { scene, ctx } = this;
    this.sleepers.push(
      ctx.webgl
        ? addTarPool(scene, x, y, w, h, ctx.rnd.frac() * 40).setDepth(1.5)
        : scene.add
            .image(x, y, "decor", DECOR.tarPuddle)
            .setScale(w / 26, h / 12)
            .setDepth(1.5),
    );
    this.zones.push({ kind: "bog", x, y, rx: w * 0.38, ry: h * 0.38, slow: MARSH_DRESS.bogSlow });
    this.bubbleZones.push(new Phaser.Geom.Ellipse(x, y, w * 0.6, h * 0.5));
  }

  islet(x: number, y: number, v: number): void {
    this.zones.push({ kind: "islet", x, y, rx: ISLET_R.x, ry: ISLET_R.y });
    lit(
      this.scene.add
        .image(x, y + 2, "goudron-island", v)
        .setDepth(1.8)
        .setFlipX(this.ctx.rnd.frac() < 0.5),
    );
  }

  tree(x: number, y: number): void {
    const { scene, ctx } = this;
    lit(
      scene.add
        .image(x, y, "goudron-trees", ctx.rnd.between(0, 2))
        .setOrigin(0.5, 0.95)
        .setDepth(y)
        .setFlipX(ctx.rnd.frac() < 0.5),
    );
    ctx.addSolid(x, y - 4, 18, 10);
  }

  prop(frame: number, x: number, y: number, solid: boolean): void {
    const { scene, ctx } = this;
    const flat = FLAT_PROPS.has(frame);
    const p = lit(
      scene.add
        .sprite(x, y, "goudron-props", frame)
        .setOrigin(0.5, 0.9)
        .setDepth(flat ? 2 : y)
        .setFlipX(ctx.rnd.frac() < 0.4),
    );
    if (frame === MARSH_PROP.reeds || frame === MARSH_PROP.cattails)
      this.sleepers.push(
        p.play({
          key: frame === MARSH_PROP.reeds ? "goudron-reeds" : "goudron-cattails",
          startFrame: ctx.rnd.between(0, 1),
          frameRate: 1.4 + ctx.rnd.frac(),
        }),
      );
    if (!flat)
      scene.add
        .image(x, y - 1, "blob-shadow")
        .setScale(solid ? 0.75 : 0.5, 0.5)
        .setDepth(3);
    if (solid) ctx.addSolid(x, y - 4, 18, 9);
    if (frame === MARSH_PROP.mushrooms && ctx.webgl) {
      const g = scene.add.pointlight(x, y - 10, 0x9fe86a, 14, 0.14, 0.14).setDepth(y + 1);
      this.loop({
        targets: g,
        intensity: 0.05,
        duration: 1600 + ctx.rnd.between(0, 900),
        yoyo: true,
        ease: "Sine.easeInOut",
      });
      this.sleepers.push(g);
    }
  }

  /** A lantern on its post: the warm real light of the room, and moths around it. */
  lantern(x: number, y: number): void {
    const { scene, ctx } = this;
    lit(scene.add.image(x, y, "goudron-props", MARSH_PROP.lantern).setOrigin(0.5, 0.9).setDepth(y));
    scene.add
      .image(x, y - 1, "blob-shadow")
      .setScale(0.4, 0.4)
      .setDepth(3);
    ctx.addSolid(x, y - 3, 8, 6);
    // the lamp hangs at the end of the arm, right of the post
    const lx = x + 4;
    const ly = y - 14;
    const lamp: Lamp = { light: null, glow: null, seed: ctx.rnd.frac() * 100 };
    if (ctx.webgl) {
      const { radius, intensity } = MARSH_DRESS.lanterns;
      lamp.light = scene.lights.addLight(lx, ly + 16, radius, 0xffb050, intensity, 50);
      lamp.glow = scene.add.pointlight(lx, ly, 0xffa040, 16, 0.35, 0.12).setDepth(y + 1);
      this.lights.push(lamp.light);
      this.sleepers.push(lamp.glow);
    }
    this.lamps.push(lamp);
    this.sleepers.push(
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
        .setDepth(y + 2),
    );
  }

  /** A will-o'-wisp drifting over (x, y). */
  wisp(x: number, y: number): void {
    const { scene, ctx } = this;
    const dot = scene.add
      .image(x, y - 14, "goudron-fx", MARSH_FX.wisp)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.wisp);
    const glow = ctx.webgl
      ? scene.add.pointlight(dot.x, dot.y, 0x8ff0b0, 20, 0.2, 0.1).setDepth(DEPTH.wisp - 1)
      : null;
    if (glow) this.sleepers.push(glow);
    this.wisps.push({ glow, dot, cx: dot.x, cy: dot.y, seed: ctx.rnd.frac() * 100 });
  }

  /** Posts of a boardwalk sunk in the bog, under its planks. */
  posts(at: { x: number; y: number }, stamp: string[]): void {
    stamp.forEach((line, r) =>
      [...line].forEach((ch, c) => {
        if (ch === "." || ch === "o" || this.ctx.rnd.frac() < 0.5) return;
        this.scene.add
          .image(at.x + c * T + 4, at.y + r * T + T - 2, "blob-shadow")
          .setScale(0.25, 0.2)
          .setDepth(1.6);
      }),
    );
  }

  /** A tween repeating forever on a sleeper, so it pauses with the room. */
  loop(config: Phaser.Types.Tweens.TweenBuilderConfig): void {
    this.loops.push(this.scene.tweens.add({ ...config, repeat: -1 }));
  }

  update(time: number): void {
    if (this.bubbleZones.length && time > this.nextBubble) {
      // oily bubbles popping on the pools
      this.nextBubble = time + 160;
      this.bubbles ??= this.scene.add
        .particles(0, 0, "goudron-fx", {
          frame: MARSH_FX.bubble,
          emitting: false,
          lifespan: 900,
          scale: { start: 0.5, end: 1.3 },
          alpha: { start: 1, end: 0 },
        })
        .setDepth(1.75);
      const p = this.ctx.rnd.pick(this.bubbleZones).getRandomPoint();
      this.bubbles.explode(1, p.x, p.y);
    }
    for (const l of this.lamps) {
      const n = Math.sin(time * 0.009 + l.seed) * 0.6 + Math.sin(time * 0.031 + l.seed * 3) * 0.4;
      l.light?.setIntensity(MARSH_DRESS.lanterns.intensity + n * 0.12);
      if (l.glow) l.glow.intensity = 0.32 + n * 0.06;
    }
    for (const w of this.wisps) {
      const t = time * 0.0004 + w.seed;
      const x = w.cx + Math.sin(t * 1.3) * 34 + Math.sin(t * 3.1) * 8;
      const y = w.cy + Math.sin(t * 1.7) * 12 + Math.sin(t * 5) * 3;
      const pulse = 0.6 + 0.4 * Math.sin(time * 0.004 + w.seed);
      w.dot.setPosition(x, y).setAlpha(pulse);
      w.glow?.setPosition(x, y);
      if (w.glow) w.glow.intensity = 0.12 + pulse * 0.1;
    }
  }

  wake(on: boolean): void {
    for (const s of this.sleepers) {
      s.setVisible(on);
      const paused =
        s instanceof Phaser.GameObjects.Particles.ParticleEmitter
          ? s
          : s instanceof Phaser.GameObjects.Sprite
            ? s.anims
            : null;
      if (on) paused?.resume();
      else paused?.pause();
    }
    for (const t of this.loops) {
      if (on) t.resume();
      else t.pause();
    }
    for (const w of this.wisps) w.dot.setVisible(on);
  }

  done(): RoomDressing {
    return {
      zones: this.zones,
      lights: this.lights,
      update: (time) => this.update(time),
      wake: (on) => this.wake(on),
    };
  }
}

// -----------------------------------------------------------------------------
// A room's dressing: scattered on its free floor
// -----------------------------------------------------------------------------

/** Room for something of radius `r` (px) at (x, y): open floor all round, clear of what is placed. */
interface Taken {
  x: number;
  y: number;
  r: number;
}

function findSpot(
  ctx: DressContext,
  room: LevelRoom,
  taken: Taken[],
  rx: number,
  ry: number,
  tries = 30,
): { x: number; y: number } | null {
  const a = room.area;
  const m = MARSH_DRESS.edge;
  const clearCentre = CLEAR_CENTRE.has(room.role);
  for (let i = 0; i < tries; i++) {
    const x = ctx.rnd.between(a.left + m + rx, a.right - m - rx);
    const y = ctx.rnd.between(a.top + m + ry, a.bottom - m - ry);
    const around: [number, number][] = [
      [x, y],
      [x - rx, y],
      [x + rx, y],
      [x, y - ry],
      [x, y + ry],
    ];
    if (!around.every(([px, py]) => ctx.isOpen(px, py))) continue;
    const r = Math.max(rx, ry);
    if (taken.some((t) => Phaser.Math.Distance.Between(t.x, t.y, x, y) < t.r + r)) continue;
    if (
      clearCentre &&
      Phaser.Math.Distance.Between(x, y, room.center.x, room.center.y) < MARSH_DRESS.centreClear + r
    )
      continue;
    taken.push({ x, y, r });
    return { x, y };
  }
  return null;
}

/** A row of `table`, by the weights in its second column. */
function weighted<R extends [unknown, number, ...unknown[]]>(
  rnd: Phaser.Math.RandomDataGenerator,
  table: R[],
): R {
  const total = table.reduce((s, [, w]) => s + w, 0);
  let k = rnd.frac() * total;
  for (const row of table) {
    k -= row[1];
    if (k <= 0) return row;
  }
  return table[table.length - 1]!;
}

function dressRoom(scene: Phaser.Scene, room: LevelRoom, ctx: DressContext): RoomDressing {
  const D = MARSH_DRESS;
  const marsh = new Marsh(scene, ctx);
  const { rnd } = ctx;
  const a = room.area;
  const tiles = room.floor.w * room.floor.h;
  const count = (per100: number) =>
    Math.max(0, Math.round((tiles / 100) * per100 + rnd.frac() - 0.5));
  const taken: Taken[] = [];

  // lanterns first, spread over the room's width, so every part of it is lit
  const centred = CLEAR_CENTRE.has(room.role);
  const lamps = tiles >= D.lanterns.twoFrom ? 2 : 1;
  for (let i = 0; i < lamps; i++) {
    const slice = new Phaser.Geom.Rectangle(
      a.x + (a.width / lamps) * i,
      a.y,
      a.width / lamps,
      a.height,
    );
    for (let t = 0; t < 40; t++) {
      // where the room's centre matters (the start, the gift, the cage), the first lantern lights it
      const ring = centred && i === 0;
      const turn = rnd.angle() * Phaser.Math.DEG_TO_RAD;
      const x = ring
        ? Math.round(room.center.x + Math.cos(turn) * D.lanterns.nearCentre)
        : rnd.between(slice.left + 40, slice.right - 40);
      const y = ring
        ? Math.round(room.center.y + Math.sin(turn) * D.lanterns.nearCentre * 0.6)
        : rnd.between(a.top + 40, a.bottom - 30);
      if (!ctx.isOpen(x, y) || !ctx.isOpen(x, y - 20)) continue;
      if (taken.some((k) => Phaser.Math.Distance.Between(k.x, k.y, x, y) < k.r + 16)) continue;
      if (
        centred &&
        Phaser.Math.Distance.Between(x, y, room.center.x, room.center.y) < D.centreClear
      )
        continue;
      taken.push({ x, y, r: 16 });
      marsh.lantern(x, y);
      break;
    }
  }

  // pools, with reeds and lilies on their rims
  const pools: { x: number; y: number }[] = [];
  for (let i = count(D.pools.per100); i > 0; i--) {
    const w = rnd.between(D.pools.w[0], D.pools.w[1]);
    const h = rnd.between(D.pools.h[0], D.pools.h[1]);
    const at = findSpot(ctx, room, taken, w / 2, h / 2);
    if (!at) continue;
    marsh.pool(at.x, at.y, w, h);
    pools.push(at);
    for (let k = rnd.between(D.rim[0], D.rim[1]); k > 0; k--) {
      const t = rnd.angle() * Phaser.Math.DEG_TO_RAD;
      const x = at.x + Math.cos(t) * w * 0.48;
      const y = at.y + Math.sin(t) * h * 0.48 + 4;
      if (ctx.isOpen(x, y)) marsh.prop(rnd.pick(RIM_PROPS), x, y, false);
    }
  }
  for (const p of pools.slice(0, Math.min(D.wisps.max, Math.round(pools.length * D.wisps.share))))
    marsh.wisp(p.x, p.y);

  for (let i = count(D.trees.per100); i > 0; i--) {
    const at = findSpot(ctx, room, taken, 18, 14);
    if (at) marsh.tree(at.x, at.y);
  }
  for (let i = count(D.props.per100); i > 0; i--) {
    const [frame, , solid] = weighted(rnd, PROP_WEIGHTS);
    const at = findSpot(ctx, room, taken, solid ? 14 : 9, solid ? 10 : 6);
    if (at) marsh.prop(frame, at.x, at.y + 6, solid);
  }

  northPipes(marsh, room);
  roomAir(marsh, room);
  return marsh.done();
}

/** Rusty pipes on the room's north bank, dripping tar into the peat. */
function northPipes(marsh: Marsh, room: LevelRoom): void {
  const { scene, ctx } = marsh;
  const { rnd } = ctx;
  const b = room.bounds;
  const floorTop = room.floor.r * T;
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
  const doors = room.doors.filter((d) => d.side === "n").map((d) => d.c);
  const n = Math.max(1, Math.round(room.floor.w / MARSH_DRESS.pipeEvery));
  for (let i = 0; i < n; i++) {
    const c = room.floor.c + ((i + 0.5) * room.floor.w) / n + rnd.realInRange(-1, 1);
    // never on a doorway, nor right beside one
    if (doors.some((d) => Math.abs(d + 0.5 - c) < 2)) continue;
    const x = Math.round(c * T);
    if (!ctx.isOpen(x, floorTop + 8)) continue;
    lit(scene.add.image(x, (b.r + 2.3) * T, "decor", DECOR.pipe).setDepth(floorTop + 3));
    marsh.sleepers.push(
      scene.add
        .particles(x, floorTop - 4, "fx", {
          frame: FX.drop,
          frequency: 800 + rnd.between(0, 700),
          lifespan: 160,
          gravityY: 600,
          deathCallback: (p: Phaser.GameObjects.Particles.Particle) =>
            ripples.explode(1, x, p.y + 4),
        })
        .setDepth(floorTop + 6),
    );
    lit(
      scene.add
        .image(x, floorTop + 6, "tar-trail")
        .setScale(0.7)
        .setDepth(1),
    );
  }
}

const zone = (source: Phaser.Geom.Rectangle) =>
  ({
    type: "random",
    source,
  }) as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig;

/** Low mist and reed fluff over the room's floor, the Troll's smoke and a shaft of sunlight above it. */
function roomAir(marsh: Marsh, room: LevelRoom): void {
  const { scene, ctx } = marsh;
  const floor = room.area;
  const b = room.bounds;
  const bounds = new Phaser.Geom.Rectangle(b.c * T, b.r * T, b.w * T, b.h * T);
  const scale = (floor.width * floor.height) / (26 * 16 * T * T);
  marsh.sleepers.push(
    scene.add
      .particles(0, 0, "fx", {
        frame: FX.smoke,
        emitZone: zone(floor),
        frequency: 220 / scale,
        lifespan: { min: 5000, max: 8000 },
        speedX: { min: 3, max: 10 },
        speedY: { min: -2, max: 2 },
        scale: { start: 1.5, end: 3 },
        alpha: { values: [0, 0.16, 0.12, 0] },
        tint: [0x8a9a8c, 0x6c6a80],
        advance: 6000,
      })
      .setDepth(DEPTH.mist),
    scene.add
      .particles(0, 0, "fx", {
        frame: FX.smoke,
        emitZone: zone(bounds),
        frequency: 380 / scale,
        lifespan: 9000,
        speedX: { min: 8, max: 16 },
        speedY: { min: -3, max: 1 },
        scale: { start: 3, end: 5 },
        alpha: { values: [0, 0.1, 0.08, 0] },
        tint: 0x3a3040,
        advance: 9000,
      })
      .setDepth(DEPTH.smoke),
    scene.add
      .particles(0, 0, "goudron-fx", {
        frame: MARSH_FX.fluff,
        emitZone: zone(floor),
        frequency: 500 / scale,
        lifespan: 6000,
        speedX: { min: 6, max: 14 },
        speedY: { min: -6, max: 2 },
        rotate: { min: 0, max: 360 },
        alpha: { values: [0, 0.9, 0.7, 0] },
        advance: 5000,
      })
      .setDepth(DEPTH.fluff),
  );
  // a shaft of pale sunlight piercing the smoke
  const alpha = ctx.rnd.realInRange(MARSH_DRESS.ray[0], MARSH_DRESS.ray[1]);
  const ray = scene.add
    .image(ctx.rnd.between(floor.left + 60, floor.right - 60), floor.centerY - 40, "gradient")
    .setScale(14, 12)
    .setAngle(24)
    .setTint(0xfff0c0)
    .setAlpha(alpha)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.ray);
  marsh.sleepers.push(ray);
  marsh.loop({
    targets: ray,
    alpha: alpha * 0.3,
    duration: 4000 + ctx.rnd.between(0, 2000),
    yoyo: true,
    ease: "Sine.easeInOut",
  });
}

// -----------------------------------------------------------------------------
// Set pieces
// -----------------------------------------------------------------------------

/** Mazoutor's sunken pumpjack, still nodding, its red warning lamp blinking. */
const PUMP_STAMP = ["....", "....", "...."];

/** Two grassy islets joined by stepping stones: [x, y in tiles inside the stamp, decal variant]. */
const ISLETS_STAMP = [".......", "...o...", "...o...", "......."];
const ISLETS: [c: number, r: number, v: number][] = [
  [1.5, 1.3, 0],
  [5.5, 2.7, 1],
];

/** A rotting boardwalk over the bog, a pool on each side of its long leg: [x, y in tiles, w, h in px]. */
const BOARDWALK_STAMP = [".=__=..", "....|..", "....|..", "....|..", "....|.."];
const BOARDWALK_POOLS: [c: number, r: number, w: number, h: number][] = [
  [2.5, 3.1, 78, 44],
  [6.1, 3.2, 46, 40],
];

/** The Graine-Lumière's dais, in the middle of the Cœur. */
const DAIS_STAMP = ["....", "....", "...."];

const pieceDressing = (
  scene: Phaser.Scene,
  ctx: DressContext,
  make: (m: Marsh) => void,
): RoomDressing => {
  const marsh = new Marsh(scene, ctx);
  make(marsh);
  return marsh.done();
};

const MARSH_PIECES: SetPiece[] = [
  // the dais goes first: the other pieces of the Cœur are placed around it
  {
    id: "dais",
    stamp: DAIS_STAMP,
    roles: ["coeur"],
    required: ["coeur"],
    anchor: "center",
    build: (scene, at) => {
      lit(
        scene.add
          .image(at.x + 2 * T, at.y + 1.5 * T + 2, "dais")
          .setOrigin(0.5, 0.62)
          .setDepth(2),
      );
      return {};
    },
  },
  {
    id: "islets",
    stamp: ISLETS_STAMP,
    roles: ["coeur", "combat"],
    required: ["coeur"],
    max: 2,
    build: (scene, at, ctx) =>
      pieceDressing(scene, ctx, (m) => {
        for (const [c, r, v] of ISLETS) m.islet(at.x + c * T, at.y + r * T, v);
      }),
  },
  {
    id: "pump",
    stamp: PUMP_STAMP,
    roles: ["combat", "prison", "tresor", "elite", "coeur"],
    max: 2,
    build: (scene, at, ctx) =>
      pieceDressing(scene, ctx, (m) => {
        const x = at.x + 2 * T;
        const y = at.y + 2.6 * T;
        const pump = lit(
          scene.add
            .sprite(x, y, "goudron-pump")
            .setOrigin(0.5, 0.92)
            .setDepth(y)
            .play("goudron-pump"),
        );
        m.sleepers.push(pump);
        ctx.addSolid(x - 4, y - 6, 64, 14);
        // a drum left by the well
        m.prop(MARSH_PROP.drum, at.x + 3.6 * T, at.y + 2.9 * T, true);
        if (!ctx.webgl) return;
        const red = scene.add
          .pointlight(pump.x + 31, pump.y - 28, 0xff3e68, 14, 0.4, 0.1)
          .setDepth(pump.depth + 1);
        m.loop({ targets: red, intensity: 0.05, duration: 500, yoyo: true });
        m.sleepers.push(red);
      }),
  },
  {
    id: "boardwalk",
    stamp: BOARDWALK_STAMP,
    roles: "any",
    max: 2,
    build: (scene, at, ctx) =>
      pieceDressing(scene, ctx, (m) => {
        for (const [c, r, w, h] of BOARDWALK_POOLS) m.pool(at.x + c * T, at.y + r * T, w, h);
        m.posts(at, BOARDWALK_STAMP);
        m.prop(MARSH_PROP.cattails, at.x + 1.2 * T, at.y + 4.6 * T, false);
        m.prop(MARSH_PROP.lilies, at.x + 3.2 * T, at.y + 3.6 * T, false);
      }),
  },
];

// -----------------------------------------------------------------------------
// The Prison: Sol held in a cage of tar bars
// -----------------------------------------------------------------------------

const CAGE = {
  /** Bars on an ellipse around the captive's feet, px. */
  bars: 9,
  rx: 22,
  ry: 9,
  height: 34,
  /** The captive's feet below its centre, px. */
  feet: 12,
  /** The bars sink into the peat over this long as the cage melts. */
  meltMs: 900,
};

function tarCage(scene: Phaser.Scene, x: number, y: number) {
  const feet = y + CAGE.feet;
  const pool = scene.add.image(x, feet, "decor", DECOR.tarPuddle).setScale(2.4, 1.6).setDepth(1.6);
  lit(pool);
  // the back bars behind the captive, the front ones before it
  const ring = (front: boolean) => {
    const g = lit(scene.add.graphics({ x, y: feet }).setDepth(front ? feet + 4 : feet - 30));
    for (let i = 0; i < CAGE.bars; i++) {
      const a = (i / CAGE.bars) * Math.PI * 2;
      const bx = Math.cos(a) * CAGE.rx;
      const by = Math.sin(a) * CAGE.ry;
      if (by > 0 !== front) continue;
      const h = CAGE.height + Math.sin(i * 2.3) * 3;
      g.fillStyle(0x140c1c).fillRoundedRect(bx - 2, by - h, 4, h, 2);
      g.fillStyle(0x5a3a80, 0.8).fillRect(bx - 1, by - h + 2, 1, h - 4);
      g.fillStyle(0x8ff0b0, 0.35).fillRect(bx, by - h + 3, 1, 4);
      // a drop of tar hanging from the bar's tip
      g.fillStyle(0x140c1c).fillCircle(bx, by - h, 3);
    }
    // the tar arch joining the bars over the captive's head
    g.lineStyle(4, 0x140c1c).strokeEllipse(0, -CAGE.height, CAGE.rx * 2, CAGE.ry * 2);
    return g;
  };
  const parts = [ring(false), ring(true)];
  return {
    free() {
      const drops = scene.add
        .particles(x, feet - 10, "goudron-fx", {
          frame: MARSH_FX.tarDrop,
          emitting: false,
          lifespan: 600,
          speed: { min: 30, max: 90 },
          angle: { min: 200, max: 340 },
          gravityY: 300,
        })
        .setDepth(feet + 5);
      drops.explode(16);
      scene.time.delayedCall(700, () => drops.destroy());
      scene.tweens.add({
        targets: parts,
        scaleY: 0,
        alpha: 0,
        duration: CAGE.meltMs,
        ease: "Quad.easeIn",
      });
      scene.tweens.add({ targets: pool, alpha: 0, delay: CAGE.meltMs, duration: 1200 });
    },
    destroy() {
      for (const p of parts) p.destroy();
      pool.destroy();
    },
  };
}

/** The fog over the whole map, rooms and corridors, so it never seams at a room's edge. */
function marshSky(scene: Phaser.Scene, width: number, height: number, webgl: boolean): void {
  if (webgl) addFog(scene, 0, 0, width, height, 0.3).setDepth(DEPTH.fog);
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
    const o = f.objective();
    for (let i = 0; i < 20; i++) {
      const near = Math.random() < TRAP.nearPlayer;
      const a = Math.random() * Math.PI * 2;
      const d = Phaser.Math.Between(50, 130);
      const x = near ? p.x + Math.cos(a) * d : Phaser.Math.Between(b.left + 30, b.right - 30);
      const y = near
        ? p.y + 10 + Math.sin(a) * d * 0.7
        : Phaser.Math.Between(b.top + 20, b.bottom - 16);
      if (!b.contains(x, y) || !f.arena.isOpen(x, y) || onIslet(f, x, y)) continue;
      if (Phaser.Math.Distance.Between(x, y, o.x, o.y) < 50) continue;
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

export const GOUDRON: LevelTerritoryDef = {
  kind: "level",
  ambient: 0x706c86,
  camera: { bloom: 0.45, vignette: 0.42 },
  voidColor: 0x07040e,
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
  floorSheet: "goudron-floor",
  floorFrames: MARSH_FLOOR,
  wallSheet: "goudron-walls",
  overlay: OVERLAY,
  sky: marshSky,
  dress: dressRoom,
  pieces: MARSH_PIECES,
  family: {
    base: "visqueux",
    second: "cracheur",
    mini: "grosseFlaque",
    champion: "grandGluant",
    previous: [],
  },
  createTrap: createPuddleTrap,
  prison: { build: tarCage },
};
