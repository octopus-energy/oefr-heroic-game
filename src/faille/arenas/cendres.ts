import Phaser from "phaser";
import { isWebGL, lit } from "../../fx/render";
import { DECOR, FX, TILE_SIZE as T } from "../../sprites";
import { FAILLE_EVENTS, type Arena, type Faille, type GroundZone, type Trap } from "../types";
import type { LevelTerritoryDef } from "../level/types";
import { dais, edgeProp, edgeSites } from "./dressing";
import { warnFire } from "./fire";
import { tarCage } from "./goudron";
import { buildRoom } from "./room";

// Mines de Cendres (Charbon). A coal mine under the Faille: rough rock faces
// with coal seams glowing with embers, timber shoring, mine rails crossing the
// room for the Wagonnet Fou, chimneys that spit fire (the trap), and in a
// corner, the secret of the Troll: he is cold and afraid of the dark.
//
//   # wall mass   f face, 2 tiles   s face, 1 tile (pillars)   . floor
//   = | + mine rails (horizontal, vertical, crossing)   c chimney (the trap)
const MAP = [
  "############################",
  "#ffffffffffffffffffffffffff#",
  "#ffffffffffffffffffffffffff#",
  "#...|..................|...#",
  "#...|..c............c..|...#",
  "#===+==================+===#",
  "#...|..................|...#",
  "#...|...##........##...|...#",
  "#...|...ss........ss...|...#",
  "#...|.c..............c.|...#",
  "#...|..................|...#",
  "#...|...##........##...|...#",
  "#...|...ss........ss...|...#",
  "#...|..................|...#",
  "#===+==================+===#",
  "#...|..c............c..|...#",
  "#...|..................|...#",
  "############################",
];

/** Where the Graine-Lumière stands, between the four pillars. */
const SEED_POS = { x: 14 * T, y: 9.9 * T };

// Frame indexes of the territory's sheets (frame order of scripts/sprites/cendres.mjs)
const FLOOR = { a: 0, b: 1, c: 2, slab: 3, coal: 4, ember: 5, ash: 6, planks: 7, vent: 8 } as const;
const RAIL = { h: 0, v: 1, cross: 2 } as const;
const PROP = {
  cart: 0,
  cartCoal: 1,
  coalBig: 2,
  coalSmall: 3,
  pickaxes: 4,
  toolCrate: 5,
  bucket: 6,
  rocks: 7,
  shovel: 8,
  timber: 9,
  blanket: 10,
  nightLights: 11,
  chalk: 12,
  crack: 13,
  ash: 14,
  brokenLamp: 15,
} as const;
const TALL = {
  chimney: 0,
  chimneyWarn: 1,
  chimneyBlast: 2,
  shoring: 3,
  lantern: 4,
  tunnel: 5,
} as const;

/** The trap's tuning: chimneys spit fire in rhythm, faster and more of them with `trapLevel`. */
const CHIMNEY = {
  /** Time between two blasts of one chimney, at trap level 0.25 and 1. */
  period: [9000, 4300],
  /** They glow red this long before they blast (the scenario's readable warning). */
  warn: 1000,
  /** How long the floor around one burns, at trap level 0.25 and 1. */
  burn: [1100, 1700],
  /** Radii of a blast on the floor near Constantine. */
  rx: 42,
  ry: 28,
  /** First blast after the start, so the player sees the room before. */
  firstDelay: 3500,
} as const;

/** Darkness of the Coup de grisou (ambient colour), and the softened one in the accessibility mode. */
const GRISOU_AMBIENT = { normal: 0x261c22, reduced: 0x44343a } as const;

/** Events the Charbon monsters send to the mine, on `Faille.bus`. */
export const MINE_EVENTS = {
  /** (): every chimney glows, then spits at once (the Mineur's Rallumage). */
  REKINDLE: "mine-rekindle",
  /** (warnMs, ms): the lamps flicker for warnMs, then the mine goes dark for ms. */
  GRISOU: "mine-grisou",
  /** (): the lights come back now. */
  LIGHTS: "mine-lights",
  /** (rail: MineRail, ms): a rail lights up before the Wagonnet Fou rushes along it. */
  RAIL: "mine-rail",
} as const;

/** A straight run of rails, end to end, at the actors' feet. */
export interface MineRail {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  horizontal: boolean;
}

