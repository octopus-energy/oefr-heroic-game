import type { EnemyKind } from "../enemies";
import type { WaveSpec } from "../types";
import type { Rng, RoomRole } from "./generate";
import { RUN } from "./tuning";

// What each room sends and how strong its trap is, by depth along the main
// path. Pure code (no Phaser) so it can be seeded and tested.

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

export const repeat = (kind: EnemyKind, n: number): EnemyKind[] =>
  Array.from({ length: n }, () => kind);

/** `total` monsters taking turns among `kinds`. */
export const mixed = (kinds: EnemyKind[], total: number): EnemyKind[] =>
  Array.from({ length: total }, (_, i) => kinds[i % kinds.length]!);

/** Trap strength: the first room's, the Élite's, and the Cœur's. */
const TRAP = { first: 0.25, elite: 0.85, coeur: 1 };

/** Depth from which the second monster, and then past families, join the fight. */
const SECOND_FROM = 2;
const PREVIOUS_FROM = 3;

/** Fisher-Yates with the run's Rng, so the order is seeded. */
function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.between(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The monsters of a fight, `n` of them, according to what the depth has unlocked. */
function crowd(n: number, depth: number, p: FamilyPlan): EnemyKind[] {
  if (depth < SECOND_FROM) return repeat(p.base, n);
  const kinds = [p.base, p.second];
  if (depth >= PREVIOUS_FROM) kinds.push(...p.previous);
  return mixed(kinds, n);
}

/** The fight of a room: Combat, Prison guards, Élite, or the Cœur's champion phase. */
export function encounterFor(
  role: "combat" | "prison" | "elite" | "coeur",
  depth: number,
  floorTiles: number,
  plan: FamilyPlan,
  rng: Rng,
): WaveSpec {
  const { base, perDepth, max, avgFloorTiles, escortShare } = RUN.encounter;
  const n = Math.min(
    max,
    Math.max(1, Math.round((base + perDepth * (depth - 1)) * (floorTiles / avgFloorTiles))),
  );
  if (role === "combat" || role === "prison") {
    return { spawns: shuffle(crowd(n, depth, plan), rng), reinforced: depth >= 4, elite: 0 };
  }
  // bosses come last, the escort is shuffled in front of them
  const escort = shuffle(crowd(Math.max(1, Math.round(n * escortShare)), depth, plan), rng);
  if (role === "elite") {
    return { spawns: [...escort, plan.mini], reinforced: false, elite: 0 };
  }
  return { spawns: [...escort, plan.champion], reinforced: true, elite: 0 };
}

/** The Cœur's last stand once the Graine is free: today's liberation wave, without the champion. */
export function surgeFor(plan: FamilyPlan, rng: Rng): WaveSpec {
  const kinds = [plan.base, plan.second, ...plan.previous];
  return {
    spawns: shuffle(mixed(kinds, RUN.encounter.surge), rng),
    reinforced: true,
    elite: 0.1,
  };
}

/** Trap strength of a room: 0.25 at depth 1, rising to 0.85 at the Élite, 1 in the Cœur. */
export function trapLevelAt(depth: number, eliteDepth: number, role: RoomRole): number {
  if (role === "coeur") return TRAP.coeur;
  if (role === "elite") return TRAP.elite;
  const t = eliteDepth > 1 ? (depth - 1) / (eliteDepth - 1) : 1;
  const level = TRAP.first + (TRAP.elite - TRAP.first) * Math.min(1, Math.max(0, t));
  return Math.min(TRAP.elite, level);
}
