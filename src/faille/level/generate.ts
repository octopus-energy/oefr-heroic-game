import { RUN } from "./tuning";

// The level generator: a tree of 3/4-view rooms joined by corridors, drawn as
// one ASCII map for buildRoom. Pure code (no Phaser) so it can be tested and
// seeded: the same Rng sequence always gives the same level.
//
// Rooms sit one per cell of a coarse grid, so they never overlap. The main path
// is a self-avoiding walk across the grid; side rooms take a free cell next to
// it. Offsets inside the cells are solved so every corridor stays short.

export type RoomRole = "entree" | "combat" | "prison" | "tresor" | "elite" | "coeur";

/** Satisfied by Phaser.Math.RandomDataGenerator. */
export interface Rng {
  between(min: number, max: number): number;
  frac(): number;
}

export interface TileRect {
  c: number;
  r: number;
  w: number;
  h: number;
}

export interface DoorCell {
  c: number;
  r: number;
  side: "n" | "s" | "e" | "w";
  to: number;
}

export interface PlannedRoom {
  id: number;
  role: RoomRole;
  /** Index along the main path (Entrée 0); a side room takes its parent's depth. */
  depth: number;
  parent: number | null;
  /** Walls included. */
  bounds: TileRect;
  /** Walkable interior, below the north faces. */
  floor: TileRect;
  doors: DoorCell[];
  /** Set pieces stamped in this room, top-left in tiles. */
  pieces: { id: string; c: number; r: number }[];
}

export interface SetPieceSpec {
  id: string;
  /** ASCII stamped into the floor; '.' keeps the floor, any other char replaces it. */
  stamp: string[];
  /** Roles it may appear in. */
  roles: RoomRole[] | "any";
  /** Roles that must contain it (e.g. the Marais Cœur and its islets). */
  required?: RoomRole[];
  /** Most copies per level (default 1). */
  max?: number;
  /** "center": stamped in the middle of the room's floor (the Graine's dais), never at random. */
  anchor?: "center";
}

export type LevelShape = { kind: "full" } | { kind: "short"; to: RoomRole };

export interface LevelRequest {
  shape: LevelShape;
  /** False once the territory's companion is rescued: no Prison room. */
  withPrison: boolean;
  pieces: SetPieceSpec[];
}

export interface LevelPlan {
  /** For buildRoom: '#' wall, 'f' face, '.' floor, ' ' void, 'D' door, plus set-piece chars. */
  map: string[];
  cols: number;
  rows: number;
  rooms: PlannedRoom[];
}

type Tuning = typeof RUN;
type RoomShape = keyof Tuning["roomShapes"];
type Side = DoorCell["side"];

/** Size profiles each role draws from, so rooms vary noticeably across a run. */
const ROLE_SHAPES: Record<Exclude<RoomRole, "coeur">, readonly RoomShape[]> = {
  entree: ["small", "medium"],
  tresor: ["small", "medium"],
  prison: ["small", "medium", "wide", "tall"],
  combat: ["small", "medium", "large", "wide", "tall"],
  elite: ["medium", "large", "wide", "tall"],
};

/** Rules of the 3/4 view and of play that hold for every run (the tuning is in RUN). */
const LAYOUT = {
  /** Rows above a room's floor: the cap row and the two-tile north face. */
  northWall: 3,
  /** Shortest corridor between two rooms, so a door never opens onto the next room's wall. */
  minCorridor: 2,
  /** Floor tiles kept free between a door and a set piece, so the way in stays open. */
  doorClearance: 2,
  /** Floor tiles kept free between two set pieces. */
  pieceSpacing: 1,
} as const;

/** Rooms that Prison and Trésor may hang off: the main path before the Élite. */
const SIDE_HOSTS: ReadonlySet<RoomRole> = new Set(["entree", "combat"]);

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

interface Node {
  role: RoomRole;
  depth: number;
  parent: number | null;
  /** A side room (Prison, Trésor), off the main path. */
  side: boolean;
  /** Grid cell. */
  g: [number, number];
  /** Bounds size in tiles, walls included. */
  size: [number, number];
}

