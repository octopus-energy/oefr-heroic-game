import Phaser from "phaser";
import type { Enemy } from "../enemy";
import { encounterFor, surgeFor } from "../level/encounters";
import type { Rng } from "../level/generate";
import type { LevelRoom, LevelTerritoryDef } from "../level/types";
import { FAILLE_EVENTS, type WaveSpec } from "../types";
import { Burst } from "./burst";
import type { RunHost } from "./types";

// The Cœur, the last room of a level. The champion holds the Graine-Lumière
// caged on its dais, bound to him by a dark tether: it can't be hurt, and the
// fight is Constantine's alone. Purified by Mère Nature, the champion frees
// it; then the territory's last surge comes for the Graine while it takes
// root. If it holds, the territory is free.

/** The caged Graine's tint: dull, cold, its light held. Canvas draws no tint: it fades instead. */
const CAGED_TINT = 0x5a4a70;
const CAGED_ALPHA_CANVAS = 0.55;
/** The beat between the Graine's freeing and the surge, ms. */
const SURGE_BEAT = 2000;
/** How long the freeing banner stays, ms. */
const FREED_BANNER_MS = 3600;
/** The tether from the Graine to the champion: colours, width, pulse speed. */
const TETHER = { dark: 0x1a0c28, glow: 0x8040a0, width: 5, pulse: 0.006 };
/** The tether leaves the Graine's heart, this far above its feet sprite's centre, px. */
const GRAINE_HEART = -6;

export class Heart {
  private state: "champion" | "surge" | "done" = "champion";
  private readonly fight: Burst;
  private tether: Phaser.GameObjects.Graphics | null = null;
  private started = false;
  /** The surge's monsters are on their way (after the beat). */
  private surging = false;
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
    const seed = host.faille.lightSeed;
    seed?.setTint(CAGED_TINT);
    if (!host.faille.webgl) seed?.setAlpha(CAGED_ALPHA_CANVAS);
  }

  get phase(): "champion" | "surge" | "done" {
    return this.state;
  }

  get spec(): WaveSpec | null {
    return this.fight.spec;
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
    this.drawTether(time);
    const won = this.fight.update(time);
    if (won && this.surging) {
      this.state = "done";
      this.host.liberate();
    }
  }

  /** Admin N: the champion phase ends as if he were purified, the surge as if it were held. */
  skip(): void {
    if (!this.started || (this.state === "surge" && !this.surging)) return;
    const champion = this.champion();
    this.fight.skip();
    if (this.state === "champion") this.free(champion?.def.name ?? "le champion");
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

  /** The champion is purified: the Graine is free, and the surge comes after a beat. */
  private free(name: string): void {
    if (this.state !== "champion") return;
    this.state = "surge";
    const { host } = this;
    const f = host.faille;
    f.bus.off(FAILLE_EVENTS.PURIFY, this.onPurify);
    this.tether?.destroy();
    this.tether = null;
    host.openGraine();
    const seed = f.lightSeed;
    if (seed) {
      f.fx.leaves.explode(30, seed.x, seed.y);
      f.flash(seed.x, seed.y, 0xffd27a, 260, 2.4, 1200);
    }
    f.banner(
      `Mère Nature purifie ${name}...\nLa Graine-Lumière est libre !\nProtège-la le temps qu'elle reprenne racine.`,
      FREED_BANNER_MS,
    );
    f.time.delayedCall(SURGE_BEAT, () => {
      if (host.over) return;
      this.surging = true;
      this.fight.start(surgeFor(this.def.family, this.rng), this.room);
      for (const c of f.companions()) c.wave(f);
      host.sfx("wave-start");
    });
  }
}
