import { expect, it, vi } from "vitest";
import type { EnemyKind } from "../enemies";
import type { LevelRoom } from "../level/types";
import { Burst } from "./burst";
import type { RunHost } from "./types";

vi.mock("./elite", () => ({ rollElite: () => false }));

function fight(role: "combat" | "elite" | "prison") {
  const enemies: { def: { rank?: "mini" } }[] = [];
  const spawned: EnemyKind[] = [];
  const rising = vi.fn(() => 0);
  const host = {
    faille: { enemies: () => enemies, time: { now: 0 } },
    rising,
    spawn(kind: EnemyKind) {
      spawned.push(kind);
      enemies.push({ def: kind === "grosseFlaque" ? { rank: "mini" } : {} });
    },
  };
  const burst = new Burst(host as unknown as RunHost);
  const room = { role, depth: 2, floor: { w: 10, h: 7 } } as LevelRoom;
  burst.start(
    {
      spawns:
        role === "prison"
          ? Array.from({ length: 8 }, () => "visqueux" as const)
          : role === "combat"
            ? ["visqueux"]
            : ["grosseFlaque", "visqueux"],
      reinforced: false,
      elite: 0,
    },
    room,
  );
  let time = 0;
  return {
    enemies,
    spawned,
    rising,
    step: (delta: number) => burst.update((time += delta), delta),
  };
}

it("holds prison reserves until there is space and requires the final guard to fall", () => {
  const { step, enemies, spawned, rising } = fight("prison");
  rising.mockReturnValue(1);
  for (let i = 0; i < 5; i++) step(1000);
  expect(spawned).toHaveLength(3);
  rising.mockReturnValue(0);
  step(1000);
  expect(spawned).toHaveLength(4);
  enemies.length = 0;
  for (let i = 0; i < 4; i++) expect(step(1000)).toBe(false);
  expect(spawned).toHaveLength(8);
  enemies.length = 0;
  expect(step(1000)).toBe(true);
});

it("accelerates once on clearing, slows near capacity and pauses for rising enemies", () => {
  const { step, enemies, spawned, rising } = fight("combat");
  step(300);
  enemies.length = 0;
  expect(step(800)).toBe(false);
  step(679);
  expect(spawned).toHaveLength(1);
  step(1);
  step(1650);
  expect(spawned).toHaveLength(3);
  rising.mockReturnValue(1);
  step(2400);
  expect(spawned).toHaveLength(3);
  rising.mockReturnValue(0);
  step(2144);
  expect(spawned).toHaveLength(3);
  step(2);
  expect(spawned).toHaveLength(4);
});

it("ends spawning at expiry but waits for the last fissure and enemy", () => {
  const { step, enemies, spawned, rising } = fight("combat");
  step(300);
  expect(step(9700)).toBe(false);
  enemies.length = 0;
  rising.mockReturnValue(1);
  expect(step(2000)).toBe(false);
  rising.mockReturnValue(0);
  expect(step(1)).toBe(true);
  expect(spawned).toHaveLength(1);
});

it("opens with one mini-boss, counts split pieces and requires the boss to fall", () => {
  const { step, enemies, spawned } = fight("elite");
  expect(spawned).toEqual(["grosseFlaque"]);
  for (let i = 0; i < 5; i++) enemies.push({ def: {} });
  step(2000);
  expect(spawned).toHaveLength(1);
  enemies.length = 1;
  step(1800);
  expect(spawned).toEqual(["grosseFlaque", "visqueux"]);
  enemies.length = 1;
  expect(step(18200)).toBe(false);
  enemies.length = 0;
  expect(step(1)).toBe(true);
});