interface Box {
  bounds: TileRect;
  floor: TileRect;
}

/** A straight stretch of corridor floor, outside the rooms. */
interface Leg extends TileRect {
  axis: "h" | "v";
}

/** Where a corridor opens into a room: the door cells in its wall. */
interface End {
  room: number;
  side: Side;
  cells: [c: number, r: number][];
}

interface Corridor {
  legs: Leg[];
  ends: [End, End];
}

interface Placed extends TileRect {
  id: string;
}

const key = (g: readonly [number, number]): string => `${g[0]},${g[1]}`;
const right = (t: TileRect): number => t.c + t.w - 1;
const bottom = (t: TileRect): number => t.r + t.h - 1;
const contains = (t: TileRect, c: number, r: number): boolean =>
  c >= t.c && c <= right(t) && r >= t.r && r <= bottom(t);
const intersects = (a: TileRect, b: TileRect): boolean =>
  a.c <= right(b) && b.c <= right(a) && a.r <= bottom(b) && b.r <= bottom(a);
const grow = (t: TileRect, n: number): TileRect => ({
  c: t.c - n,
  r: t.r - n,
  w: t.w + 2 * n,
  h: t.h + 2 * n,
});

const pick = <T>(rng: Rng, list: readonly T[]): T => list[rng.between(0, list.length - 1)]!;

const shuffle = <T>(rng: Rng, list: T[]): T[] => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rng.between(0, i);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
};

const pieceSize = (p: SetPieceSpec): [number, number] => [
  Math.max(0, ...p.stamp.map((row) => row.length)),
  p.stamp.length,
];

/**
 * The level of `seed`, drawn with `rngOf(seed)`. A seed none of whose layouts fits
 * moves on to derived seeds (`seed/retry1`, `seed/retry2`...), so a tuning change
 * can't leave a run without a level. Returns the plan and the Rng it used, which
 * goes on to dress the level.
 */
export function generateLevel<R extends Rng>(
  req: LevelRequest,
  seed: string,
  rngOf: (seed: string) => R,
  tuning: typeof RUN = RUN,
): { plan: LevelPlan; rng: R } {
  const [maxW, maxH] = tuning.floor.max;
  for (const p of req.pieces) {
    const [w, h] = pieceSize(p);
    if (w > maxW || h > maxH)
      throw new Error(
        `level: set piece "${p.id}" (${w}x${h}) is larger than the biggest room floor (${maxW}x${maxH})`,
      );
  }
  for (let k = 0; k <= tuning.reseeds; k++) {
    const rng = rngOf(k ? `${seed}/retry${k}` : seed);
    const plan = layoutLevel(req, rng, tuning);
    if (plan) return { plan, rng };
  }
  throw new Error(`level: no layout for seed "${seed}" or its ${tuning.reseeds} retries`);
}

/** One seed's level: its main path, then up to `attempts` layouts of it. */
function layoutLevel(req: LevelRequest, rng: Rng, tuning: Tuning): LevelPlan | null {
  const main = mainPath(req.shape, rng, tuning);
  const sides: RoomRole[] =
    req.shape.kind === "full" ? (req.withPrison ? ["prison", "tresor"] : ["tresor"]) : [];
  for (let i = 0; i < tuning.attempts; i++) {
    const plan = tryLayout(main, sides, req.pieces, rng, tuning);
    if (plan) return plan;
  }
  return null;
}

/**
 * A short level (a resume at the Cœur, or the ?room= test switch) is a straight path
 * from the Entrée to its target, then whatever must follow it to stay winnable: the
 * Cœur behind the Élite. Prison and Trésor sit on that path rather than off it, so
 * they are the first room past the Entrée and the run can't walk around them.
 */
