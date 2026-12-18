import type { LevelShape, RoomRole } from "./faille/level/generate";
import {
  TERRITORIES,
  TERRITORY_ORDER,
  type CompanionId,
  type TerritoryId,
  type ToolId,
} from "./territories";

// The campaign, saved in the browser: which territories are open or freed,
// the palier to resume from, the companions won and the banked loot.

export interface Save {
  v: 1;
  liberated: TerritoryId[];
  /** Last palier reached per territory (0, 2): waves resume after it. */
  palier: Partial<Record<TerritoryId, number>>;
  companions: CompanionId[];
  seve: number;
  eclat: number;
  /** Monsters already introduced by their fiche. */
  seen: string[];
}

/** palier value meaning "the Élite is beaten" for a level territory (2 so 3-wave saves at the wave-2 palier read the same). */
export const ELITE_PALIER = 2;

const KEY = "constantine-faille-v1";

const fresh = (): Save => ({
  v: 1,
  liberated: [],
  palier: {},
  companions: [],
  seve: 0,
  eclat: 0,
  seen: [],
});

export function loadSave(): Save {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...(JSON.parse(raw) as Partial<Save>) };
  } catch {
    // private window or blocked storage: play without saving
  }
  return fresh();
}

export function writeSave(save: Save): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // ignore, as above
  }
}

/**
 * Test switches from the URL (the scenario's admin mode, dev builds only):
 *   ?territory=cendres&wave=11  jump straight into a wave-run territory at a wave
 *   ?territory=goudron&room=prison  a level territory: Entrée, then that room
 *                               (elite|coeur|prison|tresor|combat), then the Élite and its
 *                               Cœur after it; the save keeps no palier from it
 *   &seed=abc                   replay a level's map
 *   &admin                      all arms and companions, Constantine invincible, N skips a wave
 *   &reduce                     accessibility: softer control inversion and screen blur
 */
const ROOM_TARGETS: RoomRole[] = ["elite", "coeur", "prison", "tresor", "combat"];

export interface UrlFlags {
  territory: TerritoryId | null;
  wave: number | null;
  room: RoomRole | null;
  seed: string | null;
  admin: boolean;
  reduce: boolean;
}

export function urlFlags(): UrlFlags {
  const q = new URLSearchParams(window.location.search);
  const t = q.get("territory");
  const w = Number(q.get("wave"));
  return {
    territory: t && t in TERRITORIES ? (t as TerritoryId) : null,
    wave: w > 0 ? w : null,
    room: ROOM_TARGETS.find((r) => r === q.get("room")) ?? null,
    seed: q.get("seed") || null,
    admin: import.meta.env.DEV && q.has("admin"),
    reduce: q.has("reduce"),
  };
}

/** The first territory is open; each freed one opens the next. */
export function isUnlocked(save: Save, t: TerritoryId): boolean {
  // dev builds open every arena for testing
  if (import.meta.env.DEV) return true;
  const i = TERRITORY_ORDER.indexOf(t);
  return i === 0 || save.liberated.includes(TERRITORY_ORDER[i - 1]!);
}

/** Arms open so far: those of every territory the player can enter. */
export function unlockedTools(save: Save, admin: boolean): ToolId[] {
  return TERRITORY_ORDER.filter((t) => admin || isUnlocked(save, t)).flatMap(
    (t) => TERRITORIES[t].tools,
  );
}

export function ownedCompanions(save: Save, admin: boolean): CompanionId[] {
  return admin ? TERRITORY_ORDER.map((t) => TERRITORIES[t].companion) : save.companions;
}

/** The run to start: a full level, or a short one straight to the Cœur after the checkpoint. */
export function levelShape(save: Save, t: TerritoryId, flags: UrlFlags): LevelShape {
  if (flags.room) return { kind: "short", to: flags.room };
  if ((save.palier[t] ?? 0) >= ELITE_PALIER) return { kind: "short", to: "coeur" };
  return { kind: "full" };
}
