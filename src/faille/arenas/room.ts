import Phaser from "phaser";
import { addCap, addContactShadows } from "../../autotile";
import { lit } from "../../fx/render";
import { TILE_SIZE as T, WALL } from "../../sprites";

// A 3/4-view room from an ASCII map, shared by the territories: weighted floor
// tiles, autotiled wall caps, 2-tile faces and 1-tile pillar faces, contact
// shadows and colliders tucked under the wall tops.
//
//   # wall mass (cap)   f face, 2 tiles tall   s face, 1 tile (pillars)   . floor
//   ' ' void between a level's rooms: not drawn, no collider; caps autotile into it
//       as if it were more wall, so the wall tops run off into the dark
//   D door (floor; the level's root gates close it)
//   any other character is floor too, left for the territory to dress (water, rails...)

export interface RoomOpts {
  map: string[];
  rnd: Phaser.Math.RandomDataGenerator;
  /** Floor sheet and [frame, weight] pairs to scatter. */
  floorSheet: string;
  floorFrames: [frame: number, weight: number][];
  /** A sheet laid out like `walls` (see WALL), recoloured per territory. */
  wallSheet: string;
}

export interface FaceRun {
  c: number;
  r: number;
  /** Face variant: 0-2 plain, 3 crack, 4 fossil, 5 tar. */
  v: number;
  level: number;
}

export interface Room {
  solids: Phaser.Physics.Arcade.StaticGroup;
  /** Rectangles actors can't stand in (walls and solid props). */
  blocked: Phaser.Geom.Rectangle[];
  cols: number;
  rows: number;
  width: number;
  height: number;
  /** Walkable interior below the north wall (a single room's: a level computes its own per room). */
  floor: Phaser.Geom.Rectangle;
  faceRuns: FaceRun[];
  /** Floor cells drawn with a given frame (to hang vents, drains, glows on). */
  cellsWith(frame: number): [x: number, y: number][];
  cell(c: number, r: number): string;
  /** Block a solid prop footprint at its feet. */
  addSolid(x: number, y: number, w: number, h: number): void;
  isOpen(x: number, y: number): boolean;
}

export function buildRoom(scene: Phaser.Scene, opts: RoomOpts): Room {
  const { map, rnd } = opts;
  const cols = map[0]!.length;
  const rows = map.length;
  const cell = (c: number, r: number): string => map[r]?.[c] ?? "#";
  const isWall = (c: number, r: number): boolean => cell(c, r) === "#";
  const isFace = (c: number, r: number): boolean => cell(c, r) === "f" || cell(c, r) === "s";
  const isSolid = (c: number, r: number): boolean => isWall(c, r) || isFace(c, r);
  const isVoid = (c: number, r: number): boolean => cell(c, r) === " ";
  /** Wall mass for the cap autotiling: walls, and the void they run off into. */
  const isMass = (c: number, r: number): boolean => isWall(c, r) || isVoid(c, r);
  const isWalkable = (c: number, r: number): boolean => !isSolid(c, r) && !isVoid(c, r);
  /** Y of the foot of the wall block that contains (c, r): its draw depth. */
  const blockBottom = (c: number, r: number): number => {
    let row = r;
    while (row < rows && isSolid(c, row)) row++;
    return row * T;
  };

  const solids = scene.physics.add.staticGroup();
  const blocked: Phaser.Geom.Rectangle[] = [];
  const drawn = new Map<number, [number, number][]>();

  // --- Floor ---------------------------------------------------------------
  const totalW = opts.floorFrames.reduce((s, [, w]) => s + w, 0);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isWalkable(c, r)) continue;
      let roll = rnd.frac() * totalW;
      let frame = opts.floorFrames[0]![0];
      for (const [f, w] of opts.floorFrames) {
        if ((roll -= w) < 0) {
          frame = f;
          break;
        }
      }
      const list = drawn.get(frame) ?? [];
      list.push([c * T + T / 2, r * T + T / 2]);
      drawn.set(frame, list);
      lit(
        scene.add
          .image(c * T, r * T, opts.floorSheet, frame)
          .setOrigin(0)
          .setDepth(0),
      );
    }
  }

  // --- Walls: caps, faces, inner-corner nubs, contact shadows --------------
  const faceRuns: FaceRun[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = cell(c, r);
      const depth = blockBottom(c, r) + 2;
      if (ch === "#") {
        addCap(scene, opts.wallSheet, WALL.cap, WALL.nub, c, r, isMass, depth);
      } else if (isFace(c, r)) {
        const roll = rnd.frac();
        let frame: number;
        if (ch === "s") {
          frame = WALL.faceSingle + (roll < 0.15 ? 2 : roll < 0.27 ? 3 : rnd.between(0, 1));
        } else {
          const level = isWall(c, r - 1) ? 0 : 1;
          const v = roll < 0.08 ? 3 : roll < 0.15 ? 4 : roll < 0.24 ? 5 : rnd.between(0, 2);
          frame = (level ? WALL.faceBottom : WALL.faceTop) + v;
          faceRuns.push({ c, r, v, level });
        }
        lit(
          scene.add
            .image(c * T, r * T, opts.wallSheet, frame)
            .setOrigin(0)
            .setDepth(depth),
        );
      }
      // floor darkens at the foot of walls (light can't reach under the overhang)
      if (isWalkable(c, r))
        addContactShadows(scene, c, r, {
          north: isFace(c, r - 1) ? 0.8 : 0,
          west: isSolid(c - 1, r) ? 0.45 : 0,
          east: isSolid(c + 1, r) ? 0.45 : 0,
        });
    }
  }

  // Collision: one zone per horizontal run of solid cells. Caps facing the
  // floor give 14 px so actors can tuck their feet behind the wall top.
  const tuckOf = (c: number, r: number) => (isWall(c, r) && isWalkable(c, r - 1) && r > 0 ? 14 : 0);
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (!isSolid(c, r)) {
        c++;
        continue;
      }
      const tuck = tuckOf(c, r);
      let end = c;
      while (end + 1 < cols && isSolid(end + 1, r) && tuckOf(end + 1, r) === tuck) end++;
      const x = c * T;
      const y = r * T + tuck;
      const w = (end - c + 1) * T;
      const h = T - tuck;
      solids.add(scene.add.zone(x + w / 2, y + h / 2, w, h));
      blocked.push(new Phaser.Geom.Rectangle(x, y, w, h));
      c = end + 1;
    }
  }

  const width = cols * T;
  const height = rows * T;
  // first floor row below the north faces
  let top = 0;
  while (top < rows && isSolid(1, top)) top++;
  const floor = new Phaser.Geom.Rectangle(T, top * T, width - 2 * T, height - (top + 1) * T);

  return {
    solids,
    blocked,
    cols,
    rows,
    width,
    height,
    floor,
    faceRuns,
    cell,
    cellsWith: (frame) => drawn.get(frame) ?? [],
    addSolid(x, y, w, h) {
      solids.add(scene.add.zone(x, y, w, h));
      blocked.push(new Phaser.Geom.Rectangle(x - w / 2, y - h / 2, w, h));
    },
    isOpen(x, y) {
      if (!isWalkable(Math.floor(x / T), Math.floor(y / T))) return false;
      return !blocked.some((b) => b.contains(x, y) || b.contains(x, y - 8));
    },
  };
}