function mainPath(shape: LevelShape, rng: Rng, t: Tuning): RoomRole[] {
  if (shape.kind === "short") {
    if (shape.to === "coeur") return ["entree", "coeur"];
    if (shape.to === "elite") return ["entree", "elite", "coeur"];
    return ["entree", shape.to, "elite", "coeur"];
  }
  const combats = rng.between(t.combatRooms[0], t.combatRooms[1]);
  return ["entree", ...Array.from({ length: combats }, (): RoomRole => "combat"), "elite", "coeur"];
}

function tryLayout(
  main: RoomRole[],
  sides: RoomRole[],
  pieces: SetPieceSpec[],
  rng: Rng,
  t: Tuning,
): LevelPlan | null {
  const nodes = walkGrid(main, sides, rng);
  if (!nodes) return null;
  sizeRooms(nodes, pieces, rng, t);
  const ox = solveAxis(nodes, 0, rng, t);
  const oy = solveAxis(nodes, 1, rng, t);
  if (!ox || !oy) return null;
  const boxes = placeRooms(nodes, ox, oy, t);
  const corridors = joinRooms(nodes, boxes, rng, t);
  if (!corridors) return null;

  const doors: DoorCell[][] = nodes.map(() => []);
  for (const { ends } of corridors)
    for (const [end, other] of [
      [ends[0], ends[1]],
      [ends[1], ends[0]],
    ] as const)
      for (const [c, r] of end.cells)
        doors[end.room]!.push({ c, r, side: end.side, to: other.room });

  const placed = placePieces(nodes, boxes, doors, pieces, rng);
  if (!placed) return null;
  return finish(nodes, boxes, corridors, doors, placed, pieces, t);
}

/** Main path as a self-avoiding walk on the grid, then the side rooms next to it. */
function walkGrid(main: RoomRole[], sides: RoomRole[], rng: Rng): Node[] | null {
  const nodes: Node[] = [];
  const taken = new Set<string>();
  const freeAround = (g: [number, number]): [number, number][] =>
    DIRS.map(([dx, dy]): [number, number] => [g[0] + dx, g[1] + dy]).filter(
      (n) => !taken.has(key(n)),
    );
  const add = (node: Node) => {
    taken.add(key(node.g));
    nodes.push(node);
  };
  add({ role: main[0]!, depth: 0, parent: null, side: false, g: [0, 0], size: [0, 0] });
  for (let i = 1; i < main.length; i++) {
    const around = freeAround(nodes[i - 1]!.g);
    if (!around.length) return null;
    add({
      role: main[i]!,
      depth: i,
      parent: i - 1,
      side: false,
      g: pick(rng, around),
      size: [0, 0],
    });
  }
  for (const role of sides) {
    const hosts = shuffle(
      rng,
      nodes.flatMap((n, i) => (SIDE_HOSTS.has(n.role) ? [i] : [])),
    );
    const host = hosts.find((i) => freeAround(nodes[i]!.g).length > 0);
    if (host === undefined) return null;
    const h = nodes[host]!;
    add({
      role,
      depth: h.depth,
      parent: host,
      side: true,
      g: pick(rng, freeAround(h.g)),
      size: [0, 0],
    });
  }
  return nodes;
}

/** Random floor sizes from role-matched shapes, grown so required set pieces fit with room to walk around them. */
function sizeRooms(nodes: Node[], pieces: SetPieceSpec[], rng: Rng, t: Tuning): void {
  const { min: floorMin, max: floorMax } = t.floor;
  const margin = 2 * LAYOUT.doorClearance;
  // Draw combat shapes from a shuffled bag so combat rooms in one run have distinct silhouettes.
  let combatBag: RoomShape[] = [];
  const nextCombatShape = (): RoomShape => {
    if (!combatBag.length) combatBag = shuffle(rng, [...ROLE_SHAPES.combat]);
    return combatBag.pop()!;
  };
  for (const n of nodes) {
    let w: number;
    let h: number;
    if (n.role === "coeur") {
      w = rng.between(t.coeurFloor[0], floorMax[0]);
      h = rng.between(t.coeurFloor[1], floorMax[1]);
    } else {
      const shape = n.role === "combat" ? nextCombatShape() : pick(rng, ROLE_SHAPES[n.role]);
      const band = t.roomShapes[shape];
      const wMin = Math.max(floorMin[0], band.min[0]);
      const wMax = Math.min(floorMax[0], band.max[0]);
      const hMin = Math.max(floorMin[1], band.min[1]);
      const hMax = Math.min(floorMax[1], band.max[1]);
      w = rng.between(Math.min(wMin, wMax), Math.max(wMin, wMax));
      h = rng.between(Math.min(hMin, hMax), Math.max(hMin, hMax));
    }
    for (const p of pieces) {
      if (!p.required?.includes(n.role)) continue;
      const [pw, ph] = pieceSize(p);
      w = Math.max(w, Math.min(floorMax[0], pw + margin));
      h = Math.max(h, Math.min(floorMax[1], ph + margin));
    }
    n.size = [w + 2, h + LAYOUT.northWall + 1];
  }
}

