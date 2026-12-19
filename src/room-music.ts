import type { RoomRole } from "./faille/level/generate";
import type { SfxKey } from "./sfx.gen";
import type { TerritoryId } from "./territories";

// Kept apart from sfx.ts, which loads Phaser, so the tiers can be unit tested.

/** Only a locked fight raises the music; let it settle slowly when the doors open. */
export function roomMusic(t: TerritoryId, fight?: RoomRole): { key: SfxKey; crossfadeMs: number } {
  if (fight === "elite" || fight === "coeur") return { key: `music-${t}-3`, crossfadeMs: 500 };
  if (fight === "combat" || fight === "prison") return { key: `music-${t}-2`, crossfadeMs: 800 };
  return { key: `music-${t}-1`, crossfadeMs: 2500 };
}
