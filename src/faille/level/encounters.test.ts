import { describe, expect, it } from "vitest";
import type { EnemyKind } from "../enemies";
import { encounterFor, roomPace, surgeFor, trapLevelAt, type FamilyPlan } from "./encounters";
import type { Rng } from "./generate";
import { RUN } from "./tuning";

const kind = (k: string): EnemyKind => k as EnemyKind;

const PLAN: FamilyPlan = {
  base: kind("visqueux"),
  second: kind("cracheur"),
  mini: kind("grosseFlaque"),
  champion: kind("grandGluant"),
};
const AVG = RUN.encounter.avgFloorTiles;

/** mulberry32, as in generate.test.ts. */
const rng = (seed = 7): Rng => {
  let a = seed >>> 0;
  const frac = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { frac, between: (min, max) => min + Math.floor(frac() * (max - min + 1)) };
};

describe("encounters", () => {
  it("sends only the base monster in the first combat", () => {
    const w = encounterFor("combat", 1, AVG, PLAN, rng());
    expect(w.spawns.length).toBeGreaterThan(0);
    expect(w.spawns.every((k) => k === PLAN.base)).toBe(true);
  });

  it("mixes in the second monster deeper", () => {
    expect(encounterFor("combat", 2, AVG, PLAN, rng()).spawns).toContain(PLAN.second);
  });

  it("interpolates room duration, interval and capacity from the floor area", () => {
    expect(roomPace("combat", 48)).toEqual({ durationMs: 10000, intervalMs: 1650, cap: 3 });
    expect(roomPace("combat", 110)).toEqual({ durationMs: 12500, intervalMs: 1575, cap: 4 });
    expect(roomPace("combat", 352)).toEqual({ durationMs: 20000, intervalMs: 1200, cap: 8 });
    expect(roomPace("elite", 175)).toEqual({ durationMs: 25000, intervalMs: 1800, cap: 5 });
  });

  it("sends at least eight prison guards and scales the queue with floor area", () => {
    const smallFloor = RUN.floor.min[0] * RUN.floor.min[1];
    const largeFloor = RUN.floor.max[0] * RUN.floor.max[1];
    const small = encounterFor("prison", 2, smallFloor, PLAN, rng()).spawns.length;
    const avg = encounterFor("prison", 2, AVG, PLAN, rng()).spawns.length;
    const big = encounterFor("prison", 2, largeFloor, PLAN, rng()).spawns.length;
    expect(small).toBe(8);
    expect(small).toBeLessThan(avg);
    expect(big).toBeGreaterThan(avg);
    expect(avg).toBe(13);
    expect(encounterFor("prison", 9, AVG * 3, PLAN, rng()).spawns.length).toBeLessThanOrEqual(
      RUN.encounter.max + RUN.encounter.prisonReserves,
    );
  });

  it("opens the Élite with the mini-boss", () => {
    const s = encounterFor("elite", 4, AVG, PLAN, rng()).spawns;
    expect(s[0]).toBe(PLAN.mini);
    expect(s.filter((k) => k === PLAN.mini)).toHaveLength(1);
  });

  it("ends the Cœur with the champion", () => {
    const s = encounterFor("coeur", 5, AVG, PLAN, rng()).spawns;
    expect(s.at(-1)).toBe(PLAN.champion);
    expect(s.filter((k) => k === PLAN.champion)).toHaveLength(1);
  });

  it("sends a reinforced surge without the champion", () => {
    const w = surgeFor(PLAN, rng());
    expect(w.reinforced).toBe(true);
    expect(w.elite).toBe(0.1);
    expect(w.spawns).toEqual(expect.arrayContaining([PLAN.base, PLAN.second]));
    expect(w.spawns).not.toContain(PLAN.champion);
    expect(w.spawns).not.toContain(PLAN.mini);
  });

  it("raises the trap with depth", () => {
    expect(trapLevelAt(1, 4, "combat")).toBe(0.25);
    expect(trapLevelAt(4, 4, "elite")).toBe(0.85);
    expect(trapLevelAt(5, 4, "coeur")).toBe(1);
    const levels = [1, 2, 3, 4].map((d) => trapLevelAt(d, 4, "combat"));
    for (let i = 1; i < levels.length; i++)
      expect(levels[i]!).toBeGreaterThanOrEqual(levels[i - 1]!);
  });
});
