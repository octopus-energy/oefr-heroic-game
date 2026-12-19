import { describe, expect, it, vi } from "vitest";
import { TERRITORY_ORDER } from "../../territories";
import { territoryDef } from "../arenas";
import { encounterFor, surgeFor } from "./encounters";
import {
  generateLevel,
  type LevelPlan,
  type LevelRequest,
  type Rng,
  type TileRect,
} from "./generate";
import { RUN } from "./tuning";

// Load the actual territory stamps without starting Phaser or its WebGL filters.
vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../fx/shaders", () => ({}));
vi.mock("../../ui", () => ({}));

/** mulberry32: a small seeded generator with the RandomDataGenerator calls the level uses. */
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
const gen = (req: LevelRequest, n: number, tuning?: typeof RUN): LevelPlan =>
  generateLevel(req, String(n), rngOf, tuning).plan;

const rngOf = (seed: string): Rng =>
  rng(
    /^\d+$/.test(seed)
      ? Number(seed)
      : [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261),
  );

const full = (withPrison = true): LevelRequest => ({
  shape: { kind: "full" },
  withPrison,
  pieces: [],
});

it("gives Escarbilles twice as many turns as Golems from the first mine room onward", () => {
  const def = territoryDef("cendres", false);
  if (def.kind !== "level") throw new Error("Expected a mine level");
  const { family } = def;
  for (const wave of [
    encounterFor("combat", 1, 70, family, rng(1)),
    encounterFor("combat", 2, 150, family, rng(2)),
    encounterFor("elite", 4, 200, family, rng(3)),
    surgeFor(family, rng(4)),
  ]) {
    expect(wave.spawns.filter((k) => k === "escarbille")).toHaveLength(2);
    expect(wave.spawns.filter((k) => k === "golem")).toHaveLength(1);
  }
});

it.each(TERRITORY_ORDER)("keeps late encounters and the final surge local to %s", (id) => {
  const def = territoryDef(id, false);
  if (def.kind !== "level") throw new Error(`${id} did not start a level`);
  const { family } = def;
  const local = [family.base, family.second];
  for (const role of ["combat", "prison", "elite", "coeur"] as const) {
    const wave = encounterFor(role, 5, 150, family, rng(42));
    const allowed = [...local];
    if (role === "elite") allowed.push(family.mini);
    if (role === "coeur") allowed.push(family.champion);
    expect(wave.spawns.every((kind) => allowed.includes(kind))).toBe(true);
  }
  expect(new Set(surgeFor(family, rng(42)).spawns)).toEqual(new Set(local));
});

it.each(TERRITORY_ORDER)("generates full and checkpoint runs for %s", (id) => {
  const def = territoryDef(id, false);
  if (def.kind !== "level") throw new Error(`${id} did not start a level`);
  const { pieces } = def;
  const run = gen({ ...full(), pieces }, 42);
  expect(run.rooms.map((r) => r.role)).toEqual(
    expect.arrayContaining(["combat", "prison", "tresor", "elite", "coeur"]),
  );
  const resumed = gen({ shape: { kind: "short", to: "coeur" }, withPrison: false, pieces }, 42);
  expect(resumed.rooms.map((r) => r.role)).toEqual(["entree", "coeur"]);
  for (const plan of [run, resumed]) {
    const heart = plan.rooms.find((r) => r.role === "coeur")!;
    expect(heart.pieces.map((p) => p.id)).toContain("dais");
    if (id === "rouille") expect(heart.pieces.map((p) => p.id)).toContain("basin");
  }
});

const inside = (t: TileRect, c: number, r: number): boolean =>
  c >= t.c && c < t.c + t.w && r >= t.r && r < t.r + t.h;

const overlaps = (a: TileRect, b: TileRect): boolean =>
  a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h;

const walkable = (ch: string | undefined): boolean => ch !== undefined && !"#fs ".includes(ch);

