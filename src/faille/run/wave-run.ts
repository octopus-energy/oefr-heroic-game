import Phaser from "phaser";
import { tr } from "../../i18n";
import { level, type Level } from "../../analytics/events";
import { writeSave } from "../../progress";
import { PALIER_EVERY, WAVES_PER_TERRITORY } from "../../territories";
import { ENEMIES, type EnemyKind } from "../enemies";
import type { Enemy } from "../enemy";
import { FAILLE_EVENTS, type ArenaTerritoryDef, type WaveSpec } from "../types";
import { trapLevel } from "../waves";
import { rollElite } from "./elite";
import type { RunFlow, RunHost } from "./types";

// Today's run: one arena, 3 waves (WAVES_PER_TERRITORY). A palier after the
// champion's wave lets the player go home with the loot, and later resume there.

/** Scenario: the pause between two waves lasts only 2 seconds. */
const WAVE_PAUSE = 2000;
/** After "Continuer" on a palier, the next wave starts this much later. */
const GO_ON_DELAY = 600;
/** The first monster of a wave rises this long after its banner. */
const FIRST_SPAWN = 300;
/** Time between two fissures: shorter on later waves, never under the floor value. */
const SPAWN_EVERY = { base: 1300, perWave: 35, min: 450 };

export interface WaveRunOpts {
  firstWave: number;
}

export class WaveRun implements RunFlow {
  private wave: number;
  private current: WaveSpec | null = null;
  private queue: EnemyKind[] = [];
  private nextSpawn = 0;
  // resuming at a palier: the empty arena is not a cleared wave
  private betweenWaves = true;
  private picking = false;
  /** ?wave=11 starts, and reports, the last wave. */
  readonly firstWave: number;

  constructor(
    private readonly host: RunHost,
    private readonly def: ArenaTerritoryDef,
    opts: WaveRunOpts,
  ) {
    this.firstWave = Phaser.Math.Clamp(opts.firstWave, 1, WAVES_PER_TERRITORY);
    this.wave = this.firstWave - 1;
  }

  get encounter(): number {
    return this.wave;
  }

  where(): Level {
    return level(this.host.tid, this.wave);
  }

  get trapLevel(): number {
    return trapLevel(this.wave);
  }

  get spec(): WaveSpec | null {
    return this.current;
  }

  get area(): Phaser.Geom.Rectangle {
    return this.host.faille.arena.floor;
  }

  /** The arena's trap never rests, even between waves. */
  get trapActive(): boolean {
    return true;
  }

  get label(): string {
    // the counter is one behind until the first wave starts
    return tr("waveOf", { wave: Math.max(1, this.wave), waves: WAVES_PER_TERRITORY });
  }

  minimap(): null {
    return null;
  }

  get choosing(): boolean {
    return this.picking;
  }

  start(): void {
    const { host } = this;
    const f = host.faille;
    if (host.over) return;
    this.wave++;
    this.betweenWaves = false;
    this.current = this.def.waves(this.wave);
    this.queue = [...this.current.spawns];
    this.nextSpawn = f.time.now + FIRST_SPAWN;
    for (const c of f.companions()) c.wave(f);
    const boss = this.queue.map((k) => ENEMIES[k]).find((d) => d.rank);
    const line =
      this.wave === WAVES_PER_TERRITORY
        ? tr("lastWave")
        : boss
          ? `${boss.name} !`
          : (this.current.banner ?? "");
    f.banner(`${tr("wave", { wave: this.wave })}${line ? `\n${line}` : ""}`);
    host.sfx("wave-start");
    f.bus.emit(FAILLE_EVENTS.WAVE, this.wave);
  }

  update(time: number): void {
    const { host } = this;
    const f = host.faille;
    if (this.queue.length && time > this.nextSpawn) {
      const kind = this.queue.shift()!;
      host.spawn(kind, this.area, rollElite(this.current, kind));
      this.nextSpawn =
        time + Math.max(SPAWN_EVERY.min, SPAWN_EVERY.base - this.wave * SPAWN_EVERY.perWave);
    }
    if (
      !this.betweenWaves &&
      this.wave > 0 &&
      !this.queue.length &&
      !host.rising() &&
      f.enemies().every((e) => e.def.hazard)
    ) {
      for (const e of f.enemies()) this.dismissHazard(e);
      this.cleared();
    }
  }

  skip(): void {
    if (this.host.over || this.picking) return;
    this.queue = [];
    for (const e of this.host.faille.enemies()) e.destroy();
  }

  choose(goOn: boolean): void {
    const { host } = this;
    if (!this.picking) return;
    this.picking = false;
    host.hideChoice();
    host.sfx(goOn ? "ui-confirm" : "ui-click");
    if (goOn) {
      host.faille.time.delayedCall(GO_ON_DELAY, () => this.start());
      return;
    }
    // safe at a palier: the whole loot comes home
    host.goHome(1);
  }

  /** The wave is won: an arena hazard vanishes in a puff, leaving nothing behind. */
  private dismissHazard(e: Enemy): void {
    this.host.faille.fx.puffs.explode(12, e.x, e.y + 10);
    e.destroy();
  }

  private cleared(): void {
    const { host } = this;
    const f = host.faille;
    this.betweenWaves = true;
    f.bus.emit(FAILLE_EVENTS.CLEARED, this.wave);
    if (this.wave >= WAVES_PER_TERRITORY) return host.liberate();
    if (this.wave % PALIER_EVERY === 0) {
      const { save, tid } = host;
      save.palier[tid] = Math.max(save.palier[tid] ?? 0, this.wave);
      writeSave(save);
      this.picking = true;
      host.sfx("palier");
      host.showChoice(
        tr("palier", { wave: this.wave }),
        [tr("palierGoOn"), tr("palierGoHome")],
        (i) => this.choose(i === 0),
      );
      return;
    }
    f.banner(tr("waveCleared", { wave: this.wave }), 1500);
    host.sfx("wave-cleared");
    f.time.delayedCall(WAVE_PAUSE, () => this.start());
  }
}
