// What a visit adds up to before it is sent: Vercel Analytics only counts events and
// filters them by property, so counts and durations go out as ranges, worked out here.

export type CountBucket = "1" | "2" | "3" | "4" | "5+";
export type MinutesBucket = "<1" | "1-5" | "5-15" | "15-30" | "30-60" | "60+";

/** Minute ranges, by lower bound (inclusive), largest first. */
const MINUTES: readonly [number, MinutesBucket][] = [
  [60, "60+"],
  [30, "30-60"],
  [15, "15-30"],
  [5, "5-15"],
  [1, "1-5"],
];

/** Past this many tries a wave is simply "hard": no need for finer counts. */
const COUNT_CAP = 5;

export function countBucket(n: number): CountBucket {
  if (n >= COUNT_CAP) return "5+";
  return String(Math.max(1, Math.floor(n))) as CountBucket;
}

export function minutesBucket(ms: number): MinutesBucket {
  const min = ms / 60_000;
  return MINUTES.find(([from]) => min >= from)?.[1] ?? "<1";
}

export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

const ATTEMPTS_KEY = "constantine-attempts-v1";

/**
 * Tries per level since it was last cleared, kept in the browser so a retry the next
 * day still counts. Blocked storage (private window) falls back to this visit only.
 */
export class Attempts {
  private counts: Record<string, number>;

  constructor(private readonly store: KeyValueStore | null) {
    this.counts = this.load();
  }

  /** A try at the level begins: returns its number. */
  start(level: string): number {
    const n = (this.counts[level] ?? 0) + 1;
    this.counts[level] = n;
    this.persist();
    return n;
  }

  /** The level is cleared: returns how many tries it took and starts over. */
  clear(level: string): number {
    const n = Math.max(1, this.counts[level] ?? 0);
    delete this.counts[level];
    this.persist();
    return n;
  }

  private load(): Record<string, number> {
    try {
      const raw = this.store?.getItem(ATTEMPTS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") return parsed as Record<string, number>;
    } catch {
      // blocked storage or a damaged value: count this visit only
    }
    return {};
  }

  private persist(): void {
    try {
      this.store?.setItem(ATTEMPTS_KEY, JSON.stringify(this.counts));
    } catch {
      // as above
    }
  }
}

/** Active play time: stops while the tab is hidden or the landing page pauses the game. */
export class PlayClock {
  private total = 0;
  private since: number | null;

  constructor(private readonly now: () => number = () => performance.now()) {
    this.since = now();
  }

  pause(): void {
    if (this.since === null) return;
    this.total += this.now() - this.since;
    this.since = null;
  }

  resume(): void {
    if (this.since === null) this.since = this.now();
  }

  elapsed(): number {
    return this.total + (this.since === null ? 0 : this.now() - this.since);
  }
}
