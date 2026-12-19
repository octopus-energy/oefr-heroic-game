import Phaser from "phaser";
import { isWebGL, lit } from "../../fx/render";
import { TILE_SIZE as T } from "../../sprites";
import { oilGeyser, RFX, updateOil } from "../enemies/huile";
import type { LevelTerritoryDef } from "../level/types";
import { FAILLE_EVENTS, type Arena, type Faille, type Trap } from "../types";
import { dais, edgeProp, edgeSites } from "./dressing";
import { tarCage } from "./goudron";
import { buildRoom } from "./room";

// Port Rouillé (Huile). "Le port est plongé dans le noir": a rusty harbour at
// night. Concrete quays and wooden docks over black water filmed with oil,
// basins crossed by plank bridges, a gantry crane on its rails, containers,
// leaking drums, sodium lamps that sputter, the huge cable feeding the
// Raffinerie, and far out at sea the dark lighthouse where Céline Dion is held.
//
//   # wall mass   s face, 1 tile (pillars)   . quay concrete   r crane rails
//   = wooden docks   ~ water (the sea to the north, basins on the quay)
const MAP = [
  "~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
  "~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
  "~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
  "#..........................#",
  "#rrrrrrrrrrrrrrrrrrrrrrrrrr#",
  "#..........................#",
  "#..~~~==~~~......~~~==~~~..#",
  "#..~~~==~~~......~~~==~~~..#",
  "#..~~~==~~~......~~~==~~~..#",
  "#..........................#",
  "#...##................##...#",
  "#...ss................ss...#",
  "#..........................#",
  "#.........========.........#",
  "#.~~~~~...========...~~~~~.#",
  "#.~~~~~...========...~~~~~.#",
  "#.........========.........#",
  "#..........................#",
  "############################",
];
/** Rows of open sea at the top of the map, beyond the quay. */
const SEA_ROWS = 3;

/** Frames of rouille-floor (scripts/sprites/rouille.mjs, rouilleTile). */
const RTILE = {
  conc: 0,
  concB: 1,
  concC: 2,
  crack: 3,
  oil: 4,
  rust: 5,
  drain: 6,
  manhole: 7,
  rail: 8,
  hazard: 9,
  number: 10,
  plank: 11,
  plankB: 12,
  plankGap: 13,
  plankOil: 14,
  water: 15,
} as const;

/** Frames of rouille-quay: faces dropping into the water, curbs. */
const RQUAY = { face: 0, faceVariants: 4, pier: 4, curbN: 5, curbW: 6, curbE: 7, sea: 8 } as const;

/** Frames of rouille-props. */
const RPROP = {
  bollard: 0,
  bollardRope: 1,
  drum: 2,
  drumTipped: 3,
  drums: 4,
  crate: 5,
  tyres: 6,
  rope: 7,
  anchor: 8,
  chain: 9,
  buoy: 10,
  pot: 11,
  lavender: 12,
  holly: 13,
  valve: 14,
  lifebuoy: 15,
  fishCrate: 16,
  pebbles: 17,
} as const;
/** Props lying flat on the floor: no shadow, drawn under the actors. */
const FLAT_PROPS = new Set<number>([RPROP.rope, RPROP.chain, RPROP.lifebuoy, RPROP.pebbles]);

/** Where the Graine-Lumière stands (on the turntable between the basins). */
const SEED_POS = { x: 14 * T, y: 10.4 * T };

// Floor scatter for the quay concrete: [frame, weight]
const FLOOR_FRAMES: [number, number][] = [
  [RTILE.conc, 30],
  [RTILE.concB, 24],
  [RTILE.concC, 20],
  [RTILE.crack, 5],
  [RTILE.oil, 4],
  [RTILE.rust, 4],
  [RTILE.number, 0.6],
  [RTILE.drain, 0.7],
  [RTILE.manhole, 0.6],
];
const PLANK_FRAMES: [number, number][] = [
  [RTILE.plank, 40],
  [RTILE.plankB, 40],
  [RTILE.plankGap, 6],
  [RTILE.plankOil, 6],
];

