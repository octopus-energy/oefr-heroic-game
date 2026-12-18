import type { EnemyKind } from "../enemies";
import type { LevelRoom } from "../level/types";
import type { WaveSpec } from "../types";
import { rollElite } from "./elite";
import type { RunHost } from "./types";

// One fight in a locked room: its monsters rise one by one out of fissures,
// in one fast burst, until none is left. Shared by every fight room and by
// both phases of the Cœur.

/** The first monster of a fight rises this long after it starts, ms. */
const FIRST_SPAWN = 300;
/** Time between two fissures: one fast burst, a little faster in deeper rooms. */
const SPAWN_EVERY = { base: 900, perDepth: 60, min: 450 };

export class Burst {
  private wave: WaveSpec | null = null;
  private room: LevelRoom | null = null;
  private queue: EnemyKind[] = [];
  private nextSpawn = 0;

  constructor(private readonly host: RunHost) {}

  /** Elite share and reinforced flag of the fight on, for addEnemy. */
  get spec(): WaveSpec | null {
    return this.wave;
  }

  start(spec: WaveSpec, room: LevelRoom): void {
    this.wave = spec;
    this.room = room;
    this.queue = [...spec.spawns];
    this.nextSpawn = this.host.faille.time.now + FIRST_SPAWN;
  }

  /**
   * Raises the next monster when it is due. True once the fight is won:
   * nothing queued or rising and only arena hazards left, which vanish in a puff.
   */
  update(time: number): boolean {
    const { host, room } = this;
    if (!room || !this.wave) return false;
    const f = host.faille;
    if (this.queue.length && time > this.nextSpawn) {
      const kind = this.queue.shift()!;
      host.spawn(kind, room.area, rollElite(this.wave, kind));
      this.nextSpawn =
        time + Math.max(SPAWN_EVERY.min, SPAWN_EVERY.base - room.depth * SPAWN_EVERY.perDepth);
    }
    if (this.queue.length || host.rising() || !f.enemies().every((e) => e.def.hazard)) return false;
    for (const e of f.enemies()) {
      f.fx.puffs.explode(12, e.x, e.y + 10);
      e.destroy();
    }
    this.wave = null;
    return true;
  }

  /** Admin N: the queue empties and every monster goes. */
  skip(): void {
    this.queue = [];
    for (const e of this.host.faille.enemies()) e.destroy();
  }
}
