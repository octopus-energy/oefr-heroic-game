import Phaser from "phaser";
import type { CompanionId } from "../territories";
import type { Enemy } from "./enemy";
import type { Faille } from "./types";

// A purified champion fighting beside Constantine. The base class follows the
// team order, picks a target, attacks, fires its special when it is ready and
// takes shelter at 0 life, coming back 2 waves later. Each companion only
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
  /** Life in pips (Constantine has 6). */
  hp: number;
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
  hp: number;
  readonly hpMax: number;
  nextAttack = 0;
  nextSpecial = 0;
  hurtUntil = 0;
  /** Sheltering at the edge of the room until this wave starts. */
  outUntilWave = 0;
  target: Enemy | null = null;
  /** Its place in the escort around Constantine. */
  readonly slot: Phaser.Math.Vector2;
  light: Phaser.GameObjects.Light | null = null;
  readonly vars: Record<string, number> = {};

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly def: CompanionDef,
    index: number,
  ) {
    super(scene, x, y, def.texture);
    this.hp = this.hpMax = def.hp;
    const a = Math.PI * 0.75 + index * (Math.PI / 2);
    this.slot = new Phaser.Math.Vector2(Math.cos(a) * 26, Math.sin(a) * 18);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const [w, h, ox, oy] = def.body;
    this.body!.setSize(w, h, false);
    (this.body as Phaser.Physics.Arcade.Body).setOffset(ox, oy);
    this.setCollideWorldBounds(true);
    this.play(def.idle);
  }

  get out(): boolean {
    return this.outUntilWave > 0;
  }

  /** Special recharge, 0..1. */
  get charge(): number {
    const now = this.scene.time.now;
    return Phaser.Math.Clamp(1 - (this.nextSpecial - now) / this.def.cooldown, 0, 1);
  }

  hurt(dmg: number, f: Faille): void {
    const now = this.scene.time.now;
    if (this.out || now < this.hurtUntil) return;
    this.hurtUntil = now + 800;
    this.hp = Math.max(0, this.hp - dmg);
    this.setTint(0xff3e68);
    this.scene.time.delayedCall(90, () => this.active && this.clearTint());
    if (this.hp > 0) return;
    // shelter at the nearest edge, back 2 waves later
    this.outUntilWave = f.wave + 2;
    this.target = null;
    this.setVelocity(0, 0).setAlpha(0.45);
    this.takeShelter(f);
    f.banner(`${this.def.name} se met à l'abri !`, 1400);
  }

  /** Off to the nearest bottom corner of the current floor, read now (the room may have changed). */
  private takeShelter(f: Faille): void {
    const b = f.arena.floor;
    const x = this.x < b.centerX ? b.left + 10 : b.right - 10;
    this.scene.tweens.add({ targets: this, x, y: b.bottom - 12, duration: 900 });
  }

  heal(pips: number): void {
    if (!this.out) this.hp = Math.min(this.hpMax, this.hp + pips);
  }

  /** At the start of a wave: back from shelter, healed. */
  wave(f: Faille): void {
    if (this.out && f.wave >= this.outUntilWave) {
      this.outUntilWave = 0;
      this.hp = this.hpMax;
      this.setAlpha(1);
      f.fx.leaves.explode(10, this.x, this.y);
      f.banner(`${this.def.name} revient !`, 1200);
    }
  }

  tick(f: Faille, time: number, delta: number): void {
    this.setDepth(this.y + this.height / 2);
    this.light?.setPosition(this.x, this.y);
    if (this.out) {
      // the player moved on to another room: follow and shelter at its edge
      if (!f.arena.floor.contains(this.x, this.y) && !this.scene.tweens.isTweening(this))
        this.takeShelter(f);
      return;
    }
    const anchor =
      f.order === "protege"
        ? f.objective().add({ x: 0, y: 10 })
        : new Phaser.Math.Vector2(f.player.x, f.player.y);
    const sight = f.order === "attaque" ? 1e9 : SIGHT;
    if (
      !this.target?.active ||
      Phaser.Math.Distance.BetweenPoints(this.target, anchor) > sight * 1.3
    )
      this.target = this.nearest(f, anchor, sight);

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
    this.def.update?.(this, f, time, delta);
  }

  /** Fire the special now, whatever its recharge (the Assaut d'équipe). */
  unleash(f: Faille): void {
    if (this.out) return;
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