// Props: sheet frame, column, row (feet, in tiles), solid
const PROPS: [frame: number, c: number, r: number, solid: boolean][] = [
  // bollards along the sea, ropes running down to unseen boats
  [RPROP.bollard, 1.7, 3.65, true],
  [RPROP.bollardRope, 6.3, 3.65, true],
  [RPROP.bollard, 11.0, 3.65, true],
  [RPROP.bollardRope, 17.2, 3.65, true],
  [RPROP.bollard, 22.6, 3.65, true],
  [RPROP.bollardRope, 26.3, 3.65, true],
  // the quay
  [RPROP.drum, 8.6, 5.7, true],
  [RPROP.valve, 11.6, 5.6, true],
  [RPROP.valve, 16.4, 5.6, true],
  [RPROP.drums, 19.3, 5.75, true],
  [RPROP.drumTipped, 2.0, 9.6, true],
  [RPROP.chain, 9.4, 9.6, false],
  [RPROP.lavender, 6.6, 9.55, false],
  [RPROP.holly, 21.5, 9.55, false],
  [RPROP.drums, 25.7, 9.6, true],
  [RPROP.crate, 1.8, 12.7, true],
  [RPROP.anchor, 7.6, 12.5, true],
  [RPROP.buoy, 26.2, 16.9, true],
  [RPROP.tyres, 19.6, 16.8, true],
  [RPROP.crate, 8.4, 16.9, true],
  [RPROP.pebbles, 18.6, 12.9, false],
  // the docks
  [RPROP.rope, 12.6, 13.6, false],
  [RPROP.pot, 16.6, 13.7, true],
  [RPROP.fishCrate, 11.0, 16.8, true],
  [RPROP.lifebuoy, 15.7, 15.8, false],
  [RPROP.lavender, 13.3, 16.8, false],
];

// Containers (frame: red, teal, blue, rust ajar), x and feet y in tiles
const CONTAINERS: [frame: number, c: number, r: number][] = [
  [0, 4.2, 5.75],
  [1, 23.8, 5.75],
  [3, 24.6, 13.4],
];

/** Sodium lamps: x, feet y (tiles); the last one sputters. */
const LAMPS: [c: number, r: number, broken: boolean][] = [
  [3.4, 3.7, false],
  [9.6, 3.7, false],
  [18.4, 3.7, true],
  [24.6, 3.7, false],
  [4.6, 12.7, false],
  [22.5, 12.7, false],
];
const LAMP = { color: 0xffa040, radius: 170, intensity: 1.5 };

/** The big cable from the junction box to the Raffinerie, through the east wall (tiles). */
const CABLE: [number, number][] = [
  [2.6, 16.6],
  [4.5, 17.3],
  [8.0, 17.55],
  [12.0, 17.4],
  [16.0, 17.6],
  [20.0, 17.45],
  [23.6, 17.1],
  [26.0, 16.4],
  [27.3, 15.6],
];

/** Gulls perched on bollards and the crane: x, y in pixels. */
const GULLS: [number, number][] = [
  [1.7 * T, 3.65 * T - 20],
  [11.0 * T, 3.65 * T - 20],
  [22.6 * T, 3.65 * T - 20],
  [9.4 * T, 9.6 * T - 4],
];

// -----------------------------------------------------------------------------
// Shaders: the oily harbour water and the greasy fog
// -----------------------------------------------------------------------------

type SetUniform = (name: string, value: unknown) => void;

const PRECISION = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

const NOISE = /* glsl */ `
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
`;

// Black water with a slow swell, rainbow oil film, glints, and the sodium
// lamps reflected in long trembling streaks (uLamps: world x of 4 lamps)
const WATER_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform float uTime;
uniform vec2 uSize;
uniform vec2 uOffset;
uniform float uSea;
uniform vec4 uLamps;
varying vec2 outTexCoord;
${NOISE}
float streak (float x, float lamp, float y)
{
    float d = abs(x - lamp);
    float wob = sin(y * 0.9 - uTime * 3.0 + lamp) * 1.5;
    return smoothstep(4.0, 0.0, abs(d + wob)) * step(0.5, fract(y / 3.0 + sin(uTime + lamp) * 0.2));
}
void main ()
{
    vec2 px = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize) + 0.5;
    vec2 w = px + uOffset;
    vec2 p = w / 46.0;
    float swell = fbm(p * vec2(1.0, 2.4) + vec2(uTime * 0.05, uTime * 0.02));
    vec3 col = mix(vec3(0.045, 0.045, 0.1), vec3(0.12, 0.11, 0.25), swell);
    float film = fbm(p * 0.8 + vec2(fbm(p + uTime * 0.03), -uTime * 0.02));
    vec3 irid = 0.5 + 0.5 * cos(6.2831 * (film * 4.0 + uTime * 0.05 + vec3(0.0, 0.33, 0.67)));
    col += irid * smoothstep(0.5, 0.75, film) * 0.32;
    float glint = step(0.9, fbm(p * 3.0 + vec2(uTime * 0.4, 0.0)));
    col += glint * vec3(0.22, 0.26, 0.38);
    if (uSea > 0.5)
    {
        // lamps on the quay, reflected towards the viewer; the horizon fades out
        float near = smoothstep(0.0, uSize.y, px.y);
        float s = streak(w.x, uLamps.x, w.y) + streak(w.x, uLamps.y, w.y)
                + streak(w.x, uLamps.z, w.y) + streak(w.x, uLamps.w, w.y);
        col += s * near * vec3(0.55, 0.32, 0.1);
        col *= mix(0.55, 1.0, near);
    }
    else
    {
        // shade under the quay lip
        col *= mix(0.4, 1.0, smoothstep(4.0, 22.0, px.y));
    }
    gl_FragColor = vec4(col, 1.0);
}
`;

const FOG_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform float uTime;
uniform float uAlpha;
uniform vec2 uSize;
varying vec2 outTexCoord;
${NOISE}
void main ()
{
    vec2 px = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize / 2.0) * 2.0;
    vec2 p = px / 130.0;
    float n = fbm(p * vec2(1.0, 2.0) + vec2(uTime * 0.03, uTime * 0.008));
    float n2 = fbm(p * 2.6 - vec2(uTime * 0.05, 0.0));
    float f = smoothstep(0.45, 0.95, n * 0.7 + n2 * 0.42);
    vec3 c = mix(vec3(0.3, 0.22, 0.16), vec3(0.5, 0.38, 0.22), n2);
    float a = f * uAlpha;
    gl_FragColor = vec4(c * a, a);
}
`;

