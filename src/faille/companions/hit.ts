import type Phaser from "phaser";
import type { Enemy } from "../enemy";
import type { Faille } from "../types";

// A dash, bite and special can land in the same frame. Treat them as one hit.
const nextHit = new WeakMap<Enemy, number>();

export function companionHit(
  f: { time: { now: number }; hitEnemy: Faille["hitEnemy"] },
  e: Enemy,
  damage: number,
  dir?: Phaser.Math.Vector2,
): void {
  if (f.time.now < (nextHit.get(e) ?? 0)) return;
  if (!e.invulnerable) nextHit.set(e, f.time.now + 300);
  f.hitEnemy(e, Math.min(damage * 0.5, e.hpMax / 2), dir);
}
