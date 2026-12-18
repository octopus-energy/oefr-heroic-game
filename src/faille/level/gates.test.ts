import { describe, expect, it } from "vitest";
import { escapeGate, groupDoors } from "./gates";
import {
  generateLevel,
  type DoorCell,
  type LevelPlan,
  type LevelRequest,
  type Rng,
} from "./generate";
import { RUN } from "./tuning";

const rng = (seed: number): Rng => {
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

/** The level of seed `n`: its first draw uses rng(n), a derived seed a hash of its name. */
const gen = (req: LevelRequest, n: number): LevelPlan => generateLevel(req, String(n), rngOf).plan;

const rngOf = (seed: string): Rng =>
  rng(
    /^\d+$/.test(seed)
      ? Number(seed)
      : [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261),
  );

describe("groupDoors", () => {
  it("makes one gate per corridor end, as wide as the corridor", () => {
    for (let s = 1; s <= 20; s++) {
      const plan = gen({ shape: { kind: "full" }, withPrison: true, pieces: [] }, s);
      const cells = plan.rooms.flatMap((r) => r.doors);
      const gates = groupDoors(cells);
      const ends = plan.rooms.reduce((n, r) => n + new Set(r.doors.map((d) => d.to)).size, 0);
      expect(gates).toHaveLength(ends);
      for (const gate of gates) {
        expect(gate).toHaveLength(RUN.corridor.width);
        expect(new Set(gate.map((d) => `${d.side}${d.to}`)).size).toBe(1);
      }
      expect(gates.flat()).toHaveLength(cells.length);
    }
  });

  it("keeps apart neighbouring cells that lead to different rooms", () => {
    const cells: DoorCell[] = [
      { c: 4, r: 0, side: "s", to: 1 },
      { c: 5, r: 0, side: "s", to: 1 },
      { c: 6, r: 0, side: "s", to: 2 },
    ];
    expect(groupDoors(cells).map((g) => g.length)).toEqual([2, 1]);
  });
});

describe("escapeGate", () => {
  const gate = { x: 64, y: 32, w: 96, h: 32 };
  const push = 20;

  it("leaves alone a body clear of the doorway", () => {
    expect(escapeGate("n", gate, { x: 80, y: 70, w: 14, h: 10 }, push, 2)).toBeNull();
    // touching the edge is not overlapping
    expect(escapeGate("n", gate, { x: 80, y: 64, w: 14, h: 10 }, push, 2)).toBeNull();
  });

  it("pushes a body in the doorway into the room, clear of the gate", () => {
    for (const side of ["n", "s", "e", "w"] as const)
      for (const body of [
        { x: 70, y: 28, w: 14, h: 10 },
        { x: 100, y: 40, w: 14, h: 10 },
        { x: 150, y: 58, w: 14, h: 10 },
      ]) {
        const move = escapeGate(side, gate, body, push, 2)!;
        expect(Math.hypot(...move)).toBeGreaterThanOrEqual(push);
        const b = { ...body, x: body.x + move[0], y: body.y + move[1] };
        const inward = {
          n: b.y >= gate.y + gate.h,
          s: b.y + b.h <= gate.y,
          e: b.x + b.w <= gate.x,
          w: b.x >= gate.x + gate.w,
        };
        expect(inward[side]).toBe(true);
      }
  });
});
