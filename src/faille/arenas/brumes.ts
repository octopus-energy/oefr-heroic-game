import Phaser from "phaser";
import { isWebGL, lit } from "../../fx/render";
import { FX, TILE_SIZE as T } from "../../sprites";
import { METHIS_ANIMS } from "../companions/methis";
import { GAZ_ANIMS } from "../enemies/gaz";
import { FAILLE_EVENTS, type AnimDef, type Arena, type Faille, type Trap } from "../types";
import type { LevelTerritoryDef } from "../level/types";
import { dais, edgeProp, edgeSites } from "./dressing";
import { tarCage } from "./goudron";
import { buildRoom } from "./room";

// Plaines Brumeuses (Gaz): the old football ground of the plains, overrun by
// the Pouffeurs. Wilted grass and wheat, dry cracked earth breathing gas, a
// burst pipeline with leaking valves, broken fences, the rusty floodlights and
// seats of the stade des Plaines. Outdoors: grass embankments for walls, a
// sickly grey-green sky for light, drifting fog banks.
//
// The trap: gas clouds well up from the vents and valves and drift with the
// wind. Walking into one reverses Constantine's movement keys for 3 s.
//
//   # embankment (cap)   f face, 2 tiles tall   s face, 1 tile   . floor
const MAP = [
  "############################",
  "#ffffffffffffffffffffffffff#",
  "#ffffffffffffffffffffffffff#",
  "#..........................#",
  "#..........................#",
  "#...................##.....#",
  "#.....###...........##.....#",
  "#.....sss...........ss.....#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#..........................#",
  "#...................###....#",
  "#...####............sss....#",
  "#...ssss...................#",
  "#..........................#",
  "#..........................#",
  "############################",
];

// Frame indexes (scripts/sprites/brumes.mjs)
const FLOOR = {
  grass: 0,
  grassB: 1,
  grassC: 2,
  earth: 3,
  cracked: 4,
  vent: 5,
  stain: 6,
  slab: 7,
} as const;
const PROP = {
  fence: 0,
  fenceBroken: 1,
  valve: 2,
  hay: 3,
  bush: 4,
  rock: 5,
  scarecrow: 6,
  sign: 7,
  cylinder: 8,
  seats: 9,
} as const;
const PIPE = { straight: 0, flange: 1, valve: 2, burst: 3 } as const;
const WEED = { wheat: 0, grass: 3, thistle: 6 } as const;

const BRUMES_ANIMS: AnimDef[] = [
  ["brumes-wheat", "brumes-weeds", [0, 1, 2, 1], 3, -1],
  ["brumes-grass", "brumes-weeds", [3, 4, 5, 4], 3, -1],
  ["brumes-pylon", "brumes-pylon", [0, 0, 0, 1, 0, 1, 0, 0], 6, -1],
  ["brumes-cloud", "brumes-cloud", [0, 1, 2, 3], 3, -1],
  ["brumes-swirl", "brumes-swirl", [0, 1, 2, 3], 10, -1],
];

/** Where the Graine-Lumière stands: the centre spot of the old pitch. */
const SEED_POS = { x: 14 * T, y: 10 * T };

/** Props: sheet frame, tile column / row of the feet, solid footprint [w, h] (0 = walk through). */
const PROPS: [frame: number, c: number, r: number, w: number][] = [
  [PROP.fence, 8.6, 4.0, 28],
  [PROP.fenceBroken, 9.6, 4.1, 0],
  [PROP.seats, 12.6, 3.95, 28],
  [PROP.seats, 15.4, 3.95, 28],
  [PROP.valve, 17.6, 3.9, 14],
  [PROP.fence, 23.0, 4.0, 28],
  [PROP.fenceBroken, 24.0, 4.1, 0],
  [PROP.cylinder, 25.8, 4.3, 14],
  [PROP.cylinder, 26.4, 4.8, 14],
  [PROP.hay, 2.0, 16.5, 22],
  [PROP.hay, 3.2, 16.75, 22],
  [PROP.hay, 25.2, 8.6, 22],
  [PROP.scarecrow, 23.4, 14.8, 8],
  [PROP.sign, 9.2, 16.75, 24],
  [PROP.bush, 11.6, 16.6, 0],
  [PROP.bush, 1.6, 8.4, 0],
  [PROP.bush, 26.3, 12.4, 0],
  [PROP.rock, 17.4, 16.4, 20],
  [PROP.rock, 4.4, 10.2, 20],
  [PROP.valve, 2.0, 12.2, 14],
  [PROP.fence, 19.2, 16.8, 28],
  [PROP.fenceBroken, 20.2, 16.9, 0],
];

