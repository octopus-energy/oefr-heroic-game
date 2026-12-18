import type Phaser from "phaser";
import type { HudScene } from "../scenes/HudScene";
import type { Level } from "../analytics/events";
import type { SfxKey, SfxOpts } from "../sfx";
import type { CompanionId, TerritoryMeta, ToolId } from "../territories";
import type { Companion } from "./companion";
import type { Enemy } from "./enemy";
import type { EnemyKind } from "./enemies";

// The contracts between the Faille Noire scene and what plugs into it: the
// territories (arena + trap + waves), enemy families, Constantine's arms and
// the companions. A plugin only talks to the scene through `Faille`.
//
// Scale: Constantine has 6 pips of life, the Graine-Lumière 20, a seed hits
// for 1. The concepts doc counts in tens: divide its numbers by about 6.

/** Things lying on the floor of the arena: tar, gas, fire, water... */
export interface GroundZone {
  /** Free tag read by tools and bosses ("tar" melts under the Lanterne, the Grand Gluant drinks it). */
  kind: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Speed multiplier for Constantine standing in it (0.55 = 45 % slower). */
  slow?: number;
  /** Damage on contact to Constantine and the companions (i-frames apply). */
  burn?: number;
  /** Removed (and `obj` destroyed) after this scene time. */
  until?: number;
  /** Visual of the zone, destroyed with it. */
  obj?: Phaser.GameObjects.GameObject;
}

/** Something the enemies can attack instead of the Graine: ivy turrets... */
export interface Defence {
  x: number;
  y: number;
  readonly alive: boolean;
  hurt(dmg: number): void;
}

/** An enemy shot. Dark with a bright rim, so it reads on every floor. */
export interface ShotOpts {
  x: number;
  y: number;
  dir: Phaser.Math.Vector2;
  speed: number;
  damage?: number;
  texture?: string;
  /** Looping animation of the shot, or a frame of `texture`. */
  anim?: string;
  frame?: number;
  /** Glow colour (default danger pink). */
  glow?: number;
  /** Body radius in pixels (default 3). */
  radius?: number;
  /** Lifetime in ms (default: until it leaves the arena). */
  life?: number;
  /** Called where it pops (wall, target, end of life). */
  onPop?: (x: number, y: number) => void;
}

export interface Emitters {
  /** Green sparks (impacts). */
  sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Leaves and petals (purification). */
  leaves: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Footstep dust. */
  dust: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Smoke and gas puffs. */
  puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Tar drops and bubbles. */
  drops: Phaser.GameObjects.Particles.ParticleEmitter;
}

/** Why a run ends in defeat: Constantine fell, or the Graine-Lumière went out. */
export type DefeatCause = "player" | "seed";

/** Events on `Faille.bus`, which lives as long as one run of the scene. */
export const FAILLE_EVENTS = {
  /** (id: ToolId, point: Vector2) after an arm is used. */
  TOOL: "tool",
  /** (e: Enemy) as an enemy is purified, before it is destroyed. */
  PURIFY: "purify",
  /** (wave: number) as a wave starts. */
  WAVE: "wave",
  /** (wave: number) once a wave is cleared. */
  CLEARED: "cleared",
  /** (cause: DefeatCause) as the run is lost. */
  DEFEAT: "defeat",
  /** () as the last wave is cleared and the territory freed. */
  LIBERATED: "liberated",
  /** (room: { role: RoomRole; depth: number }) as a room's fight starts. */
  ROOM: "room",
  /** (room: { role: RoomRole; depth: number }) once it is cleared. */
  ROOM_CLEARED: "room-cleared",
  /** (safe: boolean) going back to the village mid-run: `safe` at a palier, otherwise running away. */
  LEFT: "left",
  /** (companion: CompanionId, rescued: boolean) as a Prison room ends. */
  PRISON: "prison",
} as const;

export type TeamOrder = "suis" | "protege" | "attaque";

export interface Faille {
  readonly scene: Phaser.Scene;
  readonly time: Phaser.Time.Clock;
  readonly territory: TerritoryMeta;
  readonly arena: Arena;
  readonly player: Phaser.Physics.Arcade.Sprite;
  /** "open": it can be hurt and healed (an arena, the Cœur's surge); "caged": in a level until the Cœur's champion is purified, untouchable. */
  readonly graine: "open" | "caged";
  /** The Graine's sprite, on the arena's dais or the Cœur's (null until the scene builds it). */
  readonly lightSeed: Phaser.Physics.Arcade.Sprite | null;
  /** Where `target: "seed"` monsters go: the Graine's feet when open, else Constantine's. */
  objective(): Phaser.Math.Vector2;
  readonly webgl: boolean;
  readonly wave: number;
  /** The wave the run began at: 2 for a level resumed at its Cœur, else 1 (or the saved palier's wave). */
  readonly firstWave: number;
  /** The level the player is in right now (a wave, or a room), for analytics. */
  where(): Level;
  /** Trap strength for this wave: discreet (0.25) on wave 1, rising, permanent (1) on wave 3. */
  readonly trapLevel: number;
  /** Accessibility option: soften control inversion and screen blur. */
  readonly reduceEffects: boolean;
  /** Constantine's and the Graine-Lumière's life, 0..1 (healers pick the most wounded). */
  readonly playerLife: number;
  readonly seedLife: number;
  readonly fx: Emitters;
  readonly hud: HudScene;
  readonly bus: Phaser.Events.EventEmitter;
  readonly order: TeamOrder;
  /** Live zones on the floor (read only: use addZone / removeZone). */
  readonly zones: readonly GroundZone[];