// -----------------------------------------------------------------------------
// The room
// -----------------------------------------------------------------------------

/** Run state shared by the room, the trap and the ambient life (reset on build). */
interface Harbour {
  water: Phaser.Physics.Arcade.StaticGroup;
  waterRects: Phaser.Geom.Rectangle[];
  fogLevel: number;
  drains: [number, number][];
  gulls: { s: Phaser.GameObjects.Sprite; home: [number, number]; away: number }[];
}
let harbour: Harbour | null = null;

/** True over the water of the Port Rouillé (Ondine slides there). False in other territories. */
export function inHarbourWater(x: number, y: number): boolean {
  return harbour?.waterRects.some((rc) => rc.contains(x, y)) ?? false;
}

interface Lamp {
  light: Phaser.GameObjects.Light | null;
  glow: Phaser.GameObjects.PointLight | null;
  broken: boolean;
  seed: number;
}

const isWater = (c: number, r: number) => MAP[r]?.[c] === "~";
const isDock = (c: number, r: number) => MAP[r]?.[c] === "=";
const isQuay = (c: number, r: number) => MAP[r]?.[c] === "." || MAP[r]?.[c] === "r";

/** Rectangles of water, one per horizontal run of each row (sea rows excluded). */
function waterRuns(): Phaser.Geom.Rectangle[] {
  const out: Phaser.Geom.Rectangle[] = [];
  MAP.forEach((row, r) => {
    if (r < SEA_ROWS) return;
    for (let c = 0; c < row.length; c++) {
      if (!isWater(c, r)) continue;
      let end = c;
      while (isWater(end + 1, r)) end++;
      out.push(new Phaser.Geom.Rectangle(c * T, r * T, (end - c + 1) * T, T));
      c = end;
    }
  });
  return out;
}

/** Shader quads over the water: the sea, and each basin (bridges are drawn on top). */
const WATER_QUADS: [c: number, r: number, w: number, h: number, sea: boolean][] = [
  [0, 0, 28, SEA_ROWS, true],
  [3, 6, 8, 3, false],
  [17, 6, 8, 3, false],
  [2, 14, 5, 2, false],
  [21, 14, 5, 2, false],
];

