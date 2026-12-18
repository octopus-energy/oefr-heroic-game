import type { DefeatCause } from "../faille/types";
import type { TerritoryId } from "../territories";
import { level } from "./events";
import { countBucket, minutesBucket, type Attempts, type PlayClock } from "./session";
import type { Sink } from "./sink";

/** Turns what happens in a run into the events of `events.ts`. */
export class RunTracker {
  private enteredAt = 0;
  private ended = false;

  constructor(
    private readonly sink: Sink,
    private readonly attempts: Attempts,
    private readonly clock: PlayClock,
  ) {}

  enter(t: TerritoryId, firstWave: number): void {
    this.enteredAt = this.clock.elapsed();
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

  defeat(t: TerritoryId, wave: number, cause: DefeatCause): void {
    this.sink("defeat", { level: level(t, wave), cause });
  }

  left(t: TerritoryId, wave: number, safe: boolean): void {
    this.sink("territory_left", { level: level(t, wave), safe });
  }

  liberated(t: TerritoryId): void {
    const minutes = minutesBucket(this.clock.elapsed() - this.enteredAt);
    this.sink("liberated", { territory: t, minutes });
  }

  /** Once per visit: leaving the page can fire both `visibilitychange` and `pagehide`. */
  sessionEnd(furthest: TerritoryId | "none"): void {
    if (this.ended) return;
    this.ended = true;
    this.sink("session_end", { minutes: minutesBucket(this.clock.elapsed()), furthest });
  }
}
