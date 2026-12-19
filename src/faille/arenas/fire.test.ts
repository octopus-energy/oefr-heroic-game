import { expect, it, vi } from "vitest";
import type { GroundZone } from "../types";
import { fireFits, warnFire } from "./fire";

it("keeps a gap between incoming blasts, burning patches and ember trails", () => {
  const zones = [
    { kind: "fire-warning", x: 0, y: 0, rx: 42, ry: 28 },
    { kind: "fire", x: 200, y: 0, rx: 15, ry: 10 },
  ];
  expect(fireFits(zones, 99, 0, 42)).toBe(false);
  expect(fireFits(zones, 100, 0, 42)).toBe(true);
  expect(fireFits(zones, 200, 42, 12)).toBe(false);
});

it("reserves nearby open ground and skips a blast when no safe spot remains", () => {
  const zones: GroundZone[] = [];
  const telegraph = vi.fn();
  const f = {
    player: { x: 300, y: 290 },
    arena: {
      floor: { left: 280, right: 600, top: 100, bottom: 500 },
      isOpen: (x: number) => x > 350,
    },
    zones,
    addZone(z: GroundZone) {
      zones.push(z);
      return z;
    },
    telegraph,
  };
  // First draw points out of the room, then east, then repeatedly at the reserved spot.
  const random = vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValue(0);
  try {
    const spot = warnFire(f, 42, 28, 1000);
    expect(spot).toMatchObject({ x: 358, y: 300, kind: "fire-warning" });
    expect(spot?.burn).toBeUndefined();
    expect(warnFire(f, 42, 28, 1000)).toBeNull();
    expect(telegraph).toHaveBeenCalledTimes(1);
  } finally {
    random.mockRestore();
  }
});
