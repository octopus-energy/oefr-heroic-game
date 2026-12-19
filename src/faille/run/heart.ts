import Phaser from "phaser";
import type { Enemy } from "../enemy";
import { encounterFor, surgeFor } from "../level/encounters";
import type { Rng } from "../level/generate";
import { RUN } from "../level/tuning";
import type { LevelRoom, LevelTerritoryDef } from "../level/types";
import { FAILLE_EVENTS, type WaveSpec } from "../types";
import { Burst } from "./burst";
import { rollElite } from "./elite";
import type { RunHost } from "./types";

// The Cœur, the last room of a level. The champion holds the Graine-Lumière
// caged on its dais, bound to him by a dark tether: it can't be hurt, and the
// fight is Constantine's alone. Purified by Mère Nature, the champion frees
// it; then the Graine slowly lights up as its roots grow back while a surge of
// monsters tries to extinguish it. Once it reaches full light, all remaining
// enemies are purified and the territory is free.

/** The beat between the Graine's freeing and the surge, ms. */
const SURGE_BEAT = 2000;
/** How long the freeing banner stays, ms. */
const FREED_BANNER_MS = 3600;
/** The tether from the Graine to the champion: colours, width, pulse speed. */
const TETHER = { dark: 0x1a0c28, glow: 0x8040a0, width: 5, pulse: 0.006 };
/** The rooting ring around the Graine's dais: ellipse radii, vertical offset from sprite centre, segments. */
const ROOTS_RING = { rx: 34, ry: 16, dy: 18, steps: 32 };
/** The tether leaves the Graine's heart, this far above its feet sprite's centre, px. */
const GRAINE_HEART = -6;

export class Heart {
  private state: "champion" | "surge" | "done" = "champion";
  private readonly fight: Burst;
  private tether: Phaser.GameObjects.Graphics | null = null;
  private roots: Phaser.GameObjects.Graphics | null = null;
  private started = false;
  /** The surge's monsters are on their way (after the beat). */
  private surge: WaveSpec | null = null;
  private nextSpawn = 0;
  private waitingForClear = false;
  /** Timestamp when the Graine started rooting (set on the first surge frame). */
  private surgeStart: number | null = null;
  private readonly onPurify = (e: Enemy) => {
    if (e.def.rank === "champion") this.free(e.def.name);
  };

  constructor(
    private readonly host: RunHost,
    private readonly room: LevelRoom,
    private readonly def: LevelTerritoryDef,
    private readonly rng: Rng,
  ) {
    this.fight = new Burst(host);
  }

  get spec(): WaveSpec | null {
    return this.surge ?? this.fight.spec;
  }

  /** The doors are closed: the champion and his escort rise. */
  start(): void {
    if (this.started) return;
    this.started = true;
    const f = this.host.faille;
    const { room } = this;
    this.fight.start(
      encounterFor("coeur", room.depth, room.floor.w * room.floor.h, this.def.family, this.rng),
      room,
    );
    const seed = f.lightSeed;
    if (seed) this.tether = f.scene.add.graphics().setDepth(seed.depth + 1);
    f.bus.on(FAILLE_EVENTS.PURIFY, this.onPurify);
  }

  update(time: number): void {
    if (!this.started || this.state === "done") return;
    if (this.state === "champion") {
      this.drawTether(time);
      this.fight.update(time);
      return;
    }
    if (!this.surge) return;
    if (this.surgeStart === null) {
      this.surgeStart = time;
      this.nextSpawn = time + RUN.heart.spawnEveryMs;
    }
    const progress = Math.min(1, (time - this.surgeStart) / RUN.heart.rootMs);
    this.host.setGraineLight(progress);
    this.drawRoots(progress, time);
    if (progress >= 1) {
      this.complete();
      return;
    }
    if (this.waitingForClear && !this.host.rising() && !this.host.faille.enemies().length) {
      this.waitingForClear = false;
      this.nextSpawn -= Math.max(0, this.nextSpawn - time) * RUN.clearSpeedup;
    }
    if (time < this.nextSpawn) return;
    if (!this.surge.spawns.length) this.surge = surgeFor(this.def.family, this.rng);
    const kind = this.surge.spawns.pop()!;
    this.host.spawn(kind, this.room.area, rollElite(this.surge, kind));
    this.nextSpawn = time + RUN.heart.spawnEveryMs;
    this.waitingForClear = true;
  }

