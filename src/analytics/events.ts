import type { DefeatCause } from "../faille/types";
import type { TerritoryId } from "../territories";
import type { CountBucket, MinutesBucket } from "./session";

// Every event the game sends, and its properties. Vercel Analytics (Pro) keeps at most
// two flat properties per event, so territory and wave share one `level`. To stop tracking
// a feature, delete its entry: the type checker then points at what still sends it.

/** A wave of a territory, e.g. `cendres-2`. */
export type Level = `${TerritoryId}-${number}`;

export const level = (t: TerritoryId, wave: number): Level => `${t}-${wave}`;

export interface AnalyticsEvents {
  /** A run begins; `wave` is above 1 when it resumes at a palier. */
  territory_enter: { territory: TerritoryId; wave: number };
  /** `attempt`: which try at this wave since it was last cleared. */
  wave_start: { level: Level; attempt: CountBucket };
  /** `attempts`: how many tries the clear took. */
  wave_cleared: { level: Level; attempts: CountBucket };
  defeat: { level: Level; cause: DefeatCause };
  /** Back to the village: `safe` at a palier (all the loot), otherwise running away. */
  territory_left: { level: Level; safe: boolean };
  /** `minutes`: active time since the territory was first entered this visit, retries included. */
  liberated: { territory: TerritoryId; minutes: MinutesBucket };
  /** Once per visit; `furthest`: the furthest territory freed so far. */
  session_end: { minutes: MinutesBucket; furthest: TerritoryId | "none" };
}

export type EventName = keyof AnalyticsEvents;
