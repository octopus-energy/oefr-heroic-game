import Phaser from "phaser";
import type { EnemyKind } from "./enemies";
import type { WaveSpec } from "./types";

// The standard order of the waves in a territory (scenario, "L'ordre type des
// vagues") and the strength of the arena's trap.

export interface FamilyPlan {
  /** The family's basic monster (waves 1-4 alone). */
  base: EnemyKind;
  /** Joins from wave 6. */
  second: EnemyKind;
  mini: EnemyKind;
  champion: EnemyKind;
  /** Basic monsters of the families already met: a few reinforcements from wave 6. */
  previous: EnemyKind[];
}

const repeat = (kind: EnemyKind, n: number): EnemyKind[] => Array.from({ length: n }, () => kind);

/** `total` monsters taking turns among `kinds`. */
const mixed = (kinds: EnemyKind[], total: number): EnemyKind[] =>
  Array.from({ length: total }, (_, i) => kinds[i % kinds.length]!);

/**
 * How many monsters a wave sends, before bosses: 5 on the first wave, 4 escorting
 * the mini-boss and the champion, 18 behind the champion for the liberation.
 */
const count = (w: number): number => Math.round(4 + 0.7 * w);

/**
 * The scenario's 20-wave order, kept as three beats: a base crowd, the champion,
 * the liberation (every monster at once, reinforced).
 */
const BEATS = [1, 10, 20];
const beat = (w: number): number => BEATS[Phaser.Math.Clamp(w, 1, BEATS.length) - 1]!;

export function standardWave(wave: number, p: FamilyPlan): WaveSpec {
  const w = beat(wave);
  const n = count(w);
  let spawns: EnemyKind[];
  let banner: string | undefined;
  if (w <= 4) spawns = repeat(p.base, n);
  else if (w === 5 || w === 15) {
    spawns = [...repeat(p.base, Math.round(n / 3)), p.mini];
    banner = w === 15 ? "Il revient, plus fort !" : undefined;
  } else if (w <= 9) {
    const extra = p.previous.length ? mixed(p.previous, 1 + Math.floor((w - 6) / 2)) : [];
    spawns = [...mixed([p.base, p.second], n - extra.length), ...extra];
  } else if (w === 10) spawns = [...repeat(p.base, Math.round(n / 3)), p.mini, p.champion];
  else if (w <= 14) spawns = mixed([p.base, p.second], n);
  else if (w <= 19) spawns = mixed([p.base, p.second, ...p.previous], n);
  // wave 20, the liberation: every monster of the territory at once, led by the
  // champion alone (the mini-boss already fell on wave 2)
  else spawns = [...mixed([p.base, p.second, ...p.previous], n), p.champion];
  // bosses come last, the others are shuffled in front of them
  const bosses = spawns.filter((k) => k === p.mini || k === p.champion);
  const rest = Phaser.Utils.Array.Shuffle(spawns.filter((k) => !bosses.includes(k)));
  return {
    spawns: [...rest, ...bosses],
    reinforced: w >= 11,
    elite: w >= 16 && w <= 19 ? 0.15 : w === 20 ? 0.1 : 0,
    banner,
  };
}

/** Discreet on wave 1, rising through the champion, permanent on wave 3. */
export function trapLevel(wave: number): number {
  const w = beat(wave);
  if (w <= 4) return 0.25;
  if (w <= 10) return 0.35 + ((w - 5) / 5) * 0.5;
  return 1;
}
