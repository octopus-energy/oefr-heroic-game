import type { RoomRole } from "../faille/level/generate";
import type { DefeatCause } from "../faille/types";
import type { CompanionId, TerritoryId } from "../territories";
import type { CountBucket, MinutesBucket } from "./session";

// Every event the game sends, and its properties. Vercel Analytics (Pro) keeps at most
// two flat properties per event, so territory and wave share one `level`. To stop tracking
// a feature, delete its entry: the type checker then points at what still sends it.

/** A wave of a territory (`cendres-2`) or a room of its level (`goudron-combat-2`, `goudron-elite`). */
export type Level = `${TerritoryId}-${string}`;

export const level = (t: TerritoryId, wave: number): Level => `${t}-${wave}`;

/** Only the combat rooms are told apart by depth: the other roles appear once per level. */
export const roomLevel = (t: TerritoryId, role: RoomRole, depth: number): Level =>
  role === "combat" ? `${t}-combat-${depth}` : `${t}-${role}`;

export interface AnalyticsEvents {
  /** A run begins; `wave` is above 1 when it resumes at a palier (2 for a level resumed at its Cœur). */
  territory_enter: { territory: TerritoryId; wave: number };
  /** `attempt`: which try at this wave since it was last cleared. */
  wave_start: { level: Level; attempt: CountBucket };
  /** `attempts`: how many tries the clear took. */
  wave_cleared: { level: Level; attempts: CountBucket };
  /** A room's fight starts. `attempt`: which try at this room since it was last cleared. */
  room_start: { level: Level; attempt: CountBucket };
  /** `attempts`: how many tries the clear took. */
  room_cleared: { level: Level; attempts: CountBucket };
  /** A Prison room ends: the companion is freed, or lost with the cage. */
  prison_end: { companion: CompanionId; rescued: boolean };
  defeat: { level: Level; cause: DefeatCause };
  /** Back to the village: `safe` at a palier (all the loot), otherwise running away. */
  territory_left: { level: Level; safe: boolean };
  /** `minutes`: active time since the territory was first entered this visit, retries included. */
  liberated: { territory: TerritoryId; minutes: MinutesBucket };
  /** Once per visit; `furthest`: the furthest territory freed so far. */
  session_end: { minutes: MinutesBucket; furthest: TerritoryId | "none" };
}

export type EventName = keyof AnalyticsEvents;