/** The pipeline lying across the east of the field: [frame, column], feet row. */
const PIPELINE: [frame: number, c: number][] = [
  [PIPE.burst, 22.5],
  [PIPE.straight, 23.5],
  [PIPE.valve, 24.5],
  [PIPE.flange, 25.5],
  [PIPE.straight, 26.5],
];
const PIPELINE_ROW = 10.8;

/** Floodlights of the stade des Plaines, one dead lamp each: column, row of the feet. */
const PYLONS: [c: number, r: number][] = [
  [1.7, 5.2],
  [26.2, 15.6],
];

// Sickly sky: ambient colour, the diffuse light from the north-west, fog strength
const SKY = { ambient: 0x788470, color: 0xcfe0b4, intensity: 0.5, offset: { x: -260, y: -320 } };
const FOG_ALPHA = 0.36;

/** Offsets checked around a point for it to count as open floor. */
const OPEN_PAD: [number, number][] = [
  [0, 0],
  [-11, 0],
  [11, 0],
  [-11, 10],
  [11, 10],
  [0, -12],
];

/** Points where the trap's gas wells up (vents, valves, the burst pipe), set by the arena. */
let gasSources: [number, number][] = [];

// ---------------------------------------------------------------------------
// Fog banks: slow green-yellow mist drifting with the wind (WebGL only)
// ---------------------------------------------------------------------------

