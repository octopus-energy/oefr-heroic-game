import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EnemyKind } from "../enemies";
import type { Enemy } from "../enemy";
import { RUN } from "../level/tuning";
import type { LevelRoom, LevelTerritoryDef } from "../level/types";
import { FAILLE_EVENTS } from "../types";
import type { RunHost } from "./types";

// Phaser can't load under Node (it needs a window). Heart only uses it to draw the
// tether and rooting ring, which these fakes never ask for (no Graine sprite), and Burst
// reaches the monster tables through rollElite: both stand in for the real thing here.
vi.mock("phaser", () => ({ default: {} }));
vi.mock("./elite", () => ({ rollElite: () => false }));

const { Heart } = await import("./heart");

const FAMILY = {
  base: "visqueux",
  second: "cracheur",
  mini: "grosseFlaque",
  champion: "grandGluant",
} as const satisfies LevelTerritoryDef["family"];

/** A fake Game scene: monsters appear as soon as they're spawned, timers wait for `fire()`. */
function fakeHost() {
  const listeners = new Map<string, Set<(...a: unknown[]) => void>>();
  const timers: (() => void)[] = [];
  let enemies: Enemy[] = [];
  const enemy = (kind: EnemyKind): Enemy => {
    const e = {
      def: { name: kind, rank: kind === FAMILY.champion ? "champion" : undefined },
      x: 0,
      y: 0,
      destroy: () => (enemies = enemies.filter((o) => o !== e)),
    } as unknown as Enemy;
    return e;
  };
  const faille = {
    lightSeed: null,
    time: {
      now: 0,
      delayedCall: (_ms: number, cb: () => void) => timers.push(cb),
    },
    bus: {
      on: (k: string, cb: (...a: unknown[]) => void) =>
        listeners.set(k, (listeners.get(k) ?? new Set()).add(cb)),
      off: (k: string, cb: (...a: unknown[]) => void) => listeners.get(k)?.delete(cb),
      emit: (k: string, ...a: unknown[]) => listeners.get(k)?.forEach((cb) => cb(...a)),
    },
    enemies: () => enemies,
    companions: () => [],
    banner: () => {},
    flash: () => {},
    fx: { leaves: { explode: () => {} }, puffs: { explode: () => {} } },
  };
  const host = {
    faille,
    over: false,
    spawned: [] as EnemyKind[],
    lightLevels: [] as number[],
    spawn(kind: EnemyKind) {
      this.spawned.push(kind);
      enemies.push(enemy(kind));
    },
    rising: () => 0,
    openGraine: vi.fn(),
    setGraineLight: vi.fn((p: number) => {
      host.lightLevels.push(p);
    }),
    banishEnemies: vi.fn(() => {
      for (const e of enemies) e.destroy();
    }),
    liberate: vi.fn(),
    sfx: () => {},
  };
  return {
    host,
    enemies: () => enemies,
    /** Every monster purified at once, the champion's PURIFY sent first. */
    purifyAll() {
      // destroy() swaps in a new list, so this one stays whole while it runs
      for (const e of enemies) {
        faille.bus.emit(FAILLE_EVENTS.PURIFY, e);
        e.destroy();
      }
    },
    /** Runs the timers due so far (the surge's beat). */
    fire: () => timers.splice(0).forEach((cb) => cb()),
  };
}

const room = {
  depth: 4,
  floor: { w: 20, h: 13 },
  area: {},
} as unknown as LevelRoom;

/** Steps `heart.update` by `step` ms `frames` times. */
const play = (
  heart: { update(t: number): void },
  from: number,
  frames = 40,
  step = 1000,
): number => {
  let t = from;
  for (let i = 0; i < frames; i++) heart.update((t += step));
  return t;
};

