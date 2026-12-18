import { ENEMIES, type EnemyKind } from "../enemies";
import type { WaveSpec } from "../types";

/** Whether this monster of the fight comes as an elite: the fight's elite share, never a boss. */
export const rollElite = (spec: WaveSpec | null, kind: EnemyKind): boolean =>
  Math.random() < (spec?.elite ?? 0) && !ENEMIES[kind].rank;