/** Flood fill from a room's floor over walkable cells; returns the ids of the rooms reached. */
const walk = (plan: LevelPlan, from: number, blocked?: TileRect): Set<number> => {
  const start = plan.rooms[from]!.floor;
  const seen = new Set<number>();
  const todo: [number, number][] = [[start.c + (start.w >> 1), start.r + (start.h >> 1)]];
  const reached = new Set<number>();
  while (todo.length) {
    const [c, r] = todo.pop()!;
    if (c < 0 || r < 0 || c >= plan.cols || r >= plan.rows) continue;
    const key = r * plan.cols + c;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!walkable(plan.map[r]![c]) || (blocked && inside(blocked, c, r))) continue;
    for (const room of plan.rooms) if (inside(room.floor, c, r)) reached.add(room.id);
    todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
  }
  return reached;
};

const byRole = (plan: LevelPlan, role: string) => plan.rooms.find((r) => r.role === role)!;

const checkConnected = (plan: LevelPlan): void => {
  const reached = walk(plan, byRole(plan, "entree").id);
  expect(reached).toEqual(new Set(plan.rooms.map((r) => r.id)));
};

const checkApart = (plan: LevelPlan): void => {
  for (const a of plan.rooms)
    for (const b of plan.rooms) if (a.id < b.id) expect(overlaps(a.bounds, b.bounds)).toBe(false);
};

const checkCoeurHidden = (plan: LevelPlan): void => {
  const elite = byRole(plan, "elite");
  const reached = walk(plan, byRole(plan, "entree").id, elite.floor);
  expect(reached.has(byRole(plan, "coeur").id)).toBe(false);
};

