import Phaser from "phaser";
import type { CompanionId } from "../territories";
import type { Enemy } from "./enemy";
import type { Faille } from "./types";

// A purified champion fighting beside Constantine. The base class
// picks a target, attacks and fires its special when ready. Each companion only
// describes its attacks and look (src/faille/companions/<id>.ts).

export interface CompanionDef {
  id: CompanionId;
  name: string;
  texture: string;
  /** Looping animations. */
  idle: string;
  run: string;
  body: [w: number, h: number, ox: number, oy: number];
  /** Blob shadow width and the offset from the sprite centre to its feet. */
  shadow: [w: number, oy: number];
  light?: [color: number, radius: number, intensity: number];
  speed: number;
  /** Distance it attacks from: small for a biter, large for a thrower. */
  range: number;
  /** Time between two basic attacks, ms. */
  every: number;
  attack(c: Companion, f: Faille, target: Enemy): void;
  /** Special ability: fires by itself when ready and an enemy is near. */
  cooldown: number;
  special(c: Companion, f: Faille): void;
  setup?(c: Companion, f: Faille): void;
  update?(c: Companion, f: Faille, time: number, delta: number): void;
}

/** How far a companion looks for prey around its anchor. */
const SIGHT = 170;

export class Companion extends Phaser.Physics.Arcade.Sprite {
  nextAttack = 0;
  nextSpecial = 0;
  target: Enemy | null = null;
  /** Its place in the escort around Constantine. */
  readonly slot = new Phaser.Math.Vector2(-18, 13);
  light: Phaser.GameObjects.Light | null = null;
  readonly vars: Record<string, number> = {};

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly def: CompanionDef,
  ) {
    super(scene, x, y, def.texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const [w, h, ox, oy] = def.body;
    this.body!.setSize(w, h, false);
    (this.body as Phaser.Physics.Arcade.Body).setOffset(ox, oy);
    this.setCollideWorldBounds(true);
    this.play(def.idle);
  }

  /** Special recharge, 0..1. */
  get charge(): number {
    const now = this.scene.time.now;
    return Phaser.Math.Clamp(1 - (this.nextSpecial - now) / this.def.cooldown, 0, 1);
  }

  tick(f: Faille, time: number, delta: number, guardSeed: boolean): void {
    this.setDepth(this.y + this.height / 2);
    this.light?.setPosition(this.x, this.y);
    // The enemy objective points to Constantine while the Graine is caged.
    const seed = guardSeed && f.arena.seedPos;
    const anchor = seed ? new Phaser.Math.Vector2(seed) : new Phaser.Math.Vector2(f.player);
    if (
      !this.target?.active ||
      (seed && Phaser.Math.Distance.BetweenPoints(this.target, anchor) > SIGHT)
    )
      this.target = this.nearest(f, anchor, seed ? SIGHT : Infinity);

    const t = this.target;
    let goal: Phaser.Math.Vector2;
    if (t) {
      // keep at attack range: biters close in, throwers stay back
      const away = new Phaser.Math.Vector2(this.x - t.x, this.y - t.y);
      const d = away.length() || 1;
      goal =
        d > this.def.range
          ? new Phaser.Math.Vector2(t.x, t.y)
          : away
              .scale(1 / d)
              .scale(this.def.range)
              .add(t);
      if (d <= this.def.range + 6 && time > this.nextAttack) {
        this.nextAttack = time + this.def.every;
        this.setFlipX(t.x < this.x);
        this.def.attack(this, f, t);
      }
      if (time > this.nextSpecial && d < SIGHT) {
        this.nextSpecial = time + this.def.cooldown;
        this.def.special(this, f);
      }
    } else goal = anchor.clone().add(this.slot);

    this.moveToGoal(goal);
    this.def.update?.(this, f, time, delta);
  }

  private moveToGoal(goal: Phaser.Math.Vector2): void {
    const to = goal.subtract(this);
    const dist = to.length();
    if (dist > 6) {
      // run to catch up when left behind
      const speed = this.def.speed * (dist > 120 ? 1.6 : 1);
      to.normalize().scale(speed);
      this.setVelocity(to.x, to.y);
      if (Math.abs(to.x) > 1) this.setFlipX(to.x < 0);
      this.play(this.def.run, true);
    } else {
      this.setVelocity(0, 0);
      this.play(this.def.idle, true);
    }
  }

  /** Fire the special now, whatever its recharge (the Assaut d'équipe). */
  unleash(f: Faille): void {
    this.nextSpecial = this.scene.time.now + this.def.cooldown;
    this.def.special(this, f);
  }

  private nearest(f: Faille, from: Phaser.Math.Vector2, sight: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = sight;
    for (const e of f.enemies()) {
      const d = Phaser.Math.Distance.BetweenPoints(e, from);
      if (d < bestD) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }
}
