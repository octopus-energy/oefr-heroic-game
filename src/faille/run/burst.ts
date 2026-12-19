import type { EnemyKind } from "../enemies";
import { guardCapacity, roomPace } from "../level/encounters";
import { RUN } from "../level/tuning";
import type { LevelRoom } from "../level/types";
import type { WaveSpec } from "../types";
import { rollElite } from "./elite";
import type { RunHost } from "./types";

// Combat and Élite cycle through reinforcements until time runs out.
// Prison guards and the Cœur's champion are a single finite queue.

/** The first monster of a fight rises this long after it starts, ms. */
const FIRST_SPAWN = 300;
/** Time between two fissures: one fast burst, a little faster in deeper rooms. */
const SPAWN_EVERY = { base: 900, perDepth: 60, min: 450 };

class Reinforcements {
  private elapsed = 0;
  private wait: number;
  private canSpeedUp = false;

  constructor(
    private readonly pace: ReturnType<typeof roomPace>,
    elite: boolean,
  ) {
    this.wait = elite ? pace.intervalMs : FIRST_SPAWN;
  }

  get remaining(): number {
    return Math.max(0, 1 - this.elapsed / this.pace.durationMs);
  }

  due(delta: number, count: number): boolean {
    this.elapsed += delta;
    if (!this.remaining || count >= this.pace.cap) return false;
    const crowded = count === this.pace.cap - 1;
    this.wait -= delta / (crowded ? 1 + RUN.crowdSlowdown : 1);
    if (!count && this.canSpeedUp) {
      this.wait *= 1 - RUN.clearSpeedup;
      this.canSpeedUp = false;
    }
    if (this.wait > 0) return false;
    this.canSpeedUp = true;
    this.wait = this.pace.intervalMs;
    return true;
  }
}

export class Burst {
  private wave: WaveSpec | null = null;
  private room: LevelRoom | null = null;
  private queue: EnemyKind[] = [];
  private nextSpawn = 0;
  private timer: Reinforcements | null = null;

  constructor(private readonly host: RunHost) {}

  /** Elite share and reinforced flag of the fight on, for addEnemy. */
  get spec(): WaveSpec | null {
    return this.wave;
  }

  get remaining(): number | null {
    return this.timer?.remaining ?? null;
  }

  start(spec: WaveSpec, room: LevelRoom): void {
    this.wave = spec;
    this.room = room;
    this.queue = [...spec.spawns];
    if (room.role === "combat" || room.role === "elite") {
      const pace = roomPace(room.role, room.floor.w * room.floor.h);
      this.timer = new Reinforcements(pace, room.role === "elite");
      if (room.role === "elite") this.host.spawn(this.queue.shift()!, room.area, false);
      return;
    }
    this.timer = null;
    this.nextSpawn = this.host.faille.time.now + FIRST_SPAWN;
  }

  /**
   * Raises the next monster when it is due. True once the fight is won:
   * nothing queued or rising and only arena hazards left, which vanish in a puff.
   */
  update(time: number, delta = 0): boolean {
    const { host, room } = this;
    if (!room || !this.wave) return false;
    const f = host.faille;
    if (this.timer) {
      // Count split pieces and enemies still rising, but not the mini-boss's own slot.
      const count = f
        .enemies()
        .reduce((n, e) => n + (e.def.rank === "mini" ? 0 : 1), host.rising());
      if (this.timer.due(delta, count)) {
        const kind = this.queue.shift()!;
        this.queue.push(kind);
        host.spawn(kind, room.area, rollElite(this.wave, kind));
      }
      if (this.timer.remaining > 0) return false;
      this.queue.length = 0;
    } else if (this.queue.length && time > this.nextSpawn) {
      if (room.role === "prison") {
        const guards = f.enemies().filter((e) => !e.def.hazard).length + host.rising();
        if (guards >= guardCapacity(room.floor.w * room.floor.h)) return false;
      }
      const kind = this.queue.shift()!;
      host.spawn(kind, room.area, rollElite(this.wave, kind));
      this.nextSpawn =
        time + Math.max(SPAWN_EVERY.min, SPAWN_EVERY.base - room.depth * SPAWN_EVERY.perDepth);
    }
    if (this.queue.length || host.rising()) return false;
    const enemies = f.enemies();
    if (!enemies.every((e) => e.def.hazard)) return false;
    for (const e of enemies) {
      f.fx.puffs.explode(12, e.x, e.y + 10);
      e.destroy();
    }
    this.wave = null;
    this.timer = null;
    return true;
  }

  /** Admin N: the queue empties and every monster goes. */
  skip(): void {
    this.timer = null;
    this.queue = [];
    for (const e of this.host.faille.enemies()) e.destroy();
  }
}
