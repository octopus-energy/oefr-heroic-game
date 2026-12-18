import type { RoomRole } from "./faille/level/generate";
import type { SfxKey } from "./sfx.gen";
import type { TerritoryId } from "./territories";

// Kept apart from sfx.ts, which loads Phaser, so the tiers can be unit tested.

/** Depth of the first combat room that leaves the calm tier. */
const RISING_DEPTH = 2;

/**
 * The tier of a territory's music in a room of a level: calm through the first
 * combat, rising with depth (the Élite's too), and the top tier in the Cœur.
 * The tiers share tempo and bars, so a new room crossfades in step.
 */
export function roomMusic(t: TerritoryId, role: RoomRole, depth: number): SfxKey | null {
  if (role === "coeur") return `music-${t}-3`;
  if (role === "elite" || depth >= RISING_DEPTH) return `music-${t}-2`;
  return `music-${t}-1`;
}
