import type { RoomRole } from "../faille/level/generate";
import type { DefeatCause } from "../faille/types";
import type { CompanionId, TerritoryId } from "../territories";
import { level, roomLevel, type Level } from "./events";
import { countBucket, minutesBucket, type Attempts, type PlayClock } from "./session";
import type { Sink } from "./sink";

/** Turns what happens in a run into the events of `events.ts`. */
export class RunTracker {
  /** When each territory was first entered this visit: retries keep counting from there. */
  private readonly enteredAt = new Map<TerritoryId, number>();
  private ended = false;

  constructor(
    private readonly sink: Sink,
    private readonly attempts: Attempts,
    private readonly clock: PlayClock,
  ) {}

  enter(t: TerritoryId, firstWave: number): void {
    if (!this.enteredAt.has(t)) this.enteredAt.set(t, this.clock.elapsed());
    this.sink("territory_enter", { territory: t, wave: firstWave });
  }

  waveStart(t: TerritoryId, wave: number): void {
    const l = level(t, wave);
    this.sink("wave_start", { level: l, attempt: countBucket(this.attempts.start(l)) });
  }

  waveCleared(t: TerritoryId, wave: number): void {
    const l = level(t, wave);
    this.sink("wave_cleared", { level: l, attempts: countBucket(this.attempts.clear(l)) });
  }

  roomStart(t: TerritoryId, room: { role: RoomRole; depth: number }): void {
    const l = roomLevel(t, room.role, room.depth);
    this.sink("room_start", { level: l, attempt: countBucket(this.attempts.start(l)) });
  }

  roomCleared(t: TerritoryId, room: { role: RoomRole; depth: number }): void {
    const l = roomLevel(t, room.role, room.depth);
    this.sink("room_cleared", { level: l, attempts: countBucket(this.attempts.clear(l)) });
  }

  prisonEnd(companion: CompanionId, rescued: boolean): void {
    this.sink("prison_end", { companion, rescued });
  }

  defeat(where: Level, cause: DefeatCause): void {
    this.sink("defeat", { level: where, cause });
  }

  left(where: Level, safe: boolean): void {
    this.sink("territory_left", { level: where, safe });
  }

  liberated(t: TerritoryId): void {
    const minutes = minutesBucket(this.clock.elapsed() - (this.enteredAt.get(t) ?? 0));
    this.enteredAt.delete(t);
    this.sink("liberated", { territory: t, minutes });
  }

  /** Once per visit: the landing's close message can come before `pagehide`. */
  sessionEnd(furthest: TerritoryId | "none"): void {
    if (this.ended) return;
    this.ended = true;
    this.sink("session_end", { minutes: minutesBucket(this.clock.elapsed()), furthest });
  }
}