describe("Heart", () => {
  let fake: ReturnType<typeof fakeHost>;
  let heart: InstanceType<typeof Heart>;
  const rng = { between: (min: number) => min, frac: () => 0 };

  beforeEach(() => {
    fake = fakeHost();
    heart = new Heart(
      fake.host as unknown as RunHost,
      room,
      { family: FAMILY } as unknown as LevelTerritoryDef,
      rng,
    );
    heart.start();
  });

  it("slowly lights up the Graine after the champion falls, then banishes remaining enemies at full light", () => {
    let t = play(heart, 0);
    expect(fake.host.spawned.at(-1)).toBe(FAMILY.champion);
    expect(fake.host.openGraine).not.toHaveBeenCalled();

    fake.purifyAll();
    expect(fake.host.openGraine).toHaveBeenCalledOnce();
    expect(fake.host.setGraineLight).toHaveBeenCalledWith(0);

    fake.fire();
    const surgeStart = t + 1000;
    heart.update(surgeStart);
    // Halfway through rooting: light is partial, enemies are still alive, not yet liberated.
    const mid = surgeStart + RUN.heart.rootMs / 2;
    heart.update(mid);
    expect(fake.host.lightLevels.at(-1)).toBeCloseTo(0.5, 2);
    expect(fake.enemies().length).toBeGreaterThan(0);
    expect(fake.host.banishEnemies).not.toHaveBeenCalled();
    expect(fake.host.liberate).not.toHaveBeenCalled();

    // Full light reached while enemies remain: they are banished and the territory is freed.
    heart.update(surgeStart + RUN.heart.rootMs);
    expect(fake.host.lightLevels.at(-1)).toBe(1);
    expect(fake.host.banishEnemies).toHaveBeenCalledOnce();
    expect(fake.enemies()).toHaveLength(0);
    expect(fake.host.liberate).toHaveBeenCalledOnce();
  });

  it("paces arrivals across rotations while enemies are still alive", () => {
    const t = play(heart, 0);
    fake.purifyAll();
    fake.fire();
    heart.update(t);
    for (let i = 1; i <= 5; i++) {
      const due = t + i * RUN.heart.spawnEveryMs;
      heart.update(due - 1);
      expect(fake.enemies()).toHaveLength(i - 1);
      heart.update(due);
      expect(fake.enemies()).toHaveLength(i);
    }
  });

  it("shortens only the remaining wait once per clear, not on every empty frame", () => {
    const t = play(heart, 0);
    fake.purifyAll();
    fake.fire();
    heart.update(t);
    const first = t + RUN.heart.spawnEveryMs;
    heart.update(first);
    fake.purifyAll();
    const clear = first + 600;
    heart.update(clear);
    heart.update(clear + 100);
    heart.update(clear + 799);
    expect(fake.enemies()).toHaveLength(0);
    heart.update(clear + 800);
    expect(fake.enemies()).toHaveLength(1);
  });

  it("keeps surge pressure until full light even if the player clears enemies early", () => {
    const t = play(heart, 0);
    fake.purifyAll();
    fake.fire();
    const surgeStart = t + 1000;
    // Clear the first arrival well before rootMs elapses.
    let now = surgeStart;
    heart.update(now);
    for (let i = 0; i < 20; i++) {
      now += 100;
      heart.update(now);
    }
    fake.purifyAll();
    // Next frame is still before rootMs: should not liberate early.
    heart.update(now + 100);
    expect(fake.host.liberate).not.toHaveBeenCalled();
    // Reaching full light finishes the fight.
    heart.update(surgeStart + RUN.heart.rootMs);
    expect(fake.host.liberate).toHaveBeenCalledOnce();
  });

  it("doesn't liberate on the champion fight's own clear, during the beat", () => {
    const t = play(heart, 0);
    fake.purifyAll();
    play(heart, t);
    expect(fake.host.liberate).not.toHaveBeenCalled();
  });

  it("ignores admin N during the beat", () => {
    const t = play(heart, 0);
    fake.purifyAll();
    fake.host.spawn("visqueux");
    heart.skip();
    expect(fake.enemies()).toHaveLength(1);
    fake.purifyAll();
    play(heart, t);
    expect(fake.host.liberate).not.toHaveBeenCalled();
  });

  it("skips the champion phase, then finishes rooting and banishes enemies, with admin N", () => {
    const t = play(heart, 0);
    heart.skip();
    expect(fake.host.openGraine).toHaveBeenCalledOnce();
    fake.fire();
    heart.update(t + 1000);
    heart.update(t + 1000 + RUN.heart.spawnEveryMs);
    expect(fake.enemies().length).toBeGreaterThan(0);
    heart.skip();
    expect(fake.host.banishEnemies).toHaveBeenCalledOnce();
    expect(fake.enemies()).toHaveLength(0);
    expect(fake.host.liberate).toHaveBeenCalledOnce();
  });

  it("starts no surge once the run is lost", () => {
    const t = play(heart, 0);
    fake.purifyAll();
    const before = fake.host.spawned.length;
    fake.host.over = true;
    fake.fire();
    play(heart, t);
    expect(fake.host.spawned).toHaveLength(before);
    expect(fake.host.liberate).not.toHaveBeenCalled();
  });
});