/**
 * Offsets of the rooms inside their cells along one axis, so that every corridor along
 * that axis is between minCorridor and maxLength long. The constraints form a tree, so
 * the feasible range of each room is narrowed bottom-up, then offsets are drawn top-down.
 */
function solveAxis(nodes: Node[], axis: 0 | 1, rng: Rng, t: Tuning): number[] | null {
  const cell = t.cell[axis];
  const size = (i: number) => nodes[i]!.size[axis];
  // allowed range of (child offset - parent offset), or null when the corridor runs on the other axis
  const span = (i: number): [number, number] | null => {
    const n = nodes[i]!;
    if (n.parent === null) return null;
    const d = n.g[axis] - nodes[n.parent]!.g[axis];
    if (d === 0) return null;
    const [lo, hi] = [LAYOUT.minCorridor, t.corridor.maxLength];
    const p = size(n.parent);
    return d > 0 ? [lo - cell + p, hi - cell + p] : [cell - size(i) - hi, cell - size(i) - lo];
  };
  const lo = nodes.map(() => 0);
  const hi = nodes.map((_, i) => cell - size(i));
  for (let i = nodes.length - 1; i > 0; i--) {
    const s = span(i);
    const p = nodes[i]!.parent!;
    if (!s) continue;
    lo[p] = Math.max(lo[p]!, lo[i]! - s[1]);
    hi[p] = Math.min(hi[p]!, hi[i]! - s[0]);
  }
  if (nodes.some((_, i) => lo[i]! > hi[i]!)) return null;
  const out: number[] = [];
  nodes.forEach((n, i) => {
    const s = span(i);
    const from = s ? Math.max(lo[i]!, out[n.parent!]! + s[0]) : lo[i]!;
    const to = s ? Math.min(hi[i]!, out[n.parent!]! + s[1]) : hi[i]!;
    out.push(rng.between(from, to));
  });
  return out;
}

/** Room boxes in map tiles, with the map's top-left at the first room's edge. */
function placeRooms(nodes: Node[], ox: number[], oy: number[], t: Tuning): Box[] {
  const raw = nodes.map((n, i) => ({
    c: n.g[0] * t.cell[0] + ox[i]!,
    r: n.g[1] * t.cell[1] + oy[i]!,
    w: n.size[0],
    h: n.size[1],
  }));
  const c0 = Math.min(...raw.map((b) => b.c));
  const r0 = Math.min(...raw.map((b) => b.r));
  return raw.map((b) => {
    const bounds = { ...b, c: b.c - c0, r: b.r - r0 };
    return {
      bounds,
      floor: {
        c: bounds.c + 1,
        r: bounds.r + LAYOUT.northWall,
        w: bounds.w - 2,
        h: bounds.h - LAYOUT.northWall - 1,
      },
    };
  });
}

/** Cells a leg draws on: its floor and the walls around it (cap and faces above a horizontal one). */
function footprint(leg: Leg, width: number): TileRect {
  return leg.axis === "h"
    ? { c: leg.c, r: leg.r - LAYOUT.northWall, w: leg.w, h: width + LAYOUT.northWall + 1 }
    : { c: leg.c - 1, r: leg.r, w: width + 2, h: leg.h };
}

