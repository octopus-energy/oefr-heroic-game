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
  /** Optional mixed roster from the first room. Repeated entries give a monster more turns. */
  roomMix?: [EnemyKind, ...EnemyKind[]];
  mini: EnemyKind;
  champion: EnemyKind;
}

export const repeat = (kind: EnemyKind, n: number): EnemyKind[] =>
  Array.from({ length: n }, () => kind);

/** `total` monsters taking turns among `kinds`. */
export const mixed = (kinds: EnemyKind[], total: number): EnemyKind[] =>
  Array.from({ length: total }, (_, i) => kinds[i % kinds.length]!);

/** Trap strength: the first room's, the Élite's, and the Cœur's. */
const TRAP = { first: 0.25, elite: 0.85, coeur: 1 };

/** Depth from which the territory's second monster joins the fight. */
const SECOND_FROM = 2;

/** Fisher-Yates with the run's Rng, so the order is seeded. */
function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.between(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The territory's regulars, including any weighting in its room mix. */
function crowd(p: FamilyPlan, depth = SECOND_FROM): EnemyKind[] {
  return p.roomMix ?? (depth < SECOND_FROM ? [p.base] : [p.base, p.second]);
}

export function roomPace(role: "combat" | "elite", tiles: number) {
  const [small, medium, large] = RUN.combat;
  const fraction = (lo: number, hi: number) => Math.max(0, Math.min(1, (tiles - lo) / (hi - lo)));
  if (role === "elite") {
    const {
      durationMs: [min, max],
      intervalMs,
      cap,
    } = RUN.elite;
    return {
      durationMs: Math.round(min + fraction(small.tiles, large.tiles) * (max - min)),
      intervalMs,
      cap,
    };
  }
  const [a, b] = tiles <= medium.tiles ? [small, medium] : [medium, large];
  const t = fraction(a.tiles, b.tiles);
  const mix = (lo: number, hi: number) => Math.round(lo + t * (hi - lo));
  return {
    durationMs: mix(a.durationMs, b.durationMs),
    intervalMs: mix(a.intervalMs, b.intervalMs),
    cap: mix(a.cap, b.cap),
  };
}

/** Limit simultaneous guards, including those still rising, rather than the whole rescue. */
export function guardCapacity(floorTiles: number): number {
  return Math.max(1, Math.floor(floorTiles / RUN.encounter.tilesPerEnemy));
}

/** The fight of a room: Combat, Prison guards, Élite, or the Cœur's champion phase. */
export function encounterFor(
  role: "combat" | "prison" | "elite" | "coeur",
  depth: number,
  floorTiles: number,
  plan: FamilyPlan,
  rng: Rng,
): WaveSpec {
  const kinds = crowd(plan, depth);
  if (role === "combat" || role === "elite") {
    const spawns = shuffle(kinds, rng);
    if (role === "elite") spawns.unshift(plan.mini);
    return { spawns, reinforced: role === "combat" && depth >= 4, elite: 0 };
  }
  const { base, perDepth, min, max, avgFloorTiles, prisonReserves, escortShare } = RUN.encounter;
  const roomCap = guardCapacity(floorTiles);
  const scaled = Math.round((base + perDepth * (depth - 1)) * (floorTiles / avgFloorTiles));
  const n = Math.min(max, roomCap, Math.max(min, scaled));
  if (role === "prison") {
    return {
      spawns: shuffle(mixed(kinds, n + prisonReserves), rng),
      reinforced: depth >= 4,
      elite: 0,
    };
  }
  // bosses come last, the escort is shuffled in front of them
  const escort = shuffle(mixed(kinds, Math.max(1, Math.round(n * escortShare))), rng);
  return { spawns: [...escort, plan.champion], reinforced: true, elite: 0 };
}

/** One shuffled rotation of the monsters defending against Constantine as the Graine roots. */
export function surgeFor(plan: FamilyPlan, rng: Rng): WaveSpec {
  const kinds = crowd(plan);
  return {
    spawns: shuffle(kinds, rng),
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
