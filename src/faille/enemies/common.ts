import Phaser from "phaser";
import type { Enemy, EnemyDef } from "../enemy";
import type { Faille } from "../types";

// Attack patterns shared by the families.

/** `n` shots in a ring around (x, y). */
export function ring(f: Faille, x: number, y: number, n: number, speed: number, offset = 0): void {
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    f.shoot({ x, y, dir: new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), speed });
  }
}

/** `n` shots fanned over `spread` radians towards (tx, ty). */
export function fan(
  f: Faille,
  e: Enemy,
  tx: number,
  ty: number,
  n: number,
  spread: number,
  speed: number,
): void {
  const base = Math.atan2(ty - e.y, tx - e.x);
  for (let i = 0; i < n; i++) {
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
    f.shoot({ x: e.x, y: e.y, dir: new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), speed });
  }
}

/**
 * Stand-in boss: a family monster, bigger and tinted, that fires a ring of
 * shots every 3 s (the concepts doc's generic mini-boss). Each territory
 * replaces its own with the real powers.
 */
export function placeholderBoss(
  base: EnemyDef,
  name: string,
  rank: "mini" | "champion",
  tint: number,
): EnemyDef {
  const champion = rank === "champion";
  return {
    ...base,
    name,
    rank,
    tint,
    scale: champion ? 2.4 : 1.8,
    hp: champion ? 80 : 30,
    speed: base.speed * 0.6,
    target: "seed",
    sap: champion ? 12 : 6,
    eclat: champion ? 5 : 3,
    knock: 0,
    bite: 2,
    setup: undefined,
    onTouchPlayer: undefined,
    onTouchSeed: undefined,
    onPurify: undefined,
    update(e, f, time) {
      if (time < e.nextAction) return false;
      e.nextAction = time + 3000;
      ring(f, e.x, e.y, champion ? 12 : 8, 80, time * 0.001);
      f.shake(150, 0.004);
      return false;
    },
  };
}
