import { describe, expect, it } from "vitest";
import type { EnemyKind } from "../enemies";
import { encounterFor, surgeFor, trapLevelAt, type FamilyPlan } from "./encounters";
import type { Rng } from "./generate";
import { RUN } from "./tuning";

const kind = (k: string): EnemyKind => k as EnemyKind;

const PLAN: FamilyPlan = {
  base: kind("visqueux"),
  second: kind("cracheur"),
  mini: kind("grosseFlaque"),
  champion: kind("grandGluant"),
  previous: [],
};
const WITH_PREVIOUS: FamilyPlan = { ...PLAN, previous: [kind("chauveSouris")] };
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

  it("adds reinforcements from previous families at depth 3+", () => {
    const prev = WITH_PREVIOUS.previous[0]!;
    expect(encounterFor("combat", 2, AVG, WITH_PREVIOUS, rng()).spawns).not.toContain(prev);
    expect(encounterFor("combat", 3, AVG, WITH_PREVIOUS, rng()).spawns).toContain(prev);
  });

  it("sizes fights to the room", () => {
    const avg = encounterFor("combat", 2, AVG, PLAN, rng()).spawns.length;
    const big = encounterFor("combat", 2, AVG * 2, PLAN, rng()).spawns.length;
    expect(big).toBeGreaterThan(avg);
    expect(encounterFor("combat", 9, AVG * 3, PLAN, rng()).spawns.length).toBeLessThanOrEqual(
      RUN.encounter.max,
    );
  });

  it("ends the Élite with the mini-boss", () => {
    const s = encounterFor("elite", 4, AVG, PLAN, rng()).spawns;
    expect(s.at(-1)).toBe(PLAN.mini);
    expect(s.filter((k) => k === PLAN.mini)).toHaveLength(1);
  });

  it("ends the Cœur with the champion", () => {
    const s = encounterFor("coeur", 5, AVG, PLAN, rng()).spawns;
    expect(s.at(-1)).toBe(PLAN.champion);
    expect(s.filter((k) => k === PLAN.champion)).toHaveLength(1);
  });

  it("sends a reinforced surge without the champion", () => {
    const w = surgeFor(WITH_PREVIOUS, rng());
    expect(w.reinforced).toBe(true);
    expect(w.elite).toBe(0.1);
    expect(w.spawns).toHaveLength(RUN.encounter.surge);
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