export function buildRouilleArena(scene: Phaser.Scene): Arena {
  const webgl = isWebGL(scene);
  const rnd = new Phaser.Math.RandomDataGenerator(["port-rouille"]);
  const room = buildRoom(scene, {
    map: MAP,
    rnd,
    floorSheet: "rouille-floor",
    floorFrames: FLOOR_FRAMES,
    wallSheet: "rouille-walls",
  });
  const W = room.width;
  const H = room.height;
  const floor = new Phaser.Geom.Rectangle(
    T,
    SEA_ROWS * T + 16,
    W - 2 * T,
    H - (SEA_ROWS + 1) * T - 16,
  );

  // --- Water, docks, rails, quay edges --------------------------------------
  const lampXs = LAMPS.slice(0, 4).map(([c]) => c * T + 3);
  for (const [c, r, w, h, sea] of WATER_QUADS) {
    if (webgl)
      scene.add
        .shader(
          {
            name: "HarbourWater",
            fragmentSource: WATER_FRAG,
            initialUniforms: {
              uSize: [w * T, h * T],
              uOffset: [c * T, r * T],
              uSea: sea ? 1 : 0,
              uLamps: lampXs,
            },
            setupUniforms: (set: SetUniform) => set("uTime", scene.game.loop.getDuration()),
          },
          c * T,
          r * T,
          w * T,
          h * T,
        )
        .setOrigin(0)
        .setDepth(0.5);
    else
      for (let y = r; y < r + h; y++)
        for (let x = c; x < c + w; x++)
          scene.add
            .image(x * T, y * T, "rouille-floor", RTILE.water + ((x + y) % 2))
            .setOrigin(0)
            .setDepth(0.5);
  }
  const overlay = (c: number, r: number, sheet: string, frame: number, depth: number) =>
    lit(
      scene.add
        .image(c * T, r * T, sheet, frame)
        .setOrigin(0)
        .setDepth(depth),
    );
  const pick = (frames: [number, number][]) => {
    let roll = rnd.frac() * frames.reduce((s, [, w]) => s + w, 0);
    for (const [f, w] of frames) if ((roll -= w) < 0) return f;
    return frames[0]![0];
  };
  for (let r = 0; r < MAP.length; r++) {
    for (let c = 0; c < MAP[0]!.length; c++) {
      const ch = MAP[r]![c];
      if (ch === "=") overlay(c, r, "rouille-floor", pick(PLANK_FRAMES), 0.6);
      if (ch === "r") overlay(c, r, "rouille-floor", RTILE.rail, 0.6);
      if (isWater(c, r) && r >= SEA_ROWS) {
        if (isQuay(c, r - 1))
          overlay(c, r, "rouille-quay", RQUAY.face + rnd.between(0, RQUAY.faceVariants - 1), 0.7);
        else if (isDock(c, r - 1)) overlay(c, r, "rouille-quay", RQUAY.pier, 0.7);
      }
      if (isQuay(c, r)) {
        if (r === SEA_ROWS) overlay(c, r, "rouille-quay", RQUAY.sea, 0.8);
        else if (isWater(c, r - 1)) overlay(c, r, "rouille-quay", RQUAY.curbN, 0.8);
        if (isWater(c - 1, r) && r > SEA_ROWS) overlay(c, r, "rouille-quay", RQUAY.curbW, 0.8);
        if (isWater(c + 1, r) && r > SEA_ROWS) overlay(c, r, "rouille-quay", RQUAY.curbE, 0.8);
      }
    }
  }
  // the wall caps beside the sea get the quay's seaside curb too
  overlay(0, SEA_ROWS, "rouille-quay", RQUAY.sea, 0.8);
  overlay(MAP[0]!.length - 1, SEA_ROWS, "rouille-quay", RQUAY.sea, 0.8);

  // Water stops walkers but not shots: its own bodies, collided by the trap
  const waterRects = waterRuns();
  const water = scene.physics.add.staticGroup();
  for (const rc of waterRects)
    water.add(scene.add.zone(rc.centerX, rc.centerY + 6, rc.width, rc.height - 4));

  // --- The sea: the lighthouse far out, the refinery glow on the horizon ------
  scene.add
    .sprite(21.4 * T, 2.6 * T, "rouille-lighthouse")
    .setOrigin(0.5, 1)
    .setDepth(0.9)
    .play("rouille-lighthouse");
  if (webgl) {
    // Céline Dion's heartbeat in the dead lamp room
    const heart = scene.add.pointlight(21.4 * T, 2.6 * T - 61, 0xf050f8, 10, 0.25, 0.1).setDepth(1);
    scene.tweens.add({
      targets: heart,
      intensity: 0.05,
      duration: 830,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    const refinery = scene.add.pointlight(26.5 * T, 0.2 * T, 0xff6a20, 80, 0.12, 0.06).setDepth(1);
    scene.tweens.add({
      targets: refinery,
      intensity: 0.07,
      duration: 2600,
      yoyo: true,
      repeat: -1,
    });
  }

  // --- Dais of the Graine-Lumière ---------------------------------------------
  lit(
    scene.add
      .image(SEED_POS.x, SEED_POS.y + 2, "rouille-dais")
      .setOrigin(0.5, 0.55)
      .setDepth(2),
  );

  // --- Crane, containers, props ---------------------------------------------
  const crane = lit(
    scene.add
      .sprite(14 * T, 4.75 * T, "rouille-crane")
      .setOrigin(0.5, 1)
      .setDepth(4.75 * T)
      .play("rouille-crane"),
  );
  for (const dx of [-35, 35]) room.addSolid(crane.x + dx, crane.y - 5, 14, 8);
  scene.add
    .image(crane.x - 35, crane.y - 2, "blob-shadow")
    .setScale(0.6, 0.4)
    .setDepth(3);
  scene.add
    .image(crane.x + 35, crane.y - 2, "blob-shadow")
    .setScale(0.6, 0.4)
    .setDepth(3);

  for (const [frame, c, r] of CONTAINERS) {
    const x = c * T;
    const y = r * T;
    lit(scene.add.image(x, y, "rouille-container", frame).setOrigin(0.5, 1).setDepth(y));
    scene.add
      .image(x, y - 3, "blob-shadow")
      .setScale(2.1, 0.7)
      .setDepth(3);
    room.addSolid(x, y - 10, 60, 18);
  }

  for (const [frame, c, r, solid] of PROPS) {
    const x = c * T;
    const y = r * T;
    const flat = FLAT_PROPS.has(frame);
    lit(
      scene.add
        .image(x, y, "rouille-props", frame)
        .setOrigin(0.5, 0.85)
        .setDepth(flat ? 2 : y)
        .setFlipX(rnd.frac() < 0.4),
    );
    if (!flat)
      scene.add
        .image(x, y - 1, "blob-shadow")
        .setScale(solid ? 0.7 : 0.5, 0.5)
        .setDepth(3);
    if (solid) room.addSolid(x, y - 4, 18, 10);
    if (frame === RPROP.buoy && webgl) {
      // the buoy's lamp blinks red
      const b = scene.add.pointlight(x, y - 24, 0xff3e68, 9, 0.3, 0.12).setDepth(y + 1);
      scene.tweens.add({
        targets: b,
        intensity: 0,
        duration: 140,
        hold: 900,
        yoyo: true,
        repeat: -1,
      });
    }
    if (frame === RPROP.pebbles && webgl) {
      const g = scene.add.pointlight(x, y - 4, 0xc8c0ff, 10, 0.12, 0.12).setDepth(3);
      scene.tweens.add({ targets: g, intensity: 0.04, duration: 1300, yoyo: true, repeat: -1 });
    }
  }
  // the tipped drum bleeds a pool of oil
  const tipped = PROPS.find(([f]) => f === RPROP.drumTipped)!;
  lit(scene.add.image(tipped[1] * T + 14, tipped[2] * T + 2, "rouille-slick").setDepth(1.4));

  // --- The cable to the Raffinerie --------------------------------------------
  const junction = lit(
    scene.add
      .sprite(1.9 * T, 16.95 * T, "rouille-junction")
      .setOrigin(0.5, 0.9)
      .setDepth(16.95 * T)
      .play("rouille-junction"),
  );
  room.addSolid(junction.x, junction.y - 6, 30, 12);
  const path = new Phaser.Curves.Spline(
    CABLE.map(([c, r]) => new Phaser.Math.Vector2(c * T, r * T)),
  );
  const cable = scene.add.graphics().setDepth(1.8);
  const pts = path.getSpacedPoints(90);
  const stroke = (w: number, color: number, dy: number) => {
    cable.lineStyle(w, color, 1);
    cable.beginPath();
    pts.forEach((p, i) => (i ? cable.lineTo(p.x, p.y + dy) : cable.moveTo(p.x, p.y + dy)));
    cable.strokePath();
  };
  stroke(9, 0x100030, 1);
  stroke(7, 0x2a2836, 0);
  stroke(2, 0x4c4962, -2);
  lit(cable);
  for (let k = 1; k < 9; k++) {
    const p = path.getPointAt(k / 9);
    lit(scene.add.image(p.x, p.y, "rouille-fx", RFX.clamp).setDepth(1.9));
  }
  // energy pulses running to the Raffinerie
  const pulses = [0, 0.25, 0.5, 0.75].map((t) => ({
    t,
    img: scene.add
      .image(0, 0, "rouille-fx", RFX.pulse)
      .setDepth(1.95)
      .setBlendMode(Phaser.BlendModes.ADD),
  }));

  // --- Lamps ------------------------------------------------------------------
  const lamps: Lamp[] = [];
  for (const [c, r, broken] of LAMPS) {
    const x = c * T;
    const y = r * T;
    const post = lit(scene.add.sprite(x, y, "rouille-lamp").setOrigin(0.5, 1).setDepth(y));
    if (broken) post.play("rouille-lamp-sputter");
    scene.add
      .image(x, y - 1, "blob-shadow")
      .setScale(0.3, 0.25)
      .setDepth(3);
    room.addSolid(x - 3, y - 3, 6, 6);
    const lamp: Lamp = { light: null, glow: null, broken, seed: rnd.frac() * 100 };
    if (webgl) {
      lamp.light = scene.lights.addLight(
        x + 3,
        y - 22,
        LAMP.radius,
        LAMP.color,
        LAMP.intensity,
        60,
      );
      lamp.glow = scene.add.pointlight(x + 3, y - 40, 0xffb050, 16, 0.35, 0.1).setDepth(y + 1);
    }
    lamps.push(lamp);
    // moths and drizzle in the lamp's cone
    scene.add
      .particles(x + 3, y - 34, "fx", {
        frame: 0,
        frequency: 420,
        lifespan: { min: 600, max: 1200 },
        speedX: { min: -12, max: 12 },
        speedY: { min: -6, max: 20 },
        scale: 0.5,
        alpha: { start: 0.8, end: 0 },
        tint: 0xffd080,
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(y + 2);
  }

  // --- Ambient life -----------------------------------------------------------
  // greasy motes hanging in the air
  lit(
    scene.add
      .particles(0, 0, "fx", {
        frame: 2,
        emitZone: {
          type: "random",
          source: floor,
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 110,
        lifespan: { min: 4000, max: 8000 },
        speedX: { min: -8, max: 4 },
        speedY: { min: -6, max: 3 },
        scale: { min: 0.5, max: 1 },
        alpha: { values: [0, 0.7, 0.5, 0], interpolation: "linear" },
        tint: [0xffd8a0, 0xc8b8a0, 0xa0f0e0],
        advance: 6000,
      })
      .setDepth(8_000),
  );
  // oil bubbles rising in the basins, glints on the sea
  for (const rc of waterRects)
    scene.add
      .particles(0, 0, "rouille-fx", {
        frame: RFX.bubble,
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Rectangle(rc.x + 4, rc.y + 18, rc.width - 8, rc.height - 20),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 900 - rc.width,
        lifespan: 800,
        scale: { start: 0.4, end: 1 },
        alpha: { start: 0.8, end: 0 },
      })
      .setDepth(0.95);
  scene.add
    .particles(0, 0, "rouille-fx", {
      frame: RFX.glint,
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Rectangle(0, 8, W, SEA_ROWS * T - 12),
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      frequency: 160,
      lifespan: 700,
      alpha: { values: [0, 1, 0], interpolation: "linear" },
    })
    .setDepth(0.95);
  // steam breathing out of drains and manholes
  const drains = [...room.cellsWith(RTILE.drain), ...room.cellsWith(RTILE.manhole)];
  for (const [x, y] of drains)
    scene.add
      .particles(x, y, "rouille-fx", {
        frame: RFX.steam,
        frequency: 340,
        lifespan: 1500,
        speedY: { min: -16, max: -6 },
        speedX: { min: -6, max: 6 },
        scale: { start: 0.3, end: 1.3 },
        alpha: { start: 0.3, end: 0 },
      })
      .setDepth(y + 30);
  // the tipped drum drips, the crane hook drips
  scene.add
    .particles(tipped[1] * T + 6, tipped[2] * T - 2, "rouille-fx", {
      frame: RFX.oilDrop,
      frequency: 700,
      lifespan: 300,
      speedX: { min: 10, max: 20 },
      gravityY: 200,
    })
    .setDepth(tipped[2] * T + 1);
  // sparks from the junction box
  scene.add
    .particles(junction.x + 18, junction.y - 22, "rouille-fx", {
      frame: RFX.spark,
      frequency: 1300,
      quantity: 3,
      lifespan: 300,
      speed: { min: 30, max: 70 },
      gravityY: 220,
      scale: { start: 0.6, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    })
    .setDepth(junction.depth + 1);
  // the cable buzzes where it enters the wall
  if (webgl) {
    const end = CABLE[CABLE.length - 1]!;
    const g = scene.add.pointlight(end[0] * T - 6, end[1] * T, 0xffa040, 18, 0.25, 0.1).setDepth(2);
    scene.tweens.add({
      targets: g,
      intensity: 0.08,
      duration: 90,
      yoyo: true,
      repeat: -1,
      repeatDelay: 700,
    });
  }

  // gulls, waiting on the bollards
  const gulls = GULLS.map(([x, y]) => ({
    s: lit(
      scene.add
        .sprite(x, y, "rouille-gull")
        .setDepth(y + 20)
        .play({ key: "rouille-gull-idle", startFrame: rnd.between(0, 3) }),
    ),
    home: [x, y] as [number, number],
    away: 0,
  }));

  // greasy fog over the docks, thicker as the trap gets stronger
  const state: Harbour = { water, waterRects, fogLevel: 0.25, drains, gulls };
  harbourSky(scene, W, H, webgl, state);

  // rust holes in the walls let the Faille's glow through
  if (webgl)
    for (const f of room.faceRuns) {
      if (f.v !== 3) continue;
      const g = scene.add
        .pointlight(f.c * T + 15, f.r * T + 15, 0x5840ff, 12, 0.2, 0.12)
        .setDepth(f.r * T + 40);
      scene.tweens.add({ targets: g, intensity: 0.07, duration: 1700, yoyo: true, repeat: -1 });
    }

  const update = (time: number, delta: number): void => {
    for (const l of lamps) {
      const n = Math.sin(time * 0.013 + l.seed) * 0.5 + Math.sin(time * 0.041 + l.seed * 3) * 0.5;
      // the broken lamp cuts out now and then
      const off =
        l.broken && Math.sin(time * 0.0031 + l.seed) > 0.55 && Math.sin(time * 0.05) > -0.2;
      const k = off ? 0.08 : 0.94 + n * 0.06;
      l.light?.setIntensity(LAMP.intensity * k);
      if (l.glow) l.glow.intensity = 0.35 * k;
    }
    for (const p of pulses) {
      p.t = (p.t + delta * 0.00012) % 1;
      const at = path.getPointAt(p.t);
      p.img.setPosition(at.x, at.y).setAlpha(0.5 + 0.5 * Math.sin(time * 0.01 + p.t * 20));
    }
  };

  return {
    solids: room.solids,
    width: W,
    height: H,
    floor,
    seedPos: SEED_POS,
    zones: [],
    isOpen: (x, y) => room.isOpen(x, y) && !waterRects.some((rc) => rc.contains(x, y)),
    update,
  };
}

// -----------------------------------------------------------------------------
// The trap: oil splashes on the screen and a greasy fog
// -----------------------------------------------------------------------------

// Time between two geysers, from discreet (trap 0.25) to permanent (1)
const GEYSER_EVERY = { discreet: 9000, full: 3600 };
/** Geysers burst from a drain or manhole near Constantine, when there is one this close. */
const DRAIN_REACH = 110;
/** A gull flies off when Constantine comes this close, and comes back after a while. */
const GULL_SCARE = 56;

function createTrap(f: Faille): Trap {
  const h = harbour;
  const scene = f.scene;
  if (h) scene.physics.add.collider(f.player, h.water);
  let next = f.time.now + 5000;
  f.bus.on(FAILLE_EVENTS.ROOM, () => {
    next = f.time.now + 5000;
  });

  return {
    update(time) {
      updateOil(f, time);
      if (!h) return;
      h.fogLevel = f.trapLevel;
      // water stops the monsters (the tug floats) and the companions (Ondine swims)
      const walkers = f.enemies().filter((e) => e.kind !== "remorqueur");
      scene.physics.collide(walkers, h.water, (e) => {
        (e as unknown as { bumpedAt: number }).bumpedAt = time;
      });
      scene.physics.collide(
        f.companions().filter((c) => c.def.id !== "ondine"),
        h.water,
      );

      if (time > next && f.wave > 0) {
        const k = (f.trapLevel - 0.25) / 0.75;
        next =
          time +
          Phaser.Math.Linear(GEYSER_EVERY.discreet, GEYSER_EVERY.full, k) *
            Phaser.Math.FloatBetween(0.8, 1.2);
        const p = f.player;
        const near = h.drains.filter(
          ([x, y]) => Phaser.Math.Distance.Between(x, y, p.x, p.y) < DRAIN_REACH,
        );
        const drain = near.length ? Phaser.Utils.Array.GetRandom(near) : undefined;
        let x = drain?.[0] ?? p.x + Phaser.Math.Between(-40, 40);
        let y = drain?.[1] ?? p.y + 10 + Phaser.Math.Between(-30, 30);
        if (!f.arena.isOpen(x, y)) {
          x = p.x;
          y = p.y + 10;
        }
        oilGeyser(f, x, y, 18 + 10 * f.trapLevel);
      }

      for (const g of h.gulls) {
        const p = f.player;
        if (!g.away && Phaser.Math.Distance.Between(g.s.x, g.s.y, p.x, p.y) < GULL_SCARE) {
          g.away = time + Phaser.Math.Between(9000, 14000);
          g.s.play("rouille-gull-fly").setFlipX(p.x > g.s.x);
          scene.tweens.add({
            targets: g.s,
            x: g.s.x + (p.x > g.s.x ? -260 : 260),
            y: -20,
            duration: 2200,
            ease: "Quad.easeIn",
          });
        } else if (g.away && time > g.away && !scene.tweens.isTweening(g.s)) {
          g.away = 0;
          const [hx, hy] = g.home;
          g.s.setPosition(hx + 200, -20).setFlipX(true);
          scene.tweens.add({
            targets: g.s,
            x: hx,
            y: hy,
            duration: 2400,
            ease: "Quad.easeOut",
            onComplete: () => g.s.play("rouille-gull-idle"),
          });
        }
      }
    },
  };
}

function harbourSky(scene: Phaser.Scene, w: number, h: number, webgl: boolean, state: Harbour) {
  harbour = state;
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    if (harbour === state) harbour = null;
  });
  if (webgl)
    scene.add
      .shader(
        {
          name: "GreasyFog",
          fragmentSource: FOG_FRAG,
          initialUniforms: { uSize: [w, h] },
          setupUniforms: (set: SetUniform) => {
            set("uTime", scene.game.loop.getDuration());
            set("uAlpha", 0.14 + state.fogLevel * 0.26);
          },
        },
        0,
        0,
        w,
        h,
      )
      .setOrigin(0)
      .setDepth(8_800);
}

export const ROUILLE: LevelTerritoryDef = {
  kind: "level",
  ambient: 0x8488ab,
  camera: { bloom: 0.5, vignette: 0.26 },
  anims: [
    ["rouilleux-move", "rouilleux", [0, 1, 2, 3], 8, -1],
    // aim, boom (the shell leaves), smoke, recover
    ["rouilleux-fire", "rouilleux", [4, 5, 6, 7], 10, 0],
    ["pince-move", "pince", [0, 1, 2, 3], 10, -1],
    ["pince-snap", "pince", [4, 5], 8, 0],
    ["pince-grab", "pince", [6, 7], 5, -1],
    ["remorqueur-move", "remorqueur", [0, 1, 2, 3], 6, -1],
    ["remorqueur-aim", "remorqueur", [4, 5], 6, -1],
    ["remorqueur-fire", "remorqueur", [6], 1, 0],
    ["remorqueur-horn", "remorqueur", [7, 8], 8, -1],
    ["chaudiere-move", "chaudiere", [0, 1, 2, 3], 5, -1],
    ["chaudiere-vent", "chaudiere", [4, 5], 8, -1],
    ["chaudiere-stomp", "chaudiere", [6, 7, 7], 6, 0],
    ["ondine-idle", "ondine", [0, 1, 2, 3], 3, -1],
    ["ondine-run", "ondine", [4, 5, 6, 7], 12, -1],
    ["ondine-slide", "ondine", [8, 9], 8, -1],
    ["ondine-spray", "ondine", [10, 11, 12, 11, 12], 12, 0],
    ["rouille-crane", "rouille-crane", [0, 1], 0.8, -1],
    ["rouille-lighthouse", "rouille-lighthouse", [0, 1, 0, 0], 2.4, -1],
    ["rouille-junction", "rouille-junction", [0, 0, 0, 1, 0, 1], 6, -1],
    ["rouille-lamp-sputter", "rouille-lamp", [0, 1, 0, 0, 1, 1], 6, -1],
    ["rouille-gull-idle", "rouille-gull", [0, 0, 1, 0, 0, 0], 2, -1],
    ["rouille-gull-fly", "rouille-gull", [2, 3], 8, -1],
    ["rouille-geyser", "rouille-geyser", [1, 2, 2, 3, 4], 12, 0],
    ["rouille-wave", "rouille-wave", [0, 1], 8, -1],
  ],
  voidColor: 0x0a0c21,
  floorSheet: "rouille-floor",
  floorFrames: FLOOR_FRAMES,
  wallSheet: "rouille-walls",
  prison: { build: tarCage },
  sky(scene, w, h, webgl) {
    harbourSky(scene, w, h, webgl, {
      water: scene.physics.add.staticGroup(),
      waterRects: [],
      fogLevel: 0.25,
      drains: [],
      gulls: [],
    });
  },
  pieces: [
    dais("rouille-dais"),
    {
      id: "basin",
      roles: ["combat", "elite", "coeur"],
      required: ["coeur"],
      max: 4,
      stamp: [".....", ".~~~.", ".~~~.", "....."],
      build(scene, at) {
        if (!harbour) throw new Error("Missing harbour");
        const rc = new Phaser.Geom.Rectangle(at.x + T, at.y + T, 3 * T, 2 * T);
        harbour.waterRects.push(rc);
        harbour.water.add(scene.add.zone(rc.centerX, rc.centerY + 6, rc.width, rc.height - 4));
        for (let c = 0; c < 3; c++) {
          const x = rc.left + c * T;
          for (let r = 0; r < 2; r++)
            scene.add
              .image(x, rc.top + r * T, "rouille-floor", RTILE.water + ((r + c) % 2))
              .setOrigin(0)
              .setDepth(0.5);
          lit(
            scene.add
              .image(x, rc.top, "rouille-quay", RQUAY.face + c)
              .setOrigin(0)
              .setDepth(0.7),
          );
          lit(
            scene.add.image(x, rc.bottom, "rouille-floor", RTILE.plank).setOrigin(0).setDepth(0.7),
          );
        }
        return {};
      },
    },
  ],
  dress(scene, room, ctx) {
    if (!harbour) throw new Error("Missing harbour");
    const lights: Phaser.GameObjects.Light[] = [];
    const props = [
      RPROP.bollard,
      RPROP.drum,
      RPROP.crate,
      RPROP.tyres,
      RPROP.anchor,
      RPROP.fishCrate,
    ];
    for (const [i, { x, y }] of edgeSites(room, ctx).entries()) {
      if (i < 2) {
        lit(
          scene.add
            .sprite(x, y, "rouille-lamp")
            .setOrigin(0.5, 1)
            .setDepth(y)
            .play("rouille-lamp-sputter"),
        );
        if (ctx.webgl)
          lights.push(scene.lights.addLight(x, y - 30, LAMP.radius, LAMP.color, LAMP.intensity));
      } else if (i % 4 === 2) {
        lit(scene.add.image(x, y, "rouille-floor", RTILE.drain).setDepth(1));
        harbour.drains.push([x, y]);
      } else edgeProp(scene, x, y, "rouille-props", ctx.rnd.pick(props));
    }
    return { lights };
  },
  createTrap,
  family: {
    base: "rouilleux",
    second: "pince",
    mini: "remorqueur",
    champion: "chaudiere",
  },
};