describe("generateLevel", () => {
  it("builds the full shape: Entrée first, Élite then Cœur last, 2-4 combats", () => {
    const plan = gen(full(), 1);
    const roles = plan.rooms.map((r) => r.role);
    expect(roles[0]).toBe("entree");
    expect(roles.slice(-2)).toEqual(["elite", "coeur"]);
    expect(roles.filter((r) => r === "entree")).toHaveLength(1);
    expect(roles.filter((r) => r === "combat").length).toBeGreaterThanOrEqual(2);
    expect(roles.filter((r) => r === "combat").length).toBeLessThanOrEqual(4);
    expect(roles.filter((r) => r === "prison")).toHaveLength(1);
    expect(roles.filter((r) => r === "tresor")).toHaveLength(1);
    const coeur = byRole(plan, "coeur");
    expect(plan.rooms[coeur.parent!]!.role).toBe("elite");
    plan.rooms.forEach((room, i) => expect(room.id).toBe(i));
  });

  it("has no Prison once the companion is rescued", () => {
    for (let s = 1; s <= 10; s++) {
      const roles = gen(full(false), s).rooms.map((r) => r.role);
      expect(roles).not.toContain("prison");
      expect(roles).toContain("tresor");
    }
  });

  it.each(Array.from({ length: 50 }, (_, i) => i + 1))(
    "connects every room, keeps them apart and hides the Cœur (seed %i)",
    (seed) => {
      const plan = gen(full(), seed);
      checkConnected(plan);
      checkApart(plan);
      checkCoeurHidden(plan);
    },
  );

  it("connects every room from the Entrée", () => {
    checkConnected(gen(full(), 3));
  });

  it("hides the Cœur behind the Élite", () => {
    checkCoeurHidden(gen(full(), 4));
  });

  it("keeps rooms apart and within size bounds", () => {
    for (let s = 1; s <= 20; s++) {
      const plan = gen(full(), s);
      checkApart(plan);
      for (const room of plan.rooms) {
        expect(room.floor.w).toBeGreaterThanOrEqual(RUN.floor.min[0]);
        expect(room.floor.w).toBeLessThanOrEqual(RUN.floor.max[0]);
        expect(room.floor.h).toBeGreaterThanOrEqual(RUN.floor.min[1]);
        expect(room.floor.h).toBeLessThanOrEqual(RUN.floor.max[1]);
        // the 3/4 box: cap row and two face rows above the floor, walls around it
        expect(room.floor.r - room.bounds.r).toBe(3);
        expect(room.bounds.w).toBe(room.floor.w + 2);
        expect(room.bounds.h).toBe(room.floor.h + 4);
      }
    }
  });

  it("varies room sizes widely across small, large, wide and tall shapes", () => {
    const areas: number[] = [];
    let sawSmall = false;
    let sawLarge = false;
    let sawWide = false;
    let sawTall = false;
    for (let s = 1; s <= 30; s++) {
      const plan = gen(full(), s);
      for (const room of plan.rooms) {
        const { w, h } = room.floor;
        const area = w * h;
        areas.push(area);
        if (w <= RUN.roomShapes.small.max[0] && h <= RUN.roomShapes.small.max[1]) sawSmall = true;
        if (w >= RUN.roomShapes.large.min[0] && h >= RUN.roomShapes.large.min[1]) sawLarge = true;
        if (w >= RUN.roomShapes.wide.min[0] && h <= RUN.roomShapes.wide.max[1]) sawWide = true;
        if (w <= RUN.roomShapes.tall.max[0] && h >= RUN.roomShapes.tall.min[1]) sawTall = true;
      }
    }
    expect(sawSmall).toBe(true);
    expect(sawLarge).toBe(true);
    expect(sawWide).toBe(true);
    expect(sawTall).toBe(true);
    expect(Math.max(...areas) / Math.min(...areas)).toBeGreaterThanOrEqual(3);
  });

  it("keeps corridors short", () => {
    for (let s = 1; s <= 50; s++) {
      const plan = gen(full(), s);
      const inRoom = (c: number, r: number) => plan.rooms.some((room) => inside(room.bounds, c, r));
      const corridor = (c: number, r: number) => walkable(plan.map[r]?.[c]) && !inRoom(c, r);
      let longest = 0;
      for (let r = 0; r < plan.rows; r++)
        for (let c = 0, run = 0; c < plan.cols; c++) {
          run = corridor(c, r) ? run + 1 : 0;
          longest = Math.max(longest, run);
        }
      for (let c = 0; c < plan.cols; c++)
        for (let r = 0, run = 0; r < plan.rows; r++) {
          run = corridor(c, r) ? run + 1 : 0;
          longest = Math.max(longest, run);
        }
      expect(longest).toBeLessThanOrEqual(RUN.corridor.maxLength);
    }
  });

  it("opens doors in the walls, facing out of the room", () => {
    for (let s = 1; s <= 20; s++) {
      const plan = gen(full(), s);
      for (const room of plan.rooms) {
        expect(room.doors.length).toBeGreaterThan(0);
        for (const d of room.doors) {
          expect(plan.map[d.r]![d.c]).toBe("D");
          expect(inside(room.bounds, d.c, d.r)).toBe(true);
          expect(inside(room.floor, d.c, d.r)).toBe(false);
          const [dc, dr] = { n: [0, 1], s: [0, -1], e: [-1, 0], w: [1, 0] }[d.side];
          // one step inward is the room's floor
          expect(inside(room.floor, d.c + dc!, d.r + dr!)).toBe(true);
          expect(plan.rooms[d.to]!.doors.some((o) => o.to === room.id)).toBe(true);
        }
      }
    }
  });

  it("hangs Prison and Trésor off the main path before the Élite", () => {
    for (let s = 1; s <= 20; s++) {
      const plan = gen(full(), s);
      for (const role of ["prison", "tresor"]) {
        const room = byRole(plan, role);
        const parent = plan.rooms[room.parent!]!;
        expect(["entree", "combat"]).toContain(parent.role);
        expect(room.depth).toBe(parent.depth);
      }
      const main = plan.rooms.filter((r) => r.role !== "prison" && r.role !== "tresor");
      expect(main.map((r) => r.depth)).toEqual(main.map((_, i) => i));
    }
  });

  it("is the same for the same seed", () => {
    expect(gen(full(), 7)).toEqual(gen(full(), 7));
  });

  it("builds the short shape for a resume", () => {
    const toCoeur = gen({ shape: { kind: "short", to: "coeur" }, withPrison: true, pieces: [] }, 2);
    expect(toCoeur.rooms.map((r) => r.role)).toEqual(["entree", "coeur"]);
    checkConnected(toCoeur);
    const toElite = gen({ shape: { kind: "short", to: "elite" }, withPrison: true, pieces: [] }, 2);
    expect(toElite.rooms.map((r) => r.role)).toEqual(["entree", "elite", "coeur"]);
    checkCoeurHidden(toElite);
  });

  // ?room=: a short level reaches its target room first, and stays winnable
  it.each(
    (["coeur", "elite", "prison", "tresor", "combat"] as const).flatMap((to) =>
      Array.from({ length: 8 }, (_, i) => [to, i + 1] as const),
    ),
  )("builds the short shape to %s (seed %i)", (to, seed) => {
    const plan = gen({ shape: { kind: "short", to }, withPrison: false, pieces: [] }, seed);
    const roles = plan.rooms.map((r) => r.role);
    expect(roles[0]).toBe("entree");
    expect(roles.at(-1)).toBe("coeur");
    expect(roles.filter((r) => r === to)).toHaveLength(1);
    const target = byRole(plan, to);
    expect(target.parent).toBe(byRole(plan, "entree").id);
    expect(byRole(plan, "entree").doors.some((d) => d.to === target.id)).toBe(true);
    checkConnected(plan);
    checkApart(plan);
    if (to !== "coeur") checkCoeurHidden(plan);
  });

  it("centres an anchored piece and fits the Cœur's required pieces around it, short levels too", () => {
    // the Marais' dais and islets (src/faille/arenas/goudron.ts)
    const dais = {
      id: "dais",
      stamp: ["....", "....", "...."],
      roles: ["coeur" as const],
      required: ["coeur" as const],
      anchor: "center" as const,
    };
    const islets = {
      id: "islets",
      stamp: [".......", "...o...", "...o...", "......."],
      roles: ["coeur" as const, "combat" as const],
      required: ["coeur" as const],
      max: 2,
    };
    const shapes: LevelRequest["shape"][] = [
      { kind: "full" },
      { kind: "short", to: "coeur" },
      { kind: "short", to: "elite" },
    ];
    for (const shape of shapes)
      for (let s = 1; s <= 40; s++) {
        const plan = gen({ shape, withPrison: true, pieces: [dais, islets] }, s);
        const coeur = byRole(plan, "coeur");
        expect(coeur.floor.w).toBeGreaterThanOrEqual(RUN.coeurFloor[0]);
        expect(coeur.floor.h).toBeGreaterThanOrEqual(RUN.coeurFloor[1]);
        const d = coeur.pieces.find((p) => p.id === "dais")!;
        expect(d.c).toBe(coeur.floor.c + Math.floor((coeur.floor.w - 4) / 2));
        expect(d.r).toBe(coeur.floor.r + Math.floor((coeur.floor.h - 3) / 2));
        expect(coeur.pieces.some((p) => p.id === "islets")).toBe(true);
      }
  });

  it("places required set pieces in their role", () => {
    const islets = {
      id: "islets",
      stamp: ["~~~~~~", "~~..~~", "~~~~~~"],
      roles: ["coeur" as const],
      required: ["coeur" as const],
    };
    for (let s = 1; s <= 20; s++) {
      const plan = gen({ shape: { kind: "full" }, withPrison: true, pieces: [islets] }, s);
      const coeur = byRole(plan, "coeur");
      const placed = coeur.pieces.filter((p) => p.id === "islets");
      expect(placed).toHaveLength(1);
      const p = placed[0]!;
      expect(inside(coeur.floor, p.c, p.r)).toBe(true);
      expect(inside(coeur.floor, p.c + 5, p.r + 2)).toBe(true);
      expect(plan.map[p.r]![p.c]).toBe("~");
      expect(plan.map[p.r + 1]![p.c + 2]).toBe(".");
      // two free tiles between the piece and every door
      const clear = { c: p.c - 2, r: p.r - 2, w: 6 + 4, h: 3 + 4 };
      expect(coeur.doors.some((d) => inside(clear, d.c, d.r))).toBe(false);
      expect(plan.rooms.filter((r) => r.role !== "coeur").every((r) => r.pieces.length === 0)).toBe(
        true,
      );
    }
  });

  it("falls back to another layout when the first fails", () => {
    const wide = {
      id: "wide",
      stamp: ["~".repeat(RUN.floor.min[0] + 4)],
      roles: "any" as const,
      required: ["combat" as const, "coeur" as const],
    };
    for (let s = 1; s <= 10; s++) {
      const plan = gen({ shape: { kind: "full" }, withPrison: true, pieces: [wide] }, s);
      checkConnected(plan);
      for (const room of plan.rooms.filter((r) => r.role === "combat" || r.role === "coeur")) {
        expect(room.floor.w).toBeGreaterThan(RUN.floor.min[0]);
        expect(room.pieces.map((p) => p.id)).toContain("wide");
      }
    }
    const impossible = { ...wide, stamp: ["~".repeat(RUN.floor.max[0] + 1)] };
    expect(() =>
      gen({ shape: { kind: "full" }, withPrison: true, pieces: [impossible] }, 1),
    ).toThrow(/set piece "wide"/);
  });

  it("moves on to derived seeds when no layout fits, and gives up after the last", () => {
    const tried: string[] = [];
    const spy = (seed: string): Rng => (tried.push(seed), rngOf(seed));
    const plan = generateLevel(full(), "abc", spy);
    expect(tried).toEqual(["abc"]);
    expect(plan.plan).toEqual(generateLevel(full(), "abc", rngOf).plan);
    // rooms bigger than their grid cells: no layout ever fits
    // (RUN is typed by its literal values, hence the cast)
    const cramped = { ...RUN, cell: [10, 10], attempts: 2, reseeds: 3 } as unknown as typeof RUN;
    tried.length = 0;
    expect(() => generateLevel(full(), "abc", spy, cramped)).toThrow(/no layout for seed "abc"/);
    expect(tried).toEqual(["abc", "abc/retry1", "abc/retry2", "abc/retry3"]);
  });

  it("caps optional set pieces at their max", () => {
    const pool = { id: "pool", stamp: ["~~", "~~"], roles: ["combat" as const], max: 2 };
    for (let s = 1; s <= 20; s++) {
      const plan = gen({ shape: { kind: "full" }, withPrison: true, pieces: [pool] }, s);
      const placed = plan.rooms.flatMap((r) => r.pieces.map((p) => ({ ...p, role: r.role })));
      expect(placed.length).toBeGreaterThanOrEqual(1);
      expect(placed.length).toBeLessThanOrEqual(2);
      expect(placed.every((p) => p.role === "combat")).toBe(true);
    }
  });

  it("draws the map with rooms, corridors, doors and void only", () => {
    const plan = gen(full(), 5);
    expect(plan.map).toHaveLength(plan.rows);
    for (const row of plan.map) {
      expect(row).toHaveLength(plan.cols);
      expect(row).toMatch(/^[ #f.D]*$/);
    }
  });

  it("only draws characters buildRoom knows, plus the set pieces' own", () => {
    const pieces = [
      {
        id: "islets",
        stamp: ["~~~", "~o~"],
        roles: ["coeur" as const],
        required: ["coeur" as const],
      },
      { id: "planks", stamp: ["=_="], roles: "any" as const, max: 3 },
    ];
    const allowed = new Set([..." #fs.D", ...pieces.flatMap((p) => [...p.stamp.join("")])]);
    for (let s = 1; s <= 20; s++) {
      const plan = gen({ shape: { kind: "full" }, withPrison: true, pieces }, s);
      for (const row of plan.map) for (const ch of row) expect(allowed).toContain(ch);
    }
  });
});
