import Phaser from "phaser";
import type { Faille } from "./types";
import type { EnemyKind } from "./enemies";

// A monster of the fossil armies. Families describe theirs with an EnemyDef;
// the scene steers it towards its target unless `update` takes over.

export interface EnemyDef {
  /** French name, on the boss bar and the fiche. */
  name: string;
  /** Short introduction card, shown the first time it appears (one sentence). */
  fiche?: string;
  texture: string;
  /** Looping move animation. */
  anim: string;
  scale?: number;
  /** Stand-in colour, while a family still borrows another monster's art. */
  tint?: number;
  hp: number;
  speed: number;
  /** "defence": the nearest ivy turret, else the Graine. */
  target: "seed" | "player" | "defence";
  body: [w: number, h: number, ox: number, oy: number];
  /** Blob shadow width and the offset from the sprite centre to its feet. */
  shadow: [w: number, oy: number];
  /** Light carried by the enemy: colour, radius, intensity. */
  light?: [color: number, radius: number, intensity: number];
  /** Sève dropped when purified. */
  sap: number;
  /** Éclats purifiés dropped (fractional = chance). */
  eclat?: number;
  /** Bosses get a bar on the HUD; champions become companions. */
  rank?: "mini" | "champion";
  /**
   * A danger of the arena rather than a foe to beat: it can't be hurt, gets no
   * boss bar, doesn't hold the wave and leaves once the other monsters are purified.
   */
  hazard?: boolean;
  /** Damage to Constantine on contact (default 1, 0 = harmless). */
  contact?: number;
  /** Damage to the Graine-Lumière each second of contact (default 1). */
  bite?: number;
  /** Knockback speed from a seed hit (default 140, 0 = none). */
  knock?: number;

  setup?(e: Enemy, f: Faille): void;
  /** Each frame. Return true when it set its own velocity. */
  update?(e: Enemy, f: Faille, time: number, delta: number): boolean | void;
  /** After a hit landed (hp already lowered). */
  onHit?(e: Enemy, f: Faille, dmg: number): void;
  /** Return true when handled (skips the default contact damage). */
  onTouchPlayer?(e: Enemy, f: Faille): boolean;
  onTouchSeed?(e: Enemy, f: Faille): boolean;
  /** Just before it turns into a flower. */
  onPurify?(e: Enemy, f: Faille): void;
}

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  hp: number;
  hpMax: number;
  elite = false;
  /** Wave 3 */
  reinforced = false;
  /** Seeds pass through and deal nothing (a closed valve, an invisible boss...). */
  invulnerable = false;
  nextAction = 0;
  nextBite = 0;
  bumpedAt = -1;
  detourUntil = 0;
  detour = new Phaser.Math.Vector2();
  knockUntil = 0;
  knock = new Phaser.Math.Vector2();
  /** Held in place (Filet des Marées, Tiède's hole...) until then. */
  frozenUntil = 0;
  /** Blinded by light (Sol's Éclat solaire): wanders instead of chasing. */
  dazzledUntil = 0;
  /** Speed multiplier set by tools or traps for this frame. */
  speedScale = 1;
  /** Free per-enemy numbers for the family code (timers, phases...). */
  readonly vars: Record<string, number> = {};
  light: Phaser.GameObjects.Light | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly kind: EnemyKind,
    readonly def: EnemyDef,
    hpScale: number,
  ) {
    super(scene, x, y, def.texture);
    this.hp = this.hpMax = Math.max(1, Math.round(def.hp * hpScale));
    scene.add.existing(this);
    scene.physics.add.existing(this);
  }

  setup(): this {
    const [w, h, ox, oy] = this.def.body;
    this.body!.setSize(w, h, false);
    (this.body as Phaser.Physics.Arcade.Body).setOffset(ox, oy);
    this.setCollideWorldBounds(true);
    if (this.def.scale) this.setScale(this.def.scale);
    if (this.def.tint !== undefined) this.setTint(this.def.tint);
    this.play(this.def.anim);
    return this;
  }

  get frozen(): boolean {
    return this.scene.time.now < this.frozenUntil;
  }
}
