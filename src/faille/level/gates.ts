import type { DoorCell } from "./generate";

// The geometry of the root gates, without Phaser so it can be tested: which door
// cells close together, and where an actor caught in a closing doorway goes.

/** A rectangle in pixels, top-left and size. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One step into the room, from a door in its `side` wall. */
const INWARD: Record<DoorCell["side"], [dx: number, dy: number]> = {
  n: [0, 1],
  s: [0, -1],
  e: [-1, 0],
  w: [1, 0],
};

const cellKey = (c: number, r: number): string => `${c},${r}`;

/**
 * Door cells grouped into one run per corridor end: neighbours along the wall
 * with the same side and the same room on the other side.
 */
export function groupDoors(cells: DoorCell[]): DoorCell[][] {
  const left = new Map(cells.map((d) => [cellKey(d.c, d.r), d]));
  const runs: DoorCell[][] = [];
  for (const start of cells) {
    if (!left.delete(cellKey(start.c, start.r))) continue;
    const run = [start];
    const along = start.side === "n" || start.side === "s" ? [1, 0] : [0, 1];
    for (const dir of [1, -1])
      for (let k = 1; ; k++) {
        const key = cellKey(start.c + along[0]! * k * dir, start.r + along[1]! * k * dir);
        const next = left.get(key);
        if (!next || next.side !== start.side || next.to !== start.to) break;
        left.delete(key);
        run.push(next);
      }
    runs.push(run);
  }
  return runs;
}

/**
 * How far to move a body overlapping a closing doorway (`gate`, in a `side`
 * wall) so it stands in the room, clear of the gate: at least `push` px, more
 * if it is deeper in the doorway. Null when it doesn't touch the doorway.
 */
export function escapeGate(
  side: DoorCell["side"],
  gate: Box,
  body: Box,
  push: number,
  clearance: number,
): [dx: number, dy: number] | null {
  const overlaps =
    body.x < gate.x + gate.w &&
    gate.x < body.x + body.w &&
    body.y < gate.y + gate.h &&
    gate.y < body.y + body.h;
  if (!overlaps) return null;
  // how far the body's trailing edge reaches into the doorway
  const depth = {
    n: gate.y + gate.h - body.y,
    s: body.y + body.h - gate.y,
    e: body.x + body.w - gate.x,
    w: gate.x + gate.w - body.x,
  }[side];
  const shift = Math.max(push, depth + clearance);
  const [dx, dy] = INWARD[side];
  return [dx * shift, dy * shift];
}
