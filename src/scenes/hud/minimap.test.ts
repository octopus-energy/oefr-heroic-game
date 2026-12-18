import { describe, expect, it } from "vitest";
import { minimapSize, type MinimapRoom } from "./minimap";

const room = (id: number, x: number, y: number): MinimapRoom => ({
  id,
  x,
  y,
  w: 16,
  h: 14,
  role: "combat",
  visited: true,
  current: false,
  doors: [],
});

describe("minimapSize", () => {
  it("keeps one pixel per tile on a small level", () => {
    expect(minimapSize({ cols: 60, rows: 40, rooms: [room(0, 0, 0)] })).toEqual({ w: 64, h: 44 });
  });

  it("shrinks the biggest levels into the HUD corner", () => {
    for (const [cols, rows] of [
      [108, 88],
      [208, 188],
      [300, 40],
    ] as const) {
      const { w, h } = minimapSize({ cols, rows, rooms: [room(0, 0, 0)] });
      expect(w).toBeLessThanOrEqual(96 + 4);
      expect(h).toBeLessThanOrEqual(64 + 4);
    }
  });

  it("doesn't rescale as rooms are revealed", () => {
    const level = { cols: 208, rows: 188 };
    expect(minimapSize({ ...level, rooms: [room(0, 0, 0)] })).toEqual(
      minimapSize({ ...level, rooms: [room(0, 0, 0), room(1, 150, 120), room(2, 190, 170)] }),
    );
  });
});