  enemies(): Enemy[];
  companions(): Companion[];
  hasCompanion(id: CompanionId): boolean;
  defences(): Defence[];
  addDefence(d: Defence): void;

  /** Enemy at once at (x, y). `rise`: it climbs out of the floor. */
  addEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    opts?: { elite?: boolean; rise?: boolean },
  ): Enemy;
  /** Enemy at a free spawn point near the edges, after its fissure bubbles up. */
  spawnEnemy(kind: EnemyKind): void;
  spawnPoint(): Phaser.Math.Vector2;
  /** Hit an enemy (purifies it at 0). `dir`: knock it back that way. */
  hitEnemy(e: Enemy, dmg: number, dir?: Phaser.Math.Vector2): void;

  hurtPlayer(dmg: number, from?: { x: number; y: number }): void;
  healPlayer(pips: number): void;
  damageSeed(dmg: number): void;
  healSeed(n: number): void;
  /** Blocks every hit on Constantine until then (Bouclier-Feuille, Nuage douillet). */
  shieldPlayer(ms: number): void;
  /** Constantine is slowed to `mult` of his speed for `ms`. */
  slowPlayer(mult: number, ms: number): void;
  /** Movement keys are reversed for `ms` (Plaines Brumeuses gas). */
  invertControls(ms: number): void;
  /** Adds a velocity to Constantine this frame (suction, harpoon, wind). */
  pushPlayer(vx: number, vy: number): void;
  /** Constantine keeps sliding on the ground until then (oil). */
  slipPlayer(ms: number): void;

  shoot(opts: ShotOpts): Phaser.Physics.Arcade.Sprite | null;
  /** Pops the enemy shots within `r` of (x, y) (Souffle-Vent); returns how many. */
  clearShots(x: number, y: number, r: number): number;
  addZone(z: GroundZone): GroundZone;
  removeZone(z: GroundZone): void;
  /** Mark the ground where a strong attack lands, `ms` before it does (one second, by the rules). */
  telegraph(
    shape:
      | { x: number; y: number; r: number }
      | { x: number; y: number; x2: number; y2: number; w: number },
    ms: number,
    color?: number,
  ): void;

  /** HUD status icon (shown while `label` is set), e.g. the inverted controls warning. */
  setStatus(id: string, label: string | null): void;
  banner(text: string, ms?: number): void;
  flash(x: number, y: number, color: number, radius: number, intensity: number, ms: number): void;
  screenFlash(color: [number, number, number], amount: number, ms: number): void;
  shake(ms: number, intensity: number): void;
  /** Soft additive glow following a sprite (WebGL only). */
  glowFor(obj: Phaser.GameObjects.Sprite, color: number, radius: number, intensity: number): void;
  /** World point under the cursor (or ahead of the aim stick). */
  aimPoint(): Phaser.Math.Vector2;
  /**
   * Plays a sound effect (keys in src/sfx.gen.ts). Pass `at` to pan it with the
   * camera; pitch, throttle and voice cap are handled by src/sfx.ts.
   */
  sfx(key: SfxKey, opts?: SfxOpts): void;
}

/** The room itself, built by a territory. */
export interface Arena {
  solids: Phaser.Physics.Arcade.StaticGroup;
  width: number;
  height: number;
  /** Walkable interior (feet positions). */
  floor: Phaser.Geom.Rectangle;
  /** Where the Graine-Lumière stands. */
  seedPos?: { x: number; y: number };
  /** Zones present from the start (tar pools...). */
  zones: GroundZone[];
  /** True when (x, y) is open floor, away from walls and props. */
  isOpen(x: number, y: number): boolean;
  update(time: number, delta: number): void;
}

/** The arena's trap, tied to the villain's fossil energy. */
export interface Trap {
  update(time: number, delta: number): void;
}

export interface WaveSpec {
  spawns: EnemyKind[];
  /** Wave 3: tougher monsters, rare loot. */
  reinforced: boolean;
  /** Share of elites (wave 3). */
  elite: number;
  banner?: string;
}

export type AnimDef = [
  key: string,
  texture: string,
  frames: number[],
  frameRate: number,
  repeat: number,
];

export interface ArenaTerritoryDef {
  /** One room and its waves (the 3-wave flow, WaveRun). */
  kind: "arena";
  /** Ambient light colour of the room. */
  ambient: number;
  /** Camera colour grade, as in addCameraFx. */
  camera?: { bloom?: number; vignette?: number };
  /** Animations of the territory's sheets, registered at boot. */
  anims: AnimDef[];
  buildArena(scene: Phaser.Scene): Arena;
  createTrap?(f: Faille): Trap;
  waves(wave: number): WaveSpec;
}

/** One of Constantine's arms, triggered with its key (1-6) or HUD button. */
export interface ToolDef {
  id: ToolId;
  name: string;
  cooldown: number;
  /** At the start of each run: reset module state, hook `f.bus`. */
  start?(f: Faille): void;
  /** Returns false when it could not be used (no cooldown then). */
  use(f: Faille, point: Phaser.Math.Vector2, dir: Phaser.Math.Vector2): boolean;
  update?(f: Faille, time: number, delta: number): void;
}