/** The rails of the room, from MAP (the Wagonnet Fou rides them). */
const MINE_RAILS: MineRail[] = (() => {
  const rails: MineRail[] = [];
  const rows = MAP.length;
  const cols = MAP[0]!.length;
  const railAt = (c: number, r: number, h: boolean) => {
    const ch = MAP[r]?.[c];
    return ch === "+" || ch === (h ? "=" : "|");
  };
  for (let r = 0; r < rows; r++) {
    const cs = [...Array(cols).keys()].filter((c) => railAt(c, r, true));
    if (cs.length > 4)
      rails.push({
        ax: cs[0]! * T + 20,
        ay: r * T + 22,
        bx: (cs.at(-1)! + 1) * T - 20,
        by: r * T + 22,
        horizontal: true,
      });
  }
  for (let c = 0; c < cols; c++) {
    const rs = [...Array(rows).keys()].filter((r) => railAt(c, r, false));
    if (rs.length > 4)
      rails.push({
        ax: c * T + 16,
        ay: rs[0]! * T + 6,
        bx: c * T + 16,
        by: (rs.at(-1)! + 1) * T - 4,
        horizontal: false,
      });
  }
  return rails;
})();

/** Lights that stay on in the Coup de grisou (the Mineur's headlamp). */
export const GRISOU_KEEP = new Set<Phaser.GameObjects.Light>();

interface Lamp {
  light: Phaser.GameObjects.Light | null;
  glow: Phaser.GameObjects.PointLight | null;
  base: number;
  seed: number;
}

interface Chimney {
  x: number;
  /** Feet of the furnace. */
  y: number;
  img: Phaser.GameObjects.Image;
  light: Phaser.GameObjects.Light | null;
  glow: Phaser.GameObjects.PointLight | null;
  smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  state: "cold" | "warn" | "burn";
  /** When the current state ends (or, cold, when the next warning starts). */
  until: number;
  zone: GroundZone | null;
  /** Length of the next blast (the Rallumage burns longer). */
  burnMs: number;
}

/** What the trap needs from the room it was built with. */
interface Mine {
  chimneys: Chimney[];
  lamps: Lamp[];
  /** Glows, flames and hazes hidden in the darkness of the Coup de grisou. */
  glowing: Phaser.GameObjects.GameObject[];
  railGlow: Phaser.GameObjects.Graphics;
}

let mine: Mine | null = null;

const tracks = new WeakMap<Phaser.Geom.Rectangle, MineRail[]>();

export function mineRails(area: Phaser.Geom.Rectangle): MineRail[] {
  return tracks.get(area) ?? MINE_RAILS;
}

export function crossingRails(area: Phaser.Geom.Rectangle): [MineRail, MineRail] {
  const x = area.left + Math.floor(area.width / (2 * T)) * T + 16;
  const y = area.top + (Math.ceil(area.height / (2 * T)) - 1) * T + 22;
  return [
    { ax: area.left + 20, ay: y, bx: area.right - 20, by: y, horizontal: true },
    { ax: x, ay: area.top + 6, bx: x, by: area.bottom - 4, horizontal: false },
  ];
}

// ---------------------------------------------------------------------------
// Heat haze: warm smoke rising over the floor, thicker and redder near the ground
// ---------------------------------------------------------------------------