const FOG_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float uTime;
uniform float uAlpha;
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
    vec2 p = px / 140.0;
    float n = fbm(p * vec2(0.6, 1.7) + vec2(uTime * 0.03, uTime * 0.004));
    float n2 = fbm(p * 1.9 + vec2(uTime * 0.05, -uTime * 0.01));
    float f = smoothstep(0.42, 0.9, n * 0.6 + n2 * 0.5);
    // long banks lying across the plain
    float bank = 0.5 + 0.5 * sin(px.y / 70.0 + n * 3.0 + uTime * 0.04);
    f *= 0.45 + 0.55 * bank;
    vec3 c = mix(vec3(0.55, 0.66, 0.32), vec3(0.86, 0.88, 0.55), n2);
    float a = f * uAlpha;
    gl_FragColor = vec4(c * a, a);
}
`;

function addPlainsFog(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Shader {
  return scene.add
    .shader(
      {
        name: "PlainsFog",
        fragmentSource: FOG_FRAG,
        initialUniforms: { uAlpha: FOG_ALPHA, uSize: [w, h] },
        setupUniforms: (set: (name: string, value: unknown) => void) =>
          set("uTime", scene.game.loop.getDuration()),
      },
      0,
      0,
      w,
      h,
    )
    .setOrigin(0);
}

const zone = (source: Phaser.Geom.Rectangle | Phaser.Geom.Ellipse) =>
  ({
    type: "random",
    source,
  }) as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig;

// ---------------------------------------------------------------------------
// The room
// ---------------------------------------------------------------------------

export function buildBrumesArena(scene: Phaser.Scene): Arena {
  const webgl = isWebGL(scene);
  const rnd = new Phaser.Math.RandomDataGenerator(["plaines-brumeuses"]);
  const room = buildRoom(scene, {
    map: MAP,
    rnd,
    floorSheet: BRUMES.floorSheet,
    floorFrames: BRUMES.floorFrames,
    wallSheet: BRUMES.wallSheet,
  });
  const W = room.width;
  const H = room.height;
  const floor = room.floor;
  const vents = room.cellsWith(FLOOR.vent);

  // the stadium's concrete walkway along the north stand
  for (let c = 11; c <= 17; c++)
    lit(
      scene.add
        .image(c * T, 3 * T, "brumes-floor", FLOOR.slab)
        .setOrigin(0)
        .setDepth(0.5),
    );

  // --- The old pitch: worn chalk lines -----------------------------------------
  const chalk = lit(scene.add.graphics().setDepth(1.2));
  const dash = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.ceil(Phaser.Math.Distance.Between(x0, y0, x1, y1) / 10);
    for (let i = 0; i < n; i++) {
      if (rnd.frac() < 0.3) continue; // worn away
      const t0 = i / n;
      const t1 = (i + 0.8) / n;
      chalk.lineBetween(
        Phaser.Math.Linear(x0, x1, t0),
        Phaser.Math.Linear(y0, y1, t0),
        Phaser.Math.Linear(x0, x1, t1),
        Phaser.Math.Linear(y0, y1, t1),
      );
    }
  };
  chalk.lineStyle(2, 0xe8eedc, 0.3);
  dash(SEED_POS.x, floor.top + 40, SEED_POS.x, floor.bottom - 6);
  for (let i = 0; i < 28; i++) {
    if (rnd.frac() < 0.3) continue;
    const a0 = (i / 28) * Math.PI * 2;
    const a1 = a0 + ((Math.PI * 2) / 28) * 0.75;
    chalk
      .beginPath()
      .arc(SEED_POS.x, SEED_POS.y + 6, 78, a0, a1)
      .strokePath();
  }
  // penalty boxes against the side embankments
  for (const side of [-1, 1]) {
    const x = side < 0 ? floor.left : floor.right;
    const inner = x - side * 3.2 * T;
    dash(x, 7.5 * T, inner, 7.5 * T);
    dash(inner, 7.5 * T, inner, 12.5 * T);
    dash(inner, 12.5 * T, x, 12.5 * T);
  }

  // --- Dais of the Graine-Lumière ---------------------------------------------
  lit(
    scene.add
      .image(SEED_POS.x, SEED_POS.y + 2, "dais")
      .setOrigin(0.5, 0.62)
      .setDepth(2),
  );

  // --- Props --------------------------------------------------------------------
  const leaks: [number, number][] = [];
  for (const [frame, c, r, w] of PROPS) {
    const x = c * T;
    const y = r * T;
    lit(
      scene.add
        .image(x, y, "brumes-props", frame)
        .setOrigin(0.5, 42 / 48)
        .setDepth(y)
        .setFlipX(frame !== PROP.sign && rnd.frac() < 0.4),
    );
    scene.add
      .image(x, y - 1, "blob-shadow")
      .setScale(w ? Math.max(0.5, w / 30) : 0.5, 0.5)
      .setDepth(3);
    if (w) room.addSolid(x, y - 4, w, 10);
    if (frame === PROP.valve) leaks.push([x + 5, y - 8]);
  }

  // the burst pipeline, a solid run across the east of the field
  for (const [frame, c] of PIPELINE) {
    lit(
      scene.add
        .image(c * T, PIPELINE_ROW * T, "brumes-pipe", frame)
        .setOrigin(0.5, 27 / 32)
        .setFlipX(frame === PIPE.burst)
        .setDepth(PIPELINE_ROW * T),
    );
    if (frame === PIPE.burst) leaks.push([c * T - 10, PIPELINE_ROW * T - 12]);
  }
  const pipeLeft = (PIPELINE[0]![1] - 0.3) * T;
  const pipeRight = floor.right;
  room.addSolid((pipeLeft + pipeRight) / 2, PIPELINE_ROW * T - 6, pipeRight - pipeLeft, 12);
  scene.add
    .image((pipeLeft + pipeRight) / 2, PIPELINE_ROW * T - 1, "blob-shadow")
    .setScale((pipeRight - pipeLeft) / 30, 0.4)
    .setDepth(3);

  // the floodlights: lattice masts with sickly lamps flickering
  const lamps: Phaser.GameObjects.PointLight[] = [];
  for (const [c, r] of PYLONS) {
    const x = c * T;
    const y = r * T;
    lit(
      scene.add
        .sprite(x, y, "brumes-pylon")
        .setOrigin(0.5, 94 / 96)
        .setDepth(y)
        .play({ key: "brumes-pylon", startFrame: rnd.between(0, 7) }),
    );
    scene.add
      .image(x, y - 1, "blob-shadow")
      .setScale(0.6, 0.45)
      .setDepth(3);
    room.addSolid(x, y - 4, 12, 8);
    if (webgl) {
      lamps.push(scene.add.pointlight(x, y - 78, 0xe8ff90, 30, 0.22, 0.08).setDepth(y + 1));
      scene.lights.addLight(x, y - 40, 150, 0xd8f070, 0.6, 40);
    }
  }

  // the broken goal of the north end, its posts solid
  const gx = 4.6 * T;
  const gy = 4.6 * T;
  lit(
    scene.add
      .image(gx, gy, "brumes-goal")
      .setOrigin(0.5, 42 / 48)
      .setDepth(gy),
  );
  for (const dx of [-27, 25]) room.addSolid(gx + dx, gy - 4, 6, 8);

  // tall wilted wheat and grass, thick along the edges, swaying
  for (let i = 0; i < 70; i++) {
    const edge = rnd.frac() < 0.75;
    const x = edge
      ? rnd.frac() < 0.5
        ? rnd.realInRange(floor.left + 4, floor.left + 70)
        : rnd.realInRange(floor.right - 70, floor.right - 4)
      : rnd.realInRange(floor.left + 8, floor.right - 8);
    const y = rnd.realInRange(floor.top + 18, floor.bottom - 2);
    if (!room.isOpen(x, y) || Phaser.Math.Distance.Between(x, y, SEED_POS.x, SEED_POS.y) < 90)
      continue;
    const kind = rnd.frac();
    const w = lit(
      scene.add
        .sprite(x, y, "brumes-weeds", WEED.thistle)
        .setOrigin(0.5, 1)
        .setDepth(y)
        .setFlipX(rnd.frac() < 0.5),
    );
    if (kind < 0.45) w.play({ key: "brumes-wheat", startFrame: rnd.between(0, 3) });
    else if (kind < 0.9) w.play({ key: "brumes-grass", startFrame: rnd.between(0, 3) });
  }

  // --- Ambient life ---------------------------------------------------------------
  // spores and pollen drifting on the wind
  lit(
    scene.add
      .particles(0, 0, "fx", {
        frame: FX.dust,
        emitZone: zone(floor),
        frequency: 80,
        lifespan: { min: 4000, max: 8000 },
        speedX: { min: 6, max: 18 },
        speedY: { min: -6, max: 4 },
        scale: { min: 0.5, max: 1 },
        alpha: { values: [0, 0.8, 0.6, 0], interpolation: "linear" },
        tint: [0xe8f0a0, 0xc8e05a, 0xffffff],
        advance: 6000,
      })
      .setDepth(8_000),
  );
  // dry wheat bits and leaves blown across
  scene.add
    .particles(0, 0, "fx", {
      frame: FX.leaf,
      emitZone: zone(new Phaser.Geom.Rectangle(floor.left - 40, floor.top, 40, floor.height)),
      frequency: 900,
      lifespan: 9000,
      speedX: { min: 40, max: 70 },
      speedY: { min: -6, max: 10 },
      rotate: { start: 0, end: 720 },
      tint: [0xc9b66c, 0x9a8746],
      alpha: { values: [0, 1, 1, 0], interpolation: "linear" },
      advance: 9000,
    })
    .setDepth(8_100);
  // flies buzzing over the hay bales
  for (const [x, y] of [
    [2.6 * T, 16 * T],
    [25.2 * T, 8 * T],
  ] as const)
    scene.add
      .particles(x, y - 14, "fx", {
        frame: FX.dust,
        emitZone: zone(new Phaser.Geom.Ellipse(0, 0, 26, 12)),
        frequency: 300,
        lifespan: 900,
        speed: { min: 20, max: 50 },
        tint: 0x20180c,
        scale: 0.7,
      })
      .setDepth(y + 10);

  // gas breathing out of the vents and the leaks, a toxic glow on each
  gasSources = [...vents, ...leaks];
  for (const [x, y] of gasSources) {
    scene.add
      .particles(x, y, "fx", {
        frame: FX.gas,
        frequency: 340,
        lifespan: 1700,
        speedY: { min: -16, max: -6 },
        speedX: { min: 2, max: 10 },
        scale: { start: 0.4, end: 1.6 },
        alpha: { start: 0.45, end: 0 },
      })
      .setDepth(y + 40);
    if (webgl) {
      const g = scene.add.pointlight(x, y, 0xc8e05a, 16, 0.14, 0.12).setDepth(y + 1);
      scene.tweens.add({
        targets: g,
        intensity: 0.05,
        duration: 1300 + rnd.between(0, 900),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  if (webgl) addPlainsFog(scene, W, H).setDepth(8_800);

  // the sky: one wide light from the north-west, riding with the camera
  const sky = webgl ? scene.lights.addLight(0, 0, 2400, SKY.color, SKY.intensity, 600) : null;
  const cam = scene.cameras.main;

  const update = (time: number): void => {
    sky?.setPosition(cam.midPoint.x + SKY.offset.x, cam.midPoint.y + SKY.offset.y);
    lamps.forEach((l, i) => {
      const n = Math.sin(time * 0.02 + i * 3) + Math.sin(time * 0.053 + i);
      l.intensity = n > 1.4 ? 0.06 : 0.22;
    });
  };

  return {
    solids: room.solids,
    width: W,
    height: H,
    floor,
    seedPos: SEED_POS,
    zones: [],
    // padded: a monster's whole body must fit, the field is full of fences and props
    isOpen: (x, y) => OPEN_PAD.every(([dx, dy]) => room.isOpen(x + dx, y + dy)),
    update,
  };
}

// ---------------------------------------------------------------------------
// The trap: drifting gas clouds that reverse the controls
// ---------------------------------------------------------------------------

/** Cloud counts, sizes and timing, scaled by the trap level (0.25 → 1). */
const CLOUD = {
  max: (lvl: number) => Math.round(1 + lvl * 4),
  every: (lvl: number) => 11_000 - lvl * 6000,
  radius: (lvl: number) => 26 + lvl * 18,
  life: [14_000, 20_000] as const,
  speed: [10, 24] as const,
  /** The cloud condenses over its source first: shown, harmless. */
  formMs: 1500,
  fadeMs: 1500,
  invertMs: 3000,
  tint: 0xd8f070,
};

interface Cloud {
  x: number;
  y: number;
  v: Phaser.Math.Vector2;
  r: number;
  born: number;
  until: number;
  parts: Phaser.GameObjects.Sprite[];
  ground: Phaser.GameObjects.Image;
  gone: boolean;
}

class GasTrap implements Trap {
  private clouds: Cloud[] = [];
  private nextCloud: number;
  private nextTouch = 0;
  private invertEnd = 0;
  private warned = false;
  private readonly icon: Phaser.GameObjects.Sprite;
  private readonly wisps: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly f: Faille) {
    const scene = f.scene;
    this.nextCloud = f.time.now + 4000;
    f.bus.on(FAILLE_EVENTS.ROOM, () => {
      this.nextCloud = f.time.now + 4000;
    });
    f.bus.on(FAILLE_EVENTS.ROOM_CLEARED, () => {
      for (const c of this.clouds) if (!c.gone) this.remove(c);
      this.clouds = [];
      this.updateDaze(this.invertEnd);
    });
    this.icon = scene.add
      .sprite(0, 0, "brumes-swirl")
      .play("brumes-swirl")
      .setDepth(10_000)
      .setVisible(false);
    this.wisps = scene.add
      .particles(0, 0, "fx", {
        frame: FX.gas,
        emitting: false,
        lifespan: 1400,
        speed: { min: 4, max: 14 },
        scale: { start: 0.8, end: 2 },
        alpha: { start: 0.35, end: 0 },
        tint: CLOUD.tint,
      })
      .setDepth(8_590);
  }

  update(time: number, delta: number): void {
    const f = this.f;
    const lvl = f.trapLevel;
    const live = this.clouds.filter((c) => !c.gone).length;
    if (time > this.nextCloud && live < CLOUD.max(lvl)) {
      this.nextCloud = time + CLOUD.every(lvl) * Phaser.Math.FloatBetween(0.7, 1.2);
      this.spawn(time, lvl);
    }
    // the wind turns slowly across the plain
    const wind = Math.sin(time * 0.00007) * Math.PI + Math.sin(time * 0.00023) * 0.6;
    const b = f.arena.floor;
    const p = f.player;
    const feetX = p.x;
    const feetY = p.y + 10;
    for (const c of this.clouds) {
      if (c.gone) continue;
      const age = time - c.born;
      const left = c.until - time;
      const formed = Phaser.Math.Clamp(age / CLOUD.formMs, 0, 1);
      const fade = Phaser.Math.Clamp(left / CLOUD.fadeMs, 0, 1);
      if (formed >= 1) {
        const speed = c.v.length() || CLOUD.speed[0];
        c.v.lerp(new Phaser.Math.Vector2(Math.cos(wind), Math.sin(wind) * 0.6).scale(speed), 0.01);
        c.x += (c.v.x * delta) / 1000;
        c.y += (c.v.y * delta) / 1000;
        if (c.x < b.left + c.r * 0.5 || c.x > b.right - c.r * 0.5) c.v.x *= -1;
        if (c.y < b.top + c.r * 0.4 || c.y > b.bottom - c.r * 0.3) c.v.y *= -1;
        c.x = Phaser.Math.Clamp(c.x, b.left + c.r * 0.4, b.right - c.r * 0.4);
        c.y = Phaser.Math.Clamp(c.y, b.top + c.r * 0.3, b.bottom - c.r * 0.2);
      }
      const scale = (c.r / 30) * (0.35 + 0.65 * formed);
      const alpha = (f.reduceEffects ? 0.32 : 0.45) * Math.min(formed * 1.4, 1) * fade;
      c.parts.forEach((s, i) => {
        const a = time * 0.0004 * (i % 2 ? 1 : -1) + (i / c.parts.length) * Math.PI * 2;
        s.setPosition(c.x + Math.cos(a) * c.r * 0.35, c.y - 14 + Math.sin(a) * c.r * 0.18);
        s.setScale(scale * (1 + 0.06 * Math.sin(time * 0.002 + i))).setAlpha(alpha);
      });
      c.ground.setPosition(c.x, c.y).setScale((c.r * 2) / 32, ((c.r * 1.2) / 16) * 0.75);
      c.ground.setAlpha(0.45 * Math.max(formed, 0.3) * fade);
      if (Math.random() < delta / 400)
        this.wisps.explode(1, c.x + Phaser.Math.Between(-c.r, c.r) * 0.6, c.y - 10);
      if (left <= 0) this.remove(c);

      // inside the cloud (and once it has formed): the controls reverse
      const dx = (feetX - c.x) / c.r;
      const dy = (feetY - c.y) / (c.r * 0.6);
      if (formed >= 1 && fade > 0.3 && dx * dx + dy * dy < 1 && time > this.nextTouch)
        this.daze(time);
    }
    this.clouds = this.clouds.filter((c) => !c.gone);
    this.updateDaze(time);
  }

  private spawn(time: number, lvl: number): void {
    const f = this.f;
    const p = f.player;
    // a source away from Constantine: the gas never appears on top of him
    const sources = gasSources.filter(([x, y]) => f.arena.floor.contains(x, y));
    const far = sources.filter(([x, y]) => Phaser.Math.Distance.Between(x, y, p.x, p.y) > 110);
    const [x, y] = Phaser.Utils.Array.GetRandom(far.length ? far : sources) ?? [
      f.arena.floor.centerX,
      f.arena.floor.top + 40,
    ];
    const scene = f.scene;
    const r = CLOUD.radius(lvl) * Phaser.Math.FloatBetween(0.85, 1.15);
    const parts = [0, 1, 2].map((i) =>
      scene.add
        .sprite(x, y, "brumes-cloud")
        .play({ key: "brumes-cloud", startFrame: i })
        .setDepth(8_600 + i)
        .setFlipX(i === 1)
        .setAlpha(0),
    );
    // its footprint on the ground: the clear look of where not to walk
    const ground = scene.add
      .image(x, y, "blob-shadow")
      .setTint(0xb8d040)
      .setTintMode(Phaser.TintModes.FILL)
      .setDepth(2.2)
      .setAlpha(0);
    const a = Math.random() * Math.PI * 2;
    const speed = Phaser.Math.FloatBetween(CLOUD.speed[0], CLOUD.speed[1]) * (0.6 + lvl * 0.4);
    this.clouds.push({
      x,
      y: y + 6,
      v: new Phaser.Math.Vector2(Math.cos(a), Math.sin(a) * 0.6).scale(speed),
      r,
      born: time,
      until: time + Phaser.Math.Between(CLOUD.life[0], CLOUD.life[1]),
      parts,
      ground,
      gone: false,
    });
    f.fx.puffs.explode(6, x, y);
  }

  private remove(c: Cloud): void {
    c.gone = true;
    const f = this.f;
    f.scene.tweens.add({
      targets: c.parts,
      alpha: 0,
      duration: 300,
      onComplete: () => c.parts.forEach((s) => s.destroy()),
    });
    f.scene.tweens.add({
      targets: c.ground,
      alpha: 0,
      duration: 400,
      onComplete: () => c.ground.destroy(),
    });
  }

  private daze(time: number): void {
    const f = this.f;
    this.nextTouch = time + 500;
    const fresh = time > this.invertEnd;
    f.invertControls(CLOUD.invertMs);
    // the scene shortens the inversion in the accessible mode: follow it
    this.invertEnd = Math.max(this.invertEnd, time + CLOUD.invertMs * (f.reduceEffects ? 0.4 : 1));
    if (!fresh) return;
    const p = f.player;
    f.fx.puffs.explode(8, p.x, p.y);
    f.screenFlash([0.75, 0.9, 0.3], f.reduceEffects ? 0.12 : 0.3, 500);
    this.icon.setVisible(true).setScale(0.2);
    f.scene.tweens.add({ targets: this.icon, scale: 1.4, duration: 220, ease: "Back.easeOut" });
    if (!this.warned) {
      this.warned = true;
      f.banner("Gaz ! Tes commandes sont inversées", 1600);
    }
  }

  private updateDaze(time: number): void {
    const f = this.f;
    const cam = f.scene.cameras.main;
    const p = f.player;
    if (time < this.invertEnd) {
      this.icon.setPosition(p.x, p.y - 26 + Math.sin(time * 0.012) * 2);
      p.setTint(0xd8f0a0);
      // the world sways a little (not in the accessible mode)
      if (!f.reduceEffects) cam.setRotation(Math.sin(time * 0.005) * 0.02);
      // blink before it wears off
      const left = this.invertEnd - time;
      this.icon.setAlpha(left < 600 && Math.floor(time / 90) % 2 ? 0.3 : 1);
    } else if (this.icon.visible) {
      this.icon.setVisible(false);
      p.clearTint();
      cam.setRotation(0);
    }
  }
}

export const BRUMES: LevelTerritoryDef = {
  kind: "level",
  ambient: SKY.ambient,
  camera: { bloom: 0.3, vignette: 0.22 },
  anims: [...BRUMES_ANIMS, ...GAZ_ANIMS, ...METHIS_ANIMS],
  voidColor: 0x111a18,
  floorSheet: "brumes-floor",
  floorFrames: [
    [FLOOR.grass, 30],
    [FLOOR.grassB, 26],
    [FLOOR.grassC, 14],
    [FLOOR.earth, 1.6],
    [FLOOR.cracked, 1.6],
    [FLOOR.stain, 3],
    [FLOOR.vent, 0.9],
  ],
  wallSheet: "brumes-walls",
  pieces: [dais()],
  prison: { build: tarCage },
  sky(scene, w, h, webgl) {
    gasSources = [];
    if (webgl) addPlainsFog(scene, w, h).setDepth(8_800);
  },
  dress(scene, room, ctx) {
    const lights: Phaser.GameObjects.Light[] = [];
    const props = [
      PROP.fence,
      PROP.fenceBroken,
      PROP.hay,
      PROP.bush,
      PROP.cylinder,
      PROP.scarecrow,
    ];
    edgeSites(room, ctx).forEach(({ x, y }, i) => {
      if (i < 2) {
        edgeProp(scene, x, y, "brumes-pipe", PIPE.burst);
        gasSources.push([x, y]);
        if (ctx.webgl) lights.push(scene.lights.addLight(x, y, 155, SKY.color, 0.85));
      } else if (i % 2) {
        edgeProp(scene, x, y, "brumes-props", ctx.rnd.pick(props));
      } else {
        lit(
          scene.add
            .sprite(x, y, "brumes-weeds")
            .setOrigin(0.5, 0.9)
            .setDepth(y)
            .play(ctx.rnd.pick(["brumes-wheat", "brumes-grass"])),
        );
      }
    });
    return { lights };
  },
  createTrap: (f) => new GasTrap(f),
  family: {
    base: "pouffeur",
    second: "brumeux",
    mini: "souffleur",
    champion: "bulleMere",
  },
};
