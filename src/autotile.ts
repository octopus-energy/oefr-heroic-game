import type Phaser from "phaser";
import { lit } from "./fx/render";
import { TILE_SIZE as T } from "./sprites";

// 3/4-view wall tops shared by the Faille Noire walls and the Sanctuaire hedges.

export type CellTest = (c: number, r: number) => boolean;

/** 4-bit mask of the neighbours of the same kind: N=1 E=2 S=4 W=8. */
export function neighbourMask(same: CellTest, c: number, r: number): number {
  return (
    (same(c, r - 1) ? 1 : 0) |
    (same(c + 1, r) ? 2 : 0) |
    (same(c, r + 1) ? 4 : 0) |
    (same(c - 1, r) ? 8 : 0)
  );
}

/**
 * Place the cap of cell (c, r), `cap + mask`, plus the inner-corner nubs that
 * fill the notch where two sides join but the diagonal is open. The four nub
 * frames follow `nub` in NE, SE, SW, NW order.
 */
export function addCap(
  scene: Phaser.Scene,
  texture: string,
  cap: number,
  nub: number,
  c: number,
  r: number,
  same: CellTest,
  depth: number,
): void {
  const mask = neighbourMask(same, c, r);
  const place = (frame: number) =>
    lit(
      scene.add
        .image(c * T, r * T, texture, frame)
        .setOrigin(0)
        .setDepth(depth),
    );
  place(cap + mask);
  const corners: [sides: number, dc: number, dr: number][] = [
    [1 | 2, 1, -1],
    [2 | 4, 1, 1],
    [4 | 8, -1, 1],
    [8 | 1, -1, -1],
  ];
  corners.forEach(([sides, dc, dr], i) => {
    if ((mask & sides) === sides && !same(c + dc, r + dr)) place(nub + i);
  });
}

/**
 * Soft gradients on floor cell (c, r) where something tall stands to its north,
 * west or east: light can't reach under the overhang. Each value is the shadow
 * length as a fraction of a tile; leave it out for no shadow on that side.
 */
export function addContactShadows(
  scene: Phaser.Scene,
  c: number,
  r: number,
  { north, west, east }: { north?: number; west?: number; east?: number },
): void {
  const shade = (x: number, y: number, angle: number, length: number) =>
    scene.add
      .image(x, y, "gradient")
      .setOrigin(0)
      .setAngle(angle)
      .setScale(T / 8, length)
      .setDepth(1);
  if (north) shade(c * T, r * T, 0, north);
  if (west) shade(c * T, (r + 1) * T, -90, west);
  if (east) shade((c + 1) * T, r * T, 90, east);
}