/** One corridor per tree edge: straight ones first, then the L-shaped ones around them. */
function joinRooms(nodes: Node[], boxes: Box[], rng: Rng, t: Tuning): Corridor[] | null {
  const width = t.corridor.width;
  const corridors: Corridor[] = [];
  const bent: [number, number][] = [];
  nodes.forEach((n, i) => {
    if (n.parent === null) return;
    const c = straightCorridor(nodes, boxes, n.parent, i, rng, width);
    if (c) corridors.push(c);
    else bent.push([n.parent, i]);
  });
  const fits = (c: Corridor): boolean =>
    c.legs.every((leg) => {
      const area = footprint(leg, width);
      return (
        !boxes.some((b) => intersects(b.bounds, area)) &&
        !corridors.some((o) => o.legs.some((l) => intersects(footprint(l, width), area)))
      );
    });
  for (const [a, b] of bent) {
    const options = shuffle(rng, [
      ...bentOptions(boxes, a, b, t).map((o) => () => o(rng)),
      ...bentOptions(boxes, b, a, t).map((o) => () => o(rng)),
    ]);
    const corridor = options.map((make) => make()).find(fits);
    if (!corridor) return null;
    corridors.push(corridor);
  }
  return corridors;
}

/** A straight corridor when the two floors face each other over at least a corridor's width. */
function straightCorridor(
  nodes: Node[],
  boxes: Box[],
  a: number,
  b: number,
  rng: Rng,
  width: number,
): Corridor | null {
  const horizontal = nodes[a]!.g[1] === nodes[b]!.g[1];
  const axis = horizontal ? 0 : 1;
  const [first, second] = nodes[a]!.g[axis] < nodes[b]!.g[axis] ? [a, b] : [b, a];
  const A = boxes[first]!;
  const B = boxes[second]!;
  const run = (x: number) => Array.from({ length: width }, (_, k) => x + k);
  if (horizontal) {
    const lo = Math.max(A.floor.r, B.floor.r);
    const hi = Math.min(bottom(A.floor), bottom(B.floor)) - width + 1;
    if (lo > hi) return null;
    const y = rng.between(lo, hi);
    const c = right(A.bounds) + 1;
    return {
      legs: [{ axis: "h", c, r: y, w: B.bounds.c - c, h: width }],
      ends: [
        { room: first, side: "e", cells: run(y).map((r) => [right(A.bounds), r]) },
        { room: second, side: "w", cells: run(y).map((r) => [B.bounds.c, r]) },
      ],
    };
  }
  const lo = Math.max(A.floor.c, B.floor.c);
  const hi = Math.min(right(A.floor), right(B.floor)) - width + 1;
  if (lo > hi) return null;
  const x = rng.between(lo, hi);
  const r = bottom(A.bounds) + 1;
  return {
    legs: [{ axis: "v", c: x, r, w: width, h: B.bounds.r - r }],
    ends: [
      { room: first, side: "s", cells: run(x).map((c) => [c, bottom(A.bounds)]) },
      { room: second, side: "n", cells: run(x).map((c) => [c, B.floor.r - 1]) },
    ],
  };
}

/**
 * The L-shaped corridors that leave room S through a side wall and enter room V through
 * its north or south wall, with both legs within maxLength. Each option draws its own
 * door positions when called.
 */
