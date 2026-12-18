import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EnemyKind } from "../enemies";
import type { Enemy } from "../enemy";
import type { LevelRoom, LevelTerritoryDef } from "../level/types";
import { FAILLE_EVENTS } from "../types";
import type { RunHost } from "./types";

// Phaser can't load under Node (it needs a window). Heart only uses it to draw the
// tether, which these fakes never ask for (no Graine sprite), and Burst reaches the
// monster tables through rollElite: both stand in for the real thing here.
vi.mock("phaser", () => ({ default: {} }));
vi.mock("./elite", () => ({ rollElite: () => false }));

const { Heart } = await import("./heart");

const FAMILY = {
  base: "visqueux",
  second: "cracheur",
  mini: "grosseFlaque",
  champion: "grandGluant",
  previous: [],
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
    spawn(kind: EnemyKind) {
      this.spawned.push(kind);
      enemies.push(enemy(kind));
    },
    rising: () => 0,
    openGraine: vi.fn(),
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

/** Enough frames, far enough apart, for the whole queue to rise. */
const play = (heart: { update(t: number): void }, from: number): number => {
  let t = from;
  for (let i = 0; i < 40; i++) heart.update((t += 1000));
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

  it("frees the Graine once the champion is purified, then liberates once the surge is held", () => {
    let t = play(heart, 0);
    expect(fake.host.spawned.at(-1)).toBe(FAMILY.champion);
    expect(fake.host.openGraine).not.toHaveBeenCalled();
    fake.purifyAll();
    expect(fake.host.openGraine).toHaveBeenCalledOnce();
    fake.fire();
    const surge = fake.host.spawned.length;
    t = play(heart, t);
    expect(fake.host.spawned.length).toBeGreaterThan(surge);
    expect(fake.host.spawned.slice(surge)).not.toContain(FAMILY.champion);
    expect(fake.host.liberate).not.toHaveBeenCalled();
    fake.purifyAll();
    heart.update(t + 1000);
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

  it("skips the champion phase, then the surge, with admin N", () => {
    let t = play(heart, 0);
    heart.skip();
    expect(fake.host.openGraine).toHaveBeenCalledOnce();
    fake.fire();
    t = play(heart, t);
    heart.skip();
    heart.update(t + 1000);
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
