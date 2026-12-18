import type Phaser from "phaser";
import type { RoomRole } from "../../faille/level/generate";

// The level's map in the HUD's top right corner: rooms seen so far, the ones
// next to them, and the corridors between. Coordinates are in tiles. The panel
// covers the whole level from the start, so nothing moves or rescales as rooms
// are revealed.

const MINIMAP = {
  /** Screen pixels per tile, at most: a big level shrinks to fit `box`. */
  scale: 1,
  /** Largest map in px, panel padding excluded: clear of the team order above it and the touch buttons. */
  box: { w: 96, h: 64 },
  /** Fill of a room Constantine has been in. */
  visited: 0x5e4d7d,
  /** Fill of the room he stands in. */
  current: 0xf0ffff,
  /** Outline of a room next to a visited one, not entered yet. */
  seen: 0x7a6aa8,
  /** Corridor line between two door centres. */
  corridor: 0x5e4d7d,
  /** Backing panel, so the map reads over the world's glow. */
  backdrop: 0x100030,
  backdropAlpha: 0.55,
  /** Padding of the backing panel, px. */
  pad: 2,
  /** Dot radius of a role marker, px. */
  dot: 1.5,
};

/** Roles with a dot: what is worth walking to. */
const ROLE_DOT: Partial<Record<RoomRole, number>> = {
  elite: 0xf050f8,
  coeur: 0xf050f8,
  prison: 0xffd23f,
  tresor: 0x5fd35f,
};

/** One door, at its centre tile, leading to the room `to`. */
export interface MinimapDoor {
  x: number;
  y: number;
  to: number;
}

export interface MinimapRoom {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  role: RoomRole;
  visited: boolean;
  current: boolean;
  doors: MinimapDoor[];
}

/** What the HUD map shows: the whole level's size in tiles, and the rooms seen so far. */
export interface MinimapView {
  cols: number;
  rows: number;
  rooms: MinimapRoom[];
}

/** Screen pixels per tile for a level of `cols` × `rows` tiles. */
const scaleOf = (cols: number, rows: number): number =>
  Math.min(MINIMAP.scale, MINIMAP.box.w / cols, MINIMAP.box.h / rows);

/** Size in px of the map `drawMinimap` draws, backing panel included. */
export function minimapSize({ cols, rows }: MinimapView): { w: number; h: number } {
  const s = scaleOf(cols, rows);
  return {
    w: Math.ceil(cols * s) + MINIMAP.pad * 2,
    h: Math.ceil(rows * s) + MINIMAP.pad * 2,
  };
}

/** Draws the level's map with its top-left corner at (x, y). */
export function drawMinimap(
  g: Phaser.GameObjects.Graphics,
  view: MinimapView,
  x: number,
  y: number,
): void {
  const { rooms } = view;
  if (!rooms.length) return;
  const s = scaleOf(view.cols, view.rows);
  const size = minimapSize(view);
  const px = (tx: number): number => x + MINIMAP.pad + tx * s;
  const py = (ty: number): number => y + MINIMAP.pad + ty * s;

  g.fillStyle(MINIMAP.backdrop, MINIMAP.backdropAlpha).fillRect(x, y, size.w, size.h);

  // a corridor shows once one end has been entered; each is drawn from its lower id
  const byId = new Map(rooms.map((r) => [r.id, r]));
  g.lineStyle(1, MINIMAP.corridor);
  for (const r of rooms) {
    for (const d of r.doors) {
      const other = byId.get(d.to);
      const back = other?.doors.find((o) => o.to === r.id);
      if (!other || !back || r.id > other.id || !(r.visited || other.visited)) continue;
      g.lineBetween(px(d.x), py(d.y), px(back.x), py(back.y));
    }
  }

  for (const r of rooms) {
    if (r.visited) {
      g.fillStyle(r.current ? MINIMAP.current : MINIMAP.visited).fillRect(
        px(r.x),
        py(r.y),
        r.w * s,
        r.h * s,
      );
    } else {
      g.lineStyle(1, MINIMAP.seen).strokeRect(
        px(r.x) + 0.5,
        py(r.y) + 0.5,
        r.w * s - 1,
        r.h * s - 1,
      );
    }
    const dot = ROLE_DOT[r.role];
    if (dot !== undefined) {
      g.fillStyle(dot).fillCircle(px(r.x + r.w / 2), py(r.y + r.h / 2), MINIMAP.dot);
    }
  }
}