function bentOptions(boxes: Box[], s: number, v: number, t: Tuning): ((rng: Rng) => Corridor)[] {
  const { width, maxLength } = t.corridor;
  const S = boxes[s]!;
  const V = boxes[v]!;
  const run = (x: number) => Array.from({ length: width }, (_, k) => x + k);
  // column of the vertical leg: inside V's floor, its walls clear of S
  const across = [
    {
      side: "e" as const,
      lo: Math.max(V.floor.c, right(S.bounds) + 2),
      hi: Math.min(right(V.floor) - width + 1, right(S.bounds) + maxLength - width + 1),
    },
    {
      side: "w" as const,
      lo: Math.max(V.floor.c, S.bounds.c - maxLength),
      hi: Math.min(right(V.floor) - width + 1, S.bounds.c - width - 1),
    },
  ];
  // row of the horizontal leg: inside S's floor, its walls clear of V
  const yLo = S.floor.r;
  const yHi = bottom(S.floor) - width + 1;
  const along = [
    {
      below: true,
      lo: Math.max(yLo, V.bounds.r - maxLength),
      hi: Math.min(yHi, V.bounds.r - width - 1),
    },
    {
      below: false,
      lo: Math.max(yLo, bottom(V.bounds) + LAYOUT.northWall + 1),
      hi: Math.min(yHi, bottom(V.bounds) + maxLength - width + 1),
    },
  ];
  const options: ((rng: Rng) => Corridor)[] = [];
  for (const h of across)
    for (const vert of along) {
      if (h.lo > h.hi || vert.lo > vert.hi) continue;
      options.push((rng) => {
        const x = rng.between(h.lo, h.hi);
        const y = rng.between(vert.lo, vert.hi);
        const wallC = h.side === "e" ? right(S.bounds) : S.bounds.c;
        const hLeg: Leg =
          h.side === "e"
            ? { axis: "h", c: wallC + 1, r: y, w: x + width - 1 - wallC, h: width }
            : { axis: "h", c: x, r: y, w: wallC - x, h: width };
        const vLeg: Leg = vert.below
          ? { axis: "v", c: x, r: y, w: width, h: V.bounds.r - y }
          : {
              axis: "v",
              c: x,
              r: bottom(V.bounds) + 1,
              w: width,
              h: y + width - 1 - bottom(V.bounds),
            };
        const vEnd: End = vert.below
          ? { room: v, side: "n", cells: run(x).map((c) => [c, V.floor.r - 1]) }
          : { room: v, side: "s", cells: run(x).map((c) => [c, bottom(V.bounds)]) };
        return {
          legs: [hLeg, vLeg],
          ends: [{ room: s, side: h.side, cells: run(y).map((r) => [wallC, r]) }, vEnd],
        };
      });
    }
  return options;
}

/** Set pieces: every required copy first (the room fails without it), then the optional ones. */
function placePieces(
  nodes: Node[],
  boxes: Box[],
  doors: DoorCell[][],
  pieces: SetPieceSpec[],
  rng: Rng,
): Placed[][] | null {
  const placed: Placed[][] = nodes.map(() => []);
  const tryPlace = (room: number, p: SetPieceSpec): boolean => {
    const [w, h] = pieceSize(p);
    const floor = boxes[room]!.floor;
    const spots: Placed[] = [];
    const centre = p.anchor === "center";
    const [r0, r1] = centre
      ? [floor.r + Math.floor((floor.h - h) / 2), floor.r + Math.floor((floor.h - h) / 2)]
      : [floor.r, bottom(floor) - h + 1];
    const [c0, c1] = centre
      ? [floor.c + Math.floor((floor.w - w) / 2), floor.c + Math.floor((floor.w - w) / 2)]
      : [floor.c, right(floor) - w + 1];
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const rect = { id: p.id, c, r, w, h };
        const clear = grow(rect, LAYOUT.doorClearance);
        if (doors[room]!.some((d) => contains(clear, d.c, d.r))) continue;
        if (placed[room]!.some((o) => intersects(grow(o, LAYOUT.pieceSpacing), rect))) continue;
        spots.push(rect);
      }
    if (!spots.length) return false;
    placed[room]!.push(pick(rng, spots));
    return true;
  };
  for (const p of pieces) {
    let copies = 0;
    for (let i = 0; i < nodes.length; i++) {
      if (!p.required?.includes(nodes[i]!.role)) continue;
      if (!tryPlace(i, p)) return null;
      copies++;
    }
    const eligible = nodes.flatMap((n, i) =>
      p.roles === "any" || p.roles.includes(n.role) ? [i] : [],
    );
    for (let extra = rng.between(1, p.max ?? 1) - copies; extra > 0; extra--)
      shuffle(rng, [...eligible]).some((i) => tryPlace(i, p));
  }
  return placed;
}