  /** Admin N: the champion phase ends as if he were purified, the surge as if the Graine reached full light. */
  skip(): void {
    if (!this.started || this.state === "done" || (this.state === "surge" && !this.surge)) return;
    if (this.state === "champion") {
      const champion = this.champion();
      this.fight.skip();
      this.free(champion?.def.name ?? "le champion");
      return;
    }
    this.complete();
  }

  private champion(): Enemy | undefined {
    return this.host.faille.enemies().find((e) => e.def.rank === "champion");
  }

  private drawTether(time: number): void {
    const g = this.tether?.clear();
    const seed = this.host.faille.lightSeed;
    const champ = this.champion();
    if (!g || !seed || !champ) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * TETHER.pulse);
    const x = seed.x;
    const y = seed.y + GRAINE_HEART;
    // a sagging line, thicker where it pulses
    const mx = (x + champ.x) / 2;
    const my = (y + champ.y) / 2 + 14 + pulse * 6;
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(x, y),
      new Phaser.Math.Vector2(mx, my),
      new Phaser.Math.Vector2(champ.x, champ.y),
    );
    const points = curve.getPoints(16);
    g.lineStyle(TETHER.width + pulse * 2, TETHER.dark, 0.75).strokePoints(points);
    g.lineStyle(1 + pulse, TETHER.glow, 0.5 + pulse * 0.4).strokePoints(points);
  }

  /** Golden progress ring around the dais showing the Graine's roots growing back. */
  private drawRoots(progress: number, time: number): void {
    const g = this.roots?.clear();
    const seed = this.host.faille.lightSeed;
    if (!g || !seed) return;
    const cx = seed.x;
    const cy = seed.y + ROOTS_RING.dy;
    const { rx, ry, steps } = ROOTS_RING;
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.008);

    const ringPoint = (t: number): Phaser.Math.Vector2 => {
      const a = -Math.PI / 2 + t * Phaser.Math.TAU;
      return new Phaser.Math.Vector2(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    };

    const track = Array.from({ length: steps + 1 }, (_, i) => ringPoint(i / steps));
    g.lineStyle(2, 0xffe090, 0.16).strokePoints(track, true);

    if (progress <= 0) return;
    const arcSteps = Math.max(2, Math.ceil(steps * progress));
    const arc = Array.from({ length: arcSteps + 1 }, (_, i) =>
      ringPoint((i / arcSteps) * progress),
    );
    g.lineStyle(4 + pulse, 0xffd23f, 0.35 + progress * 0.35).strokePoints(arc);
    g.lineStyle(1.5, 0xfff8d0, 0.65 + progress * 0.35).strokePoints(arc);
  }

  /** The champion is purified: the Graine is free, starts lighting up, and the surge comes after a beat. */
  private free(name: string): void {
    if (this.state !== "champion") return;
    this.state = "surge";
    const { host } = this;
    const f = host.faille;
    f.bus.off(FAILLE_EVENTS.PURIFY, this.onPurify);
    this.tether?.destroy();
    this.tether = null;
    host.openGraine();
    host.setGraineLight(0);
    const seed = f.lightSeed;
    if (seed) {
      this.roots = f.scene.add.graphics().setDepth(seed.depth - 1);
      f.fx.leaves.explode(30, seed.x, seed.y);
      f.flash(seed.x, seed.y, 0xffd27a, 180, 1.8, 900);
    }
    f.banner(
      `Mère Nature purifie ${name}...\nLa Graine-Lumière est libre !\nProtège-la le temps qu'elle reprenne racine.`,
      FREED_BANNER_MS,
    );
    f.time.delayedCall(SURGE_BEAT, () => {
      if (host.over) return;
      this.surge = surgeFor(this.def.family, this.rng);
      this.surgeStart = null;
      host.sfx("wave-start");
    });
  }

  /** Full light reached: roots are back, remaining enemies are purified, and the territory is freed. */
  private complete(): void {
    if (this.state === "done") return;
    this.state = "done";
    this.roots?.destroy();
    this.roots = null;
    this.host.setGraineLight(1);
    this.host.banishEnemies();
    this.fight.skip();
    this.host.liberate();
  }
}