const HAZE_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float uTime;
uniform vec2 uSize;
varying vec2 outTexCoord;
float hash (vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise (vec2 p)
{
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm (vec2 p)
{
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
}
void main ()
{
    vec2 px = floor(outTexCoord * uSize / 2.0) * 2.0;
    vec2 p = px / 120.0;
    // rising: the noise scrolls up (outTexCoord.y is 0 at the bottom)
    float n = fbm(p * vec2(1.6, 0.8) - vec2(uTime * 0.01, uTime * 0.06));
    float wisps = smoothstep(0.5, 0.85, n);
    vec3 c = mix(vec3(0.35, 0.22, 0.2), vec3(0.75, 0.32, 0.12), smoothstep(0.6, 0.9, n));
    float a = wisps * 0.16;
    gl_FragColor = vec4(c * a, a);
}
`;

function addHaze(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Shader {
  return scene.add
    .shader(
      {
        name: "MineHaze",
        fragmentSource: HAZE_FRAG,
        initialUniforms: { uSize: [w, h] },
        setupUniforms: (setUniform: (name: string, value: unknown) => void) =>
          setUniform("uTime", scene.game.loop.getDuration()),
      },
      0,
      0,
      w,
      h,
    )
    .setOrigin(0);
}

// ---------------------------------------------------------------------------
// The room
// ---------------------------------------------------------------------------

export function buildCendresArena(scene: Phaser.Scene): Arena {
  const webgl = isWebGL(scene);
  const rnd = new Phaser.Math.RandomDataGenerator(["mines-de-cendres"]);
  const room = buildRoom(scene, {
    map: MAP,
    rnd,
    floorSheet: CENDRES.floorSheet,
    floorFrames: CENDRES.floorFrames,
    wallSheet: CENDRES.wallSheet,
  });
  const { solids } = room;
  const glowing: Phaser.GameObjects.GameObject[] = [];
  const W = room.width;
  const H = room.height;
  const floor = room.floor;
  const northDepth = 3 * T + 2;

  // --- Rails -----------------------------------------------------------------
  for (let r = 0; r < room.rows; r++)
    for (let c = 0; c < room.cols; c++) {
      const ch = room.cell(c, r);
      const frame = ch === "=" ? RAIL.h : ch === "|" ? RAIL.v : ch === "+" ? RAIL.cross : -1;
      if (frame >= 0)
        lit(
          scene.add
            .image(c * T, r * T, "cendres-rails", frame)
            .setOrigin(0)
            .setDepth(0.5),
        );
    }
  const railGlow = scene.add.graphics().setDepth(0.8).setBlendMode(Phaser.BlendModes.ADD);

  // --- North face: timber shoring, tunnels where the rails run in, lanterns ---
  const lamps: Lamp[] = [];
  const addLamp = (x: number, y: number, depth: number, radius: number, light: boolean) => {
    const lamp: Lamp = { light: null, glow: null, base: 1.5, seed: rnd.frac() * 100 };
    if (webgl) {
      if (light)
        lamp.light = scene.lights.addLight(x, y + 30, radius, 0xffa04a, lamp.base, radius * 0.35);
      lamp.glow = scene.add.pointlight(x, y, 0xffb050, 20, 0.32, 0.1).setDepth(depth + 1);
      glowing.push(lamp.glow);
    }
    lamps.push(lamp);
  };
  for (const c of MAP[3]!.split("").flatMap((ch, col) => (ch === "|" ? [col] : [])))
    lit(
      scene.add
        .image(c * T, T, "cendres-tall", TALL.tunnel)
        .setOrigin(0)
        .setDepth(northDepth),
    );
  for (const c of [2, 7, 12, 16, 20, 25])
    lit(
      scene.add
        .image(c * T - 16, T, "cendres-tall", TALL.shoring)
        .setOrigin(0)
        .setDepth(northDepth),
    );
  // lanterns hang from the shoring beams
  for (const c of [7, 12, 16, 20]) {
    lit(
      scene.add
        .image(c * T, T + 6, "cendres-tall", TALL.lantern)
        .setOrigin(0.5, 0)
        .setDepth(northDepth + 1),
    );
    addLamp(c * T, T + 48, northDepth + 1, 200, true);
  }
  // the Troll's secret: a chalk drawing of him shivering by a fire
  lit(
    scene.add
      .image(10 * T, 2 * T - 4, "cendres-props", PROP.chalk)
      .setOrigin(0.5, 0)
      .setDepth(northDepth),
  );
  // torches on the pillar faces
  for (const [c, r] of [
    [8.5, 8],
    [19.5, 8],
    [8.5, 12],
    [19.5, 12],
  ] as const) {
    const x = c * T + 16;
    const y = r * T + 18;
    const depth = (r + 1) * T + 3;
    lit(scene.add.image(x, y, "decor", DECOR.sconce).setDepth(depth));
    const flame = scene.add
      .sprite(x, y - 13, "flame")
      .setDepth(depth + 1)
      .play({ key: "flame", startFrame: rnd.between(0, 5) });
    glowing.push(flame);
    addLamp(x, y - 12, depth, 130, true);
  }

  // glowing coal seams on the faces
  if (webgl)
    for (const f of room.faceRuns) {
      if (f.v !== 5 && f.v !== 3) continue;
      const g = scene.add
        .pointlight(f.c * T + 16, f.r * T + 16, 0xff6a20, 16, 0.18, 0.12)
        .setDepth(northDepth + 2);
      glowing.push(g);
      scene.tweens.add({
        targets: g,
        intensity: 0.06,
        duration: 900 + rnd.between(0, 1400),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

  // --- Floor props -------------------------------------------------------------
  // [frame, column, row, solid]; flat ones are decals lying on the floor
  const props: [frame: number, c: number, r: number, solid: boolean][] = [
    [PROP.cartCoal, 2.2, 4.5, true],
    [PROP.toolCrate, 1.7, 7.4, true],
    [PROP.bucket, 2.8, 8.2, true],
    [PROP.shovel, 2.4, 12.4, true],
    [PROP.coalBig, 2.1, 16.6, true],
    [PROP.coalBig, 25.9, 4.4, true],
    [PROP.timber, 25.6, 7.4, true],
    [PROP.coalSmall, 26.1, 10.6, true],
    [PROP.cart, 25.6, 16.6, true],
    [PROP.rocks, 6.2, 13.4, false],
    [PROP.rocks, 21.5, 6.6, false],
    [PROP.coalSmall, 16.6, 16.7, false],
    [PROP.brokenLamp, 17.2, 3.8, false],
    [PROP.blanket, 10.6, 3.85, false],
    [PROP.nightLights, 12.2, 3.75, false],
    [PROP.pickaxes, 11.4, 16.5, false],
    [PROP.crack, 9.6, 6.4, false],
    [PROP.crack, 17.6, 13.5, false],
    [PROP.ash, 15.4, 6.6, false],
    [PROP.ash, 6.4, 10.7, false],
    [PROP.ash, 21.4, 11.6, false],
  ];
  const decals = new Set<number>([PROP.crack, PROP.ash, PROP.pickaxes, PROP.blanket]);
  for (const [frame, c, r, solid] of props) {
    const x = c * T;
    const y = r * T;
    const flat = decals.has(frame);
    lit(
      scene.add
        .image(x, y, "cendres-props", frame)
        .setOrigin(0.5, 0.85)
        .setDepth(flat ? 2 : y)
        .setFlipX(rnd.frac() < 0.4),
    );
    if (!flat)
      scene.add
        .image(x, y - 1, "blob-shadow")
        .setScale(solid ? 0.8 : 0.5, 0.6)
        .setDepth(3);
    if (solid) room.addSolid(x, y - 4, 22, 10);
  }
  if (webgl) {
    // the night lights and the cracks glow
    const candles = scene.add
      .pointlight(12.2 * T, 3.4 * T, 0xffc060, 18, 0.22, 0.12)
      .setDepth(4 * T);
    glowing.push(candles);
    scene.tweens.add({ targets: candles, intensity: 0.3, duration: 160, yoyo: true, repeat: -1 });
    for (const [c, r] of [
      [9.6, 6.2],
      [17.6, 13.3],
    ] as const) {
      const g = scene.add.pointlight(c * T, r * T, 0xff6a20, 14, 0.16, 0.14).setDepth(2.5);
      glowing.push(g);
      scene.tweens.add({ targets: g, intensity: 0.06, duration: 1300, yoyo: true, repeat: -1 });
    }
  }

  // --- Dais of the Graine-Lumière --------------------------------------------
  lit(
    scene.add
      .image(SEED_POS.x, SEED_POS.y + 2, "dais")
      .setOrigin(0.5, 0.62)
      .setDepth(2),
  );

  // --- Chimneys (the trap draws their state) -----------------------------------
  const chimneys: Chimney[] = [];
  for (let r = 0; r < room.rows; r++)
    for (let c = 0; c < room.cols; c++) {
      if (room.cell(c, r) !== "c") continue;
      const x = c * T + 16;
      const y = r * T + 28;
      chimneys.push(chimney(scene, x, y, webgl));
      room.addSolid(x, y - 6, 24, 12);
    }

  // --- Ambient life -------------------------------------------------------------
  // soot flakes drifting down from the roof
  lit(
    scene.add
      .particles(0, 0, "fx", {
        frame: FX.dust,
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Rectangle(floor.x, floor.y - 40, floor.width, floor.height),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 70,
        lifespan: { min: 4000, max: 7000 },
        speedY: { min: 6, max: 16 },
        speedX: { min: -6, max: 6 },
        scale: { min: 0.5, max: 1 },
        alpha: { values: [0, 0.7, 0.5, 0], interpolation: "linear" },
        tint: [0x8a7f80, 0x5a5052, 0xc0b0a8],
        advance: 6000,
      })
      .setDepth(8_000),
  );
  // embers rising from the vents and the glowing cracks
  const emberFrom: [number, number][] = [
    ...room.cellsWith(FLOOR.vent),
    ...room.cellsWith(FLOOR.ember),
    [9.6 * T, 6.2 * T],
    [17.6 * T, 13.3 * T],
  ];
  for (const [x, y] of emberFrom) {
    const e = scene.add
      .particles(x, y, "fx", {
        frame: FX.ember,
        frequency: 380 + rnd.between(0, 300),
        lifespan: { min: 900, max: 1600 },
        speedY: { min: -36, max: -14 },
        speedX: { min: -8, max: 8 },
        scale: { start: 0.9, end: 0.1 },
        alpha: { start: 1, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(y + 30);
    glowing.push(e);
  }
  for (const [x, y] of room.cellsWith(FLOOR.vent))
    if (webgl) glowing.push(scene.add.pointlight(x, y, 0xff6a20, 18, 0.25, 0.12).setDepth(2.5));

  if (webgl) glowing.push(addHaze(scene, W, H).setDepth(8_800));

  mine = { chimneys, lamps, glowing, railGlow };

  const update = (time: number): void => {
    for (const l of lamps) {
      const n =
        Math.sin(time * 0.011 + l.seed) * 0.5 +
        Math.sin(time * 0.027 + l.seed * 2.3) * 0.3 +
        Math.sin(time * 0.071 + l.seed * 5.1) * 0.2;
      l.light?.setIntensity(l.base * (0.9 + n * 0.12));
      if (l.glow) l.glow.intensity = 0.3 + n * 0.06;
    }
  };

  return {
    solids,
    width: W,
    height: H,
    floor,
    seedPos: SEED_POS,
    zones: [],
    isOpen: room.isOpen,
    update,
  };
}

function chimney(scene: Phaser.Scene, x: number, y: number, webgl: boolean): Chimney {
  const img = lit(
    scene.add
      .image(x, y + 2, "cendres-tall", TALL.chimney)
      .setOrigin(0.5, 1)
      .setDepth(y),
  );
  scene.add
    .image(x, y - 2, "blob-shadow")
    .setScale(0.95, 0.65)
    .setDepth(3);
  const smoke = scene.add
    .particles(x, y - 60, "fx", {
      frame: FX.smoke,
      frequency: 300,
      lifespan: 1800,
      speedY: { min: -26, max: -14 },
      speedX: { min: -6, max: 10 },
      scale: { start: 0.4, end: 1.8 },
      alpha: { start: 0.45, end: 0 },
      tint: 0x3a3036,
    })
    .setDepth(y + 1);
  return {
    x,
    y,
    img,
    light: webgl ? scene.lights.addLight(x, y + 8, 120, 0xff7a2a, 0).setVisible(false) : null,
    glow: webgl ? scene.add.pointlight(x, y - 8, 0xff6a20, 22, 0, 0.1).setDepth(y + 2) : null,
    smoke,
    state: "cold",
    until: 0,
    zone: null,
    burnMs: 0,
  };
}

/** A chimney's frame, smoke and light for its state. */
function setLook(ch: Chimney): void {
  const frame =
    ch.state === "warn" ? TALL.chimneyWarn : ch.state === "burn" ? TALL.chimneyBlast : TALL.chimney;
  ch.img.setFrame(frame);
  ch.smoke.setParticleTint(ch.state === "warn" || ch.state === "burn" ? 0xff8a40 : 0x3a3036);
  ch.smoke.frequency = ch.state === "burn" ? 120 : 300;
  ch.light?.setVisible(ch.state === "warn" || ch.state === "burn");
}

// ---------------------------------------------------------------------------
// The trap: chimneys that spit fire in rhythm. They glow red one second before
// they blast.
// ---------------------------------------------------------------------------

function createMineTrap(f: Faille): Trap {
  const m = mine;
  if (!m) throw new Error("Mine trap created before the mine");
  const scene = f.scene;
  const all = m.chimneys;
  const arm = () => {
    const now = f.time.now;
    m.chimneys = all.filter((ch) => f.arena.floor.contains(ch.x, ch.y));
    m.chimneys.forEach((ch, i) => {
      ch.state = "cold";
      // they take turns, three beats in a cycle
      ch.until = now + CHIMNEY.firstDelay + (i % 3) * 1400 + Math.floor(i / 3) * 500;
    });
  };
  arm();
  f.bus.on(FAILLE_EVENTS.ROOM, arm);
  const embers = scene.add
    .particles(0, 0, "fx", {
      frame: [FX.ember, FX.spark],
      emitting: false,
      lifespan: { min: 400, max: 900 },
      speed: { min: 40, max: 140 },
      angle: { min: 200, max: 340 },
      gravityY: 160,
      scale: { start: 1, end: 0.2 },
      tint: [0xff7a2a, 0xffd34e],
      blendMode: Phaser.BlendModes.ADD,
    })
    .setDepth(9_300);

  const lerp = (range: readonly [number, number]) => {
    const k = Phaser.Math.Clamp((f.trapLevel - 0.25) / 0.75, 0, 1);
    return Phaser.Math.Linear(range[0], range[1], k);
  };

  const endBurn = (ch: Chimney) => {
    if (ch.zone) f.removeZone(ch.zone);
    ch.zone = null;
  };

  const warn = (ch: Chimney, time: number, burnMs: number) => {
    ch.zone = warnFire(f, CHIMNEY.rx, CHIMNEY.ry, CHIMNEY.warn);
    if (!ch.zone) {
      ch.until = time + CHIMNEY.warn;
      return;
    }
    ch.state = "warn";
    ch.until = time + CHIMNEY.warn;
    ch.burnMs = burnMs;
    setLook(ch);
  };

  const blast = (ch: Chimney, time: number) => {
    if (!ch.zone) throw new Error("Chimney blast without a warning");
    const { x, y } = ch.zone;
    ch.state = "burn";
    ch.until = time + ch.burnMs;
    ch.zone.kind = "fire";
    ch.zone.burn = 1;
    ch.zone.obj = scene.add
      .sprite(x, y - 4, "cendres-blast")
      .setScale(2, 1.5)
      .setDepth(y - 5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .play("cendres-blast");
    embers.explode(14, x, y - 8);
    f.flash(x, y - 2, 0xff8a30, 170, 2.2, 500);
    const d = Phaser.Math.Distance.Between(x, y, f.player.x, f.player.y);
    if (d < 220) f.shake(140, 0.003);
    setLook(ch);
  };

  // --- The Mineur's Rallumage: every cold chimney blasts at once
  f.bus.on(MINE_EVENTS.REKINDLE, () => {
    const t = f.time.now;
    for (const ch of m.chimneys) if (ch.state === "cold") warn(ch, t, 2000);
  });

  // --- The rails light up before the Wagonnet Fou passes
  let railUntil = 0;
  let rail: MineRail | null = null;
  f.bus.on(MINE_EVENTS.RAIL, (r: MineRail, ms: number) => {
    rail = r;
    railUntil = f.time.now + ms;
  });
  const drawRail = (time: number) => {
    const g = m.railGlow.clear();
    if (!rail || time > railUntil) return;
    const a = 0.55 + 0.45 * Math.abs(Math.sin(time * 0.016));
    const r = rail;
    // a hot band along the track, the two steel rails glowing white-hot over it
    if (r.horizontal) {
      const y = r.ay - 12;
      const w = r.bx - r.ax + 40;
      g.fillStyle(0xff5a1a, a * 0.22).fillRect(r.ax - 20, y - 4, w, 22);
      g.fillStyle(0xff8a30, a)
        .fillRect(r.ax - 20, y, w, 3)
        .fillRect(r.ax - 20, y + 10, w, 3);
      g.fillStyle(0xfff1b8, a * 0.8)
        .fillRect(r.ax - 20, y + 1, w, 1)
        .fillRect(r.ax - 20, y + 11, w, 1);
    } else {
      const x = r.ax - 6;
      const h = r.by - r.ay + 10;
      g.fillStyle(0xff5a1a, a * 0.22).fillRect(x - 4, r.ay - 6, 22, h);
      g.fillStyle(0xff8a30, a)
        .fillRect(x, r.ay - 6, 3, h)
        .fillRect(x + 10, r.ay - 6, 3, h);
      g.fillStyle(0xfff1b8, a * 0.8)
        .fillRect(x + 1, r.ay - 6, 1, h)
        .fillRect(x + 11, r.ay - 6, 1, h);
    }
  };

  // --- Coup de grisou: every lamp goes out, only the Mineur's headlamp lights the mine
  let darkUntil = 0;
  let hidden: Phaser.GameObjects.Light[] = [];
  let overlay: Phaser.GameObjects.Rectangle | null = null;
  const lightsOn = () => {
    if (!darkUntil) return;
    darkUntil = 0;
    for (const l of hidden) l.setVisible(true);
    hidden = [];
    for (const o of m.glowing)
      (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
    if (f.webgl) scene.lights.setAmbientColor(CENDRES.ambient);
    overlay?.destroy();
    overlay = null;
    for (const ch of m.chimneys) setLook(ch);
  };
  f.bus.on(MINE_EVENTS.LIGHTS, lightsOn);
  f.bus.on(FAILLE_EVENTS.ROOM_CLEARED, () => {
    rail = null;
    m.railGlow.clear();
    for (const ch of m.chimneys) {
      endBurn(ch);
      ch.state = "cold";
      if (ch.glow) ch.glow.intensity = 0;
      setLook(ch);
    }
    m.chimneys = [];
  });
  f.bus.on(MINE_EVENTS.GRISOU, (warnMs: number, ms: number) => {
    // the lamps sputter first
    for (const l of m.lamps)
      if (l.light)
        scene.tweens.add({
          targets: l.light,
          intensity: 0.2,
          duration: 90,
          yoyo: true,
          repeat: Math.floor(warnMs / 180),
        });
    scene.time.delayedCall(warnMs, () => {
      if (darkUntil) return;
      darkUntil = f.time.now + ms;
      if (f.webgl) {
        hidden = scene.lights.lights.filter(
          (l) => l.visible && l.intensity > 0.01 && !GRISOU_KEEP.has(l),
        );
        for (const l of hidden) l.setVisible(false);
        scene.lights.setAmbientColor(
          f.reduceEffects ? GRISOU_AMBIENT.reduced : GRISOU_AMBIENT.normal,
        );
      } else {
        // Canvas: no lights to put out, a dark veil instead (larger than any screen)
        overlay = scene.add
          .rectangle(0, 0, 8000, 8000, 0x07040a, f.reduceEffects ? 0.5 : 0.78)
          .setScrollFactor(0)
          .setDepth(8_900);
      }
      for (const o of m.glowing)
        (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(false);
    });
  });

  return {
    update(time) {
      drawRail(time);
      if (darkUntil && time > darkUntil) lightsOn();
      const active = Math.round(2 + 4 * f.trapLevel);
      m.chimneys.forEach((ch, i) => {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.02);
        if (ch.glow)
          ch.glow.intensity =
            ch.state === "warn" ? 0.25 + 0.3 * pulse : ch.state === "burn" ? 0.6 : 0.08;
        if (ch.light) ch.light.setIntensity(ch.state === "warn" ? 0.8 + pulse : 2.4);
        if (time < ch.until) return;
        if (ch.state === "warn") blast(ch, time);
        else if (ch.state === "burn") {
          endBurn(ch);
          ch.state = "cold";
          ch.until = time + lerp(CHIMNEY.period) - CHIMNEY.warn;
          setLook(ch);
        } else if (i < active) warn(ch, time, lerp(CHIMNEY.burn));
        else ch.until = time + 1000;
      });
    },
  };
}

export const CENDRES: LevelTerritoryDef = {
  kind: "level",
  ambient: 0x8c7268,
  camera: { bloom: 0.55, vignette: 0.28 },
  anims: [
    // Golems de Suie
    ["golem-move", "golem", [0, 1, 2, 3], 4, -1],
    ["golem-spit", "golem", [4, 5, 5, 6], 8, 0],
    ["golem-charge", "golem", [7], 1, -1],
    ["golem-dash", "golem", [8], 1, -1],
    // Escarbilles
    ["escarbille-move", "escarbille", [0, 1, 2, 3], 10, -1],
    ["escarbille-spark", "escarbille", [4, 5], 10, 0],
    // Le Wagonnet Fou
    ["wagonnet-roll", "wagonnet", [0, 1, 2, 3], 14, -1],
    ["wagonnet-front", "wagonnet", [4, 5], 10, -1],
    ["wagonnet-back", "wagonnet", [6, 7], 10, -1],
    ["wagonnet-idle", "wagonnet", [8, 9], 3, -1],
    // Le Mineur de Cendres
    ["mineur-walk", "mineur", [0, 1, 2, 3], 5, -1],
    ["mineur-swing", "mineur", [4, 5, 6, 6, 7], 7, 0],
    ["mineur-roar", "mineur", [8, 9, 8, 9, 8, 9], 6, 0],
    // Tiède
    ["tiede-idle", "tiede", [0, 1], 2, -1],
    ["tiede-run", "tiede", [2, 3, 4, 5], 10, -1],
    // effects
    ["cendres-fire", "cendres-fire", [0, 1, 2, 3], 10, -1],
    ["cendres-blast", "cendres-blast", [0, 1, 2, 3, 2, 3], 10, -1],
    ["cendres-soot", "cendres-soot", [0, 1], 3, -1],
    ["cendres-ember", "cendres-ember", [0, 1], 8, -1],
    ["cendres-clod", "cendres-clod", [0, 1], 10, -1],
  ],
  voidColor: 0x180e16,
  floorSheet: "cendres-floor",
  floorFrames: [
    [FLOOR.a, 30],
    [FLOOR.b, 30],
    [FLOOR.c, 26],
    [FLOOR.slab, 5],
    [FLOOR.coal, 6],
    [FLOOR.ember, 3],
    [FLOOR.ash, 4],
    [FLOOR.planks, 1.5],
    [FLOOR.vent, 0.6],
  ],
  wallSheet: "cendres-walls",
  pieces: [dais()],
  prison: { build: tarCage },
  sky(scene, w, h, webgl) {
    mine = {
      chimneys: [],
      lamps: [],
      glowing: webgl ? [addHaze(scene, w, h).setDepth(8_800)] : [],
      railGlow: scene.add.graphics().setDepth(0.8).setBlendMode(Phaser.BlendModes.ADD),
    };
  },
  dress(scene, room, ctx) {
    if (!mine) throw new Error("Missing mine");
    const { area, floor } = room;
    const lights: Phaser.GameObjects.Light[] = [];
    const chimneys: Chimney[] = [];
    const fighting = room.role !== "entree" && room.role !== "tresor";
    const count = fighting ? Math.min(6, Math.ceil((floor.w * floor.h) / 50)) : 0;
    const props = [PROP.cartCoal, PROP.coalBig, PROP.toolCrate, PROP.timber, PROP.pickaxes];
    const rails = crossingRails(area);
    tracks.set(area, rails);
    const col = rails[1].ax - 16;
    const row = rails[0].ay - 22;
    const sites = edgeSites(room, ctx).filter(({ x, y }) => x !== col + T / 2 && y !== row + T / 2);
    for (const [i, { x, y }] of sites.entries()) {
      if (i < 2) {
        edgeProp(scene, x, y, "cendres-tall", TALL.lantern);
        if (ctx.webgl) {
          const light = scene.lights.addLight(x, y - 24, 160, 0xffaa50, 1.4);
          lights.push(light);
          mine.lamps.push({ light, glow: null, base: 1.4, seed: i });
        }
      } else if (i < count + 2) {
        chimneys.push(chimney(scene, x, y, ctx.webgl));
        ctx.addSolid(x, y - 6, 24, 12);
      } else edgeProp(scene, x, y, "cendres-props", ctx.rnd.pick(props));
    }
    mine.chimneys.push(...chimneys);
    const tile = (x: number, y: number, frame: number) =>
      lit(scene.add.image(x, y, "cendres-rails", frame).setOrigin(0).setDepth(0.5));
    for (let x = area.left; x < area.right; x += T) tile(x, row, x === col ? RAIL.cross : RAIL.h);
    for (let y = area.top; y < area.bottom; y += T) if (y !== row) tile(col, y, RAIL.v);
    return {
      lights,
      wake(on) {
        for (const ch of chimneys) ch.smoke.setActive(on).setVisible(on);
      },
    };
  },
  createTrap: createMineTrap,
  family: {
    base: "golem",
    second: "escarbille",
    roomMix: ["escarbille", "escarbille", "golem"],
    mini: "wagonnet",
    champion: "mineur",
  },
};