/** Draws the map and orders the rooms: the main path, each room followed by its side rooms. */
function finish(
  nodes: Node[],
  boxes: Box[],
  corridors: Corridor[],
  doors: DoorCell[][],
  placed: Placed[][],
  pieces: SetPieceSpec[],
  t: Tuning,
): LevelPlan {
  const width = t.corridor.width;
  const cols = Math.max(...boxes.map((b) => right(b.bounds))) + 1;
  const rows = Math.max(...boxes.map((b) => bottom(b.bounds))) + 1;
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => " "));
  const set = (c: number, r: number, ch: string) => {
    const row = grid[r];
    if (row && c >= 0 && c < cols) row[c] = ch;
  };
  const wall = (c: number, r: number, ch: string) => {
    if (grid[r]?.[c] === " ") set(c, r, ch);
  };
  const fill = (rect: TileRect, ch: (c: number, r: number) => string) => {
    for (let r = rect.r; r <= bottom(rect); r++)
      for (let c = rect.c; c <= right(rect); c++) set(c, r, ch(c, r));
  };

  for (const { bounds, floor } of boxes)
    fill(bounds, (c, r) =>
      contains(floor, c, r)
        ? "."
        : r > bounds.r && r < floor.r && c > bounds.c && c < right(bounds)
          ? "f"
          : "#",
    );
  // corridor walls only fill the void, then the floors open the corners where legs meet
  for (const { legs } of corridors)
    for (const leg of legs)
      if (leg.axis === "h")
        for (let c = leg.c; c <= right(leg); c++) {
          wall(c, leg.r - 3, "#");
          wall(c, leg.r - 2, "f");
          wall(c, leg.r - 1, "f");
          wall(c, leg.r + width, "#");
        }
      else
        for (let r = leg.r; r <= bottom(leg); r++) {
          wall(leg.c - 1, r, "#");
          wall(leg.c + width, r, "#");
        }
  for (const { legs } of corridors) for (const leg of legs) fill(leg, () => ".");
  // the outer corner of a bent corridor only touches the void diagonally: wall it,
  // or the wall band has a notch there
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (
        grid[r]![c] === " " &&
        [-1, 0, 1].some((dr) => [-1, 0, 1].some((dc) => grid[r + dr]?.[c + dc] === "."))
      )
        set(c, r, "#");
  // a north door cuts through the cap and the first face row too
  for (const { ends } of corridors)
    for (const end of ends)
      for (const [c, r] of end.cells) {
        if (end.side === "n") for (let k = 1; k < LAYOUT.northWall; k++) set(c, r - k, ".");
        set(c, r, "D");
      }
  const stamps = new Map(pieces.map((p) => [p.id, p.stamp]));
  for (const rects of placed)
    for (const rect of rects)
      stamps
        .get(rect.id)!
        .forEach((line, dr) =>
          [...line].forEach((ch, dc) => ch !== "." && set(rect.c + dc, rect.r + dr, ch)),
        );

  const order: number[] = [];
  nodes.forEach((n, i) => {
    if (n.side) return;
    order.push(i);
    nodes.forEach((s, j) => s.side && s.parent === i && order.push(j));
  });
  const idOf = new Map(order.map((old, id) => [old, id]));
  const id = (old: number) => idOf.get(old)!;
  return {
    map: grid.map((row) => row.join("")),
    cols,
    rows,
    rooms: order.map((old) => {
      const n = nodes[old]!;
      return {
        id: id(old),
        role: n.role,
        depth: n.depth,
        parent: n.parent === null ? null : id(n.parent),
        bounds: boxes[old]!.bounds,
        floor: boxes[old]!.floor,
        doors: doors[old]!.map(({ c, r, side, to }) => ({ c, r, side, to: id(to) })),
        pieces: placed[old]!.map((p) => ({ id: p.id, c: p.c, r: p.r })),
      };
    }),
  };
}
