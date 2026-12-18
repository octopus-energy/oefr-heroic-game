# Rooms and corridors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Marais de Goudron into a level generated each run (rooms of random size joined by corridors, each with a role), through a territory contract the other three territories will reuse.

**Architecture:** A pure, unit-tested generator (`src/faille/level/`) writes a level plan: an ASCII map for the existing `buildRoom`, plus the list of rooms with their role, depth and doors. `GameScene` delegates its flow to a `RunFlow`: the current 3-wave flow is extracted unchanged into `WaveRun` (for the three territories not ported yet), and the new `RoomRun` drives rooms, doors, encounters, the checkpoint and the Cœur. The Graine becomes optional on `Faille` (`graine: "open" | "caged" | "absent"`), and every plugin reads `f.objective()` instead of the Graine's position.

**Tech Stack:** Phaser 4, TypeScript (strict), Vite, Vitest, oxlint, oxfmt. Sprites drawn in `scripts/sprites/*.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-18-rooms-and-corridors-design.md`

## Global Constraints

- Phaser 4, not 3: load the `phaser4-core` skill before writing Phaser code, then the task's skill (`physics-arcade`, `cameras`, `lighting`, `graphics-and-shapes`...).
- WebGL guard: `lit(obj)`, `isWebGL(scene)` before lights, point lights and shaders; stay within `render.maxLights` (24).
- Event constants only, never raw strings. Reset all scene state at the top of `create()`. Remove listeners on `SHUTDOWN`.
- Depth is the y of an object's feet. Floor 0, decals and shadows 1–3, overlays 8000–9500, HUD 10000.
- Strict TypeScript (`noUncheckedIndexedAccess`, `noUnusedLocals`), no `any`. Tuning data in typed constant tables at the top of a file, with a short comment for each.
- Game text in French; interface text through `tr(key, vars)` with French and English. Story text (banners, intros) French only. Code and comments in English.
- Seeded randomness (`Phaser.Math.RandomDataGenerator`) for the level and its dressing; the seed is new each run unless `?seed=` is given.
- Scenes never call tracking code: bus event on `FAILLE_EVENTS` → `src/analytics/events.ts` → `tracker.ts` → `observer.ts`, at most 2 flat properties per event.
- No dead code, unused exports or unused assets. Sprite sheets are generated (`pnpm sprites`); never edit `src/sheets.gen.ts` or the PNGs by hand.
- `pnpm check` passes at the end of every task. For visual changes, also look at the running game (`pnpm dev`, http://localhost:8080).
- The game stays playable after every task: Brumes, Cendres and Rouille keep their single room and 3 waves until their own port.
- Work on a branch `feat/rooms-and-corridors`, not on `main`.

## Review Focus

1. **A seed where the generator can't fit the shape** (too many rooms for the grid, a set piece too big for every room): it must retry with the next seed and still return a valid level, never throw at runtime or hang. → Task 1, test `falls back to another layout when the first fails`.
2. **The player leaves a locked room's fight by being pushed** (knockback, the Grand Gluant's tide, a slip on oil) through the door cell as it closes: doors must not close on top of an actor, and an actor caught in a door cell is pushed into the room. → Task 6, step "door closing never traps an actor".
3. **The Cœur on a resumed run** (`palier` set, short level): the champion, the caged Graine and the islets must all be there; the islets set piece is required in every Marais Cœur. → Task 1, test `places required set pieces in their role`.
4. **A companion sheltering (`out`) when the player leaves the room**: it must follow into the next room, not stay stuck at the old room's edge. → Task 4, step on `Companion.hurt` and `tick`.
5. **The old save format**: a save with `palier.goudron = 2` from the 3-wave game must resume at the Cœur, and `palier` of an unported territory keeps its old meaning. → Task 9, test in `progress.test.ts`.

---

## File Structure

**New, pure (no Phaser import, unit tested):**

- `src/faille/level/tuning.ts`: `RUN`, the shared tuning table of the run (room counts and sizes, corridors, depth curve, encounter sizes, captive, treasure).
- `src/faille/level/generate.ts`: types `RoomRole`, `Rng`, `TileRect`, `PlannedRoom`, `DoorCell`, `LevelPlan`, `LevelRequest`, `SetPieceSpec`; `generateLevel()`.
- `src/faille/level/encounters.ts`: `encounterFor()`, `surgeFor()`, `trapLevelAt()`. Moves `FamilyPlan` here from `waves.ts`.

**New, Phaser:**

- `src/faille/level/types.ts`: `LevelTerritoryDef` (the territory contract), `RoomDressing`, `SetPiece`, `PrisonHook`, `Level`, `LevelRoom`.
- `src/faille/level/build.ts`: `buildLevel()`: runs the generator, `buildRoom` on the whole map, doors, per-room dressing and lights.
- `src/faille/level/doors.ts`: `Doors`, the root gates that close a room.
- `src/faille/run/types.ts`: `RunFlow`, `RunHost`.
- `src/faille/run/wave-run.ts`: `WaveRun`, today's 3-wave flow, moved out of `GameScene` unchanged.
- `src/faille/run/room-run.ts`: `RoomRun`, the rooms flow (Entrée, Combat, Trésor, Élite + checkpoint).
- `src/faille/run/prison.ts`: the Prison room's captive.
- `src/faille/run/heart.ts`: the Cœur sequence (caged Graine, champion, surge).
- `src/scenes/hud/minimap.ts`: the minimap drawing.

**Modified:** `src/faille/types.ts`, `src/faille/waves.ts`, `src/faille/arenas/room.ts`, `src/faille/arenas/goudron.ts`, `src/faille/arenas/index.ts`, every file in `src/faille/enemies/`, `src/faille/companion.ts`, `src/faille/companions/{methis,ondine}.ts`, `src/faille/tools/arrosoir.ts`, `src/faille/arenas/{brumes,cendres,rouille}.ts` (Graine reads only), `src/scenes/GameScene.ts`, `src/scenes/HudScene.ts`, `src/scenes/MapScene.ts`, `src/scenes/SanctuaryScene.ts`, `src/progress.ts`, `src/i18n.ts`, `src/sfx.ts`, `src/analytics/{events,tracker,observer}.ts`, `scripts/sprites/tiles.mjs`, `scripts/generate-sprites.mjs`, `src/sprites.ts`.

---

### Task 1: The level generator

**Files:**

- Create: `src/faille/level/tuning.ts`, `src/faille/level/generate.ts`
- Test: `src/faille/level/generate.test.ts`

**Interfaces:**

- Produces:

```ts
// tuning.ts — every value of the run, shared by all territories
export const RUN = {
  /** Combat rooms on the main path between the Entrée and the Élite. */
  combatRooms: [2, 4],
  /** Floor interior of a room in tiles [w, h], min and max (the north faces sit above it). */
  floor: { min: [14, 10], max: [24, 16] },
  /** Layout grid cell in tiles: one room per cell, so rooms never overlap. */
  cell: [30, 24],
  /** Floor width of a corridor in tiles, and its longest straight run. */
  corridor: { width: 3, maxLength: 12 },
  /** Layouts tried before giving up on a seed and moving to the next. */
  attempts: 20,
  // encounter, captive, treasure, enterDelay: added by Tasks 2, 7 and 8
} as const;

// generate.ts — no Phaser import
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
export function generateLevel(req: LevelRequest, rng: Rng, tuning?: typeof RUN): LevelPlan;
```

- [ ] **Step 1: Write the failing tests** in `generate.test.ts`, with a small seeded `Rng` stub (mulberry32) in the test file. Helper `walk(plan, from, blocked?)`: flood fill over non-wall, non-void cells (doors count as floor) returning the room ids reached.

```ts
it("builds the full shape: Entrée first, Élite then Cœur last, 2-4 combats", () => {
  const plan = generateLevel({ shape: { kind: "full" }, withPrison: true, pieces: [] }, rng(1));
  const roles = plan.rooms.map((r) => r.role);
  expect(roles.filter((r) => r === "entree")).toHaveLength(1);
  expect(roles.filter((r) => r === "combat").length).toBeGreaterThanOrEqual(2);
  expect(roles.filter((r) => r === "combat").length).toBeLessThanOrEqual(4);
  expect(roles.filter((r) => r === "prison")).toHaveLength(1);
  expect(roles.filter((r) => r === "tresor")).toHaveLength(1);
  const coeur = plan.rooms.find((r) => r.role === "coeur")!;
  expect(plan.rooms[coeur.parent!]!.role).toBe("elite");
});
it("has no Prison once the companion is rescued", ...)        // withPrison: false → no "prison"
it("connects every room from the Entrée", ...)                 // walk(plan, entree) has every id
it("hides the Cœur behind the Élite", ...)                    // walk with the Élite's floor blocked never reaches the Cœur
it("keeps rooms apart and within size bounds", ...)           // bounds don't overlap; floor w,h within RUN.floor
it("keeps corridors short", ...)                              // every straight corridor run ≤ RUN.corridor.maxLength
it("hangs Prison and Trésor off the main path before the Élite", ...) // parent is a combat or entree room
it("is the same for the same seed", ...)                      // deep-equal plans for rng(7) twice
it("builds the short shape for a resume", ...)                // { kind: "short", to: "coeur" } → roles ["entree", "coeur"]
                                                              // { kind: "short", to: "elite" } → ["entree", "elite", "coeur"]
it("places required set pieces in their role", ...)           // a 6x3 piece required in "coeur" appears in the Cœur's pieces, inside its floor
it("falls back to another layout when the first fails", ...)  // a required piece wider than RUN.floor.min still yields a valid plan (rooms grow), and an impossible piece (wider than RUN.floor.max) throws a clear Error at generation, not a hang
```

For the 50 seeds 1..50, run the connectivity, overlap and Cœur-behind-Élite checks (`it.each`).

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `pnpm test src/faille/level/generate.test.ts`
Expected: FAIL, "Cannot find module './generate'"

- [ ] **Step 3: Implement `generateLevel` in `generate.ts`, with `RUN` in `tuning.ts`**

Approach (the decisions the tests don't fix):

- Lay out rooms on a grid of `RUN.cell` cells, one room per cell. The main path is a self-avoiding random walk from the Entrée's cell (Entrée → combats → Élite → Cœur). Prison and Trésor take a free cell next to a random Entrée or combat room. Restart the walk on a dead end, up to `RUN.attempts` times. Then throw `Error("level: no layout for this shape")`, which only happens on a tuning bug.
- Room floor size is random within `RUN.floor`, grown to fit its required set pieces. Place the room at a random offset inside its cell. Each room is the usual 3/4 box: one cap row, two `f` face rows, the floor, one bottom `#` row, and `#` side columns.
- A corridor joins two adjacent cells. It's straight when the two floors overlap by at least `RUN.corridor.width` on the shared axis, otherwise L-shaped. Horizontal corridors get a cap row and two face rows above their floor, like a room. The cell where a corridor meets a room wall is a `D` door cell (one per corridor end). Door cells sit on the room's side of the wall, so `doors[].side` faces the room's outside.
- Everything outside rooms and corridors is `' '`. Stamp the set pieces last, at random positions inside the floor, at least 2 tiles from any door.

- [ ] **Step 4: Run the tests and make sure they pass**

Run: `pnpm test src/faille/level/generate.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/faille/level/
git commit -m "feat(level): seeded generator of rooms and corridors"
```

---

### Task 2: Encounters and depth

**Files:**

- Create: `src/faille/level/encounters.ts`
- Modify: `src/faille/waves.ts` (move `FamilyPlan` out, import it back), `src/faille/level/tuning.ts`
- Test: `src/faille/level/encounters.test.ts`

**Interfaces:**

- Consumes: `RoomRole`, `Rng`, `RUN` (Task 1); `WaveSpec` and `EnemyKind` (existing).
- Produces:

```ts
export interface FamilyPlan {
  base: EnemyKind;
  second: EnemyKind;
  mini: EnemyKind;
  champion: EnemyKind;
  previous: EnemyKind[];
} // moved verbatim from waves.ts
/** The fight of a room: Combat, Prison guards, Élite, or the Cœur's champion phase. */
export function encounterFor(
  role: "combat" | "prison" | "elite" | "coeur",
  depth: number,
  floorTiles: number,
  plan: FamilyPlan,
  rng: Rng,
): WaveSpec;
/** The Cœur's last stand once the Graine is free: today's liberation wave, without the champion. */
export function surgeFor(plan: FamilyPlan, rng: Rng): WaveSpec;
/** Trap strength of a room: 0.25 at depth 1, rising to 0.85 at the Élite, 1 in the Cœur. */
export function trapLevelAt(depth: number, eliteDepth: number, role: RoomRole): number;
```

Add to `RUN`:

```ts
/** Monsters in a Combat room: base + perDepth × (depth - 1), × the room's floor area over the average, capped. */
encounter: { base: 5, perDepth: 1.5, max: 14, avgFloorTiles: 19 * 13, escortShare: 1 / 3, surge: 18 },
```

- [ ] **Step 1: Write the failing tests**

```ts
it("sends only the base monster in the first combat", ...)  // encounterFor("combat", 1, avg, PLAN, rng).spawns every === PLAN.base
it("mixes in the second monster deeper", ...)               // depth 2 contains PLAN.second
it("adds reinforcements from previous families at depth 3+", ...) // PLAN.previous = ["visqueux"] appears at depth 3, not at 2
it("sizes fights to the room", ...)                         // a floor twice the average sends more, never above RUN.encounter.max
it("ends the Élite with the mini-boss", ...)                // last spawn === PLAN.mini, exactly one
it("ends the Cœur with the champion", ...)                  // last spawn === PLAN.champion, exactly one
it("sends a reinforced surge without the champion", ...)    // surgeFor: reinforced true, elite 0.1, no champion, no mini, length RUN.encounter.surge
it("raises the trap with depth", ...)                       // trapLevelAt(1,4,"combat") === 0.25; (4,4,"elite") === 0.85; coeur === 1; non-decreasing over depths 1..4
```

- [ ] **Step 2: Run them to make sure they fail.** Run: `pnpm test src/faille/level/encounters.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `encounters.ts`. Reuse `repeat` and `mixed` from `waves.ts` by exporting them there. Bosses go last, the rest is shuffled with the given `rng` (not `Phaser.Utils.Array.Shuffle`, so it stays pure). `waves.ts` keeps `standardWave` and `trapLevel` for `WaveRun` until the last territory is ported.
- [ ] **Step 4: Run** `pnpm test`. Expected: PASS (all suites).
- [ ] **Step 5: Commit** `feat(level): encounters and trap strength by room depth`

---

### Task 3: The Graine becomes optional on `Faille`

This is a behaviour-preserving refactor: every territory still plays as today, since the Graine stays `"open"` under `WaveRun`.

**Files:**

- Modify: `src/faille/types.ts`, `src/scenes/GameScene.ts` (`createFaille`, `steer`, colliders), `src/faille/enemies/{petrole,gaz,charbon,huile}.ts`, `src/faille/companion.ts`, `src/faille/companions/{methis,ondine}.ts`, `src/faille/tools/arrosoir.ts`, `src/faille/arenas/goudron.ts`

**Interfaces:**

- Produces, on `Faille`:

```ts
/** Where the Graine is: "open" it can be hurt and healed; "caged" it is there but untouchable (the Cœur's champion phase); "absent" every room but the Cœur. */
readonly graine: "open" | "caged" | "absent";
/** Null when the Graine is absent. */
readonly lightSeed: Phaser.Physics.Arcade.Sprite | null;
/** Where `target: "seed"` monsters go: the Graine's feet when open, else Constantine's. */
objective(): Phaser.Math.Vector2;
```

`seedLife` returns 1 unless the Graine is open, so healers never pick it. `healSeed` and `damageSeed` do nothing unless open. `Arena.seedPos` becomes optional (`seedPos?`).

- Produces: islets are `GroundZone`s with `kind: "islet"` (no `slow`, no `burn`). `onIslet(f: Faille, x, y)` in `goudron.ts` reads `f.zones`. `MARSH_ISLETS` is deleted.

- [ ] **Step 1: Change the types** in `types.ts` as above, then run `pnpm typecheck`. Expected: errors at every read of `f.lightSeed`, `seedPos`, `MARSH_ISLETS`. That list is the work list for this task.
- [ ] **Step 2: Fix each read:**
  - `steer` in GameScene: the `"seed"` branch uses `f.objective()`.
  - gaz orbit (`gaz.ts:125,194,354`), charbon (`charbon.ts:549,699`), huile `seedFoot`, petrole (`petrole.ts:547`), Ondine's wave origin and the companion "protège" anchor all use `f.objective()`.
  - Arrosoir and Méthis: heal the Graine only when `f.graine === "open"`. Méthis already chooses the most wounded ally.
  - Petrole's tide reads islets through `onIslet(f, ...)` and `f.zones`.
  - In GameScene, the Graine overlaps (`onEnemyTouchSeed`, shots on the Graine) return early unless the Graine is open.
- [ ] **Step 3: Register the Marais islets as zones** in `buildGoudronArena` (`kind: "islet"`, rx/ry from `ISLET_R`).
- [ ] **Step 4: Verify.** Run `pnpm check`, expected PASS. Then play `?territory=goudron&wave=2&admin` and `?territory=brumes`: monsters still go for the Graine, the tide still spares the islets, and the Arrosoir still heals the Graine.
- [ ] **Step 5: Commit** `refactor(faille): optional Graine, monsters aim at f.objective()`

---

### Task 4: `RunFlow`: extract today's waves into `WaveRun`

Also behaviour-preserving. After this task `GameScene` no longer owns the wave logic.

**Files:**

- Create: `src/faille/run/types.ts`, `src/faille/run/wave-run.ts`
- Modify: `src/scenes/GameScene.ts` (move out `startWave`, `skipWave`, `waveCleared`, `choosePalier`, the spawn queue and the "wave cleared" check in `update`), `src/faille/companion.ts`

**Interfaces:**

- Produces:

```ts
// run/types.ts
/** What a run flow needs from the Game scene. The scene keeps the game rules (damage, loot, purification). */
export interface RunHost {
  readonly faille: Faille;
  readonly save: Save;
  readonly tid: TerritoryId;
  /** A fissure, then the enemy, inside `area`. */
  spawn(kind: EnemyKind, area: Phaser.Geom.Rectangle, elite: boolean): void;
  rising(): number;
  showChoice(title: string, options: string[], pick: (i: number) => void): void;
  hideChoice(): void;
  /** Bank `share` of the loot and go to the Sanctuary. */
  goHome(share: number): void;
  /** The territory is freed: save, fanfare, back to the Sanctuary. */
  liberate(): void;
  sfx(key: SfxKey, opts?: SfxOpts): void;
}
export interface RunFlow {
  /** f.wave: encounters started this run (waves in WaveRun, fights in RoomRun). Companions come back 2 later. */
  readonly encounter: number;
  readonly trapLevel: number;
  /** Elite share and reinforced flag of the current fight, for addEnemy. */
  readonly spec: WaveSpec | null;
  /** Floor of the current room: spawn points, the trap, sheltering companions. */
  readonly area: Phaser.Geom.Rectangle;
  /** Whether the trap runs right now (a fight is on). */
  readonly trapActive: boolean;
  /** HUD line: e.g. "Vague 2/3", or the room's name. */
  readonly label: string;
  start(): void;
  update(time: number, delta: number): void;
  /** Admin N. */
  skip(): void;
  /** ENTER / ESC on a choice. */
  choose(goOn: boolean): void;
  readonly choosing: boolean;
}
export interface WaveRunOpts {
  firstWave: number;
}
export class WaveRun implements RunFlow {
  constructor(host: RunHost, def: ArenaTerritoryDef, opts: WaveRunOpts);
}
```

- `TerritoryDef` is renamed `ArenaTerritoryDef` and gets `kind: "arena"`. `TERRITORY_DEFS` becomes `Record<TerritoryId, ArenaTerritoryDef | LevelTerritoryDef>`, where `LevelTerritoryDef` is a stub with `kind: "level"` until Task 5.
- `Faille.wave` reads `run.encounter`, `Faille.trapLevel` reads `run.trapLevel`, and `Arena.floor` reads `run.area` for spawns. `Companion.hurt` shelters at the edge of `f.arena.floor`, read when it's called. `Companion.tick` moves a sheltered companion back to the nearest edge of the current floor when it's no longer inside it (Review Focus 4).

- [ ] **Step 1: Write the types and move the code** into `WaveRun`, without changing its behaviour. `spawnPoint` takes the area as a parameter.
- [ ] **Step 2: Verify.** Run `pnpm check`, expected PASS. Then play each territory through wave 1 and the palier choice (`?territory=cendres&wave=2&admin`, then N). Check that ENTER/ESC on the palier, TAB to leave, R after a defeat, the music tiers and the analytics console log (dev) all behave as before.
- [ ] **Step 3: Commit** `refactor(game): run flow out of the Game scene (WaveRun)`

---

### Task 5: Building a level: void, doors, the territory contract

**Files:**

- Create: `src/faille/level/types.ts`, `src/faille/level/build.ts`, `src/faille/level/doors.ts`
- Modify: `src/faille/arenas/room.ts`, `scripts/sprites/tiles.mjs`, `scripts/generate-sprites.mjs`, `src/sprites.ts`
- Test: `src/faille/level/generate.test.ts` (map chars accepted by `buildRoom`)

**Interfaces:**

- Consumes: `generateLevel`, `LevelPlan`, `PlannedRoom`, `SetPieceSpec` (Task 1).
- Produces:

```ts
// level/types.ts — what a territory provides (spec: "Adding a territory")
export interface LevelTerritoryDef {
  kind: "level";
  ambient: number;
  camera?: { bloom?: number; vignette?: number };
  /** Background behind the void between rooms. */
  voidColor: number;
  anims: AnimDef[];
  floorSheet: string;
  floorFrames: [frame: number, weight: number][];
  wallSheet: string;
  /** Overlay tiles for set-piece characters ('=' planks...). */
  overlay?: Record<string, number>;
  /** Scatters props, pools, decals and lights on one room's free floor (seeded). */
  dress(scene: Phaser.Scene, room: LevelRoom, ctx: DressContext): RoomDressing;
  pieces: SetPiece[];
  family: FamilyPlan;
  createTrap?(f: Faille): Trap;
  prison: PrisonHook;
}
export interface SetPiece extends SetPieceSpec {
  build(scene: Phaser.Scene, at: { x: number; y: number }, ctx: DressContext): RoomDressing;
}
export interface DressContext {
  rnd: Phaser.Math.RandomDataGenerator;
  webgl: boolean;
  addSolid(x: number, y: number, w: number, h: number): void;
  isOpen(x: number, y: number): boolean;
}
/** What a room's dressing hands back: zones on its floor, its real lights (only lit while the room is awake), a per-frame update. */
export interface RoomDressing {
  zones?: GroundZone[];
  lights?: Phaser.GameObjects.Light[];
  update?(time: number, delta: number): void;
}
export interface PrisonHook {
  /** The cage holding the captive at (x, y): `free()` plays its opening, `destroy()` removes it. */
  build(scene: Phaser.Scene, x: number, y: number): { free(): void; destroy(): void };
}
export interface LevelRoom extends PlannedRoom {
  /** Floor in pixels. */ area: Phaser.Geom.Rectangle;
  center: Phaser.Math.Vector2;
  visited: boolean;
  cleared: boolean;
}
export interface Level extends Arena {
  rooms: LevelRoom[];
  doors: Doors;
  /** The room whose floor holds (x, y), or null in a corridor. */
  roomAt(x: number, y: number): LevelRoom | null;
  /** Lights and dressing updates of this room and its neighbours on; every other room off. */
  wake(room: LevelRoom): void;
  /** Where the Graine stands in the Cœur, centred on the floor. */
  seedPos: { x: number; y: number };
}
export function buildLevel(
  scene: Phaser.Scene,
  def: LevelTerritoryDef,
  req: LevelRequest,
  seed: string,
): Level;

// level/doors.ts
export class Doors {
  constructor(scene: Phaser.Scene, cells: DoorCell[]);
  /** Root gates grow across every door of the room: solid, animated. */
  close(room: LevelRoom, actors: Phaser.Physics.Arcade.Sprite[]): void;
  open(room: LevelRoom): void;
  readonly solids: Phaser.Physics.Arcade.StaticGroup;
}
```

- [ ] **Step 1: `buildRoom` accepts the void and doors.** `' '` is not drawn and has no collider. Autotiling counts it as wall mass, so caps run into the dark. `'D'` is floor. `floor` is computed by the caller for levels: `buildRoom` keeps its current `floor` for the arena path. Add a test to `generate.test.ts` that every map character is in `" #fs.D"` plus the set-piece stamps' characters.
- [ ] **Step 2: Draw the door sheet** in `scripts/sprites/tiles.mjs`: `doors`, 32×64 frames, 4 frames of roots growing across a horizontal gap and 4 across a vertical one. It's Mère Nature closing the way, in green and bark, readable on every floor. Add it to `scripts/generate-sprites.mjs` with a normal map, and add `DOOR = { growH: 0, growV: 4 }` to `src/sprites.ts`. Run `pnpm sprites` and check `resources/sprites-preview.png`.
- [ ] **Step 3: Implement `Doors`.** Door closing never traps an actor (Review Focus 2): before making a door solid, push every actor whose body overlaps the door cell 20 px into the room, along the door's inward side.
- [ ] **Step 4: Implement `buildLevel`.**
  - Generate with `new Phaser.Math.RandomDataGenerator([seed])` and call `buildRoom` on the map. Apply `def.overlay` to set-piece cells, as the Marais does today.
  - For each room, call each placed piece's `build`, then `def.dress` on the remaining floor, with a per-room `rnd` seeded from `seed + room.id`.
  - Collect zones. Keep each room's lights and turn them off at once.
  - `wake(room)` sets visible the lights of the room and its door neighbours.
  - `floor` is a getter on the current room's area, set by `RoomRun`. `width` and `height` are the whole map.
  - Set the camera background to `voidColor`.
- [ ] **Step 5: Verify.** Run `pnpm check`, expected PASS. The visual check comes in Task 8, once the Marais provides its contract.
- [ ] **Step 6: Commit** `feat(level): build a generated level, root gates on doors`

---

### Task 6: `RoomRun`: rooms, doors and the checkpoint

**Files:**

- Create: `src/faille/run/room-run.ts`
- Modify: `src/scenes/GameScene.ts` (choose the flow from `def.kind`; world bounds and camera for a level), `src/faille/level/tuning.ts`, `src/i18n.ts`, `src/faille/types.ts` (bus events)

**Interfaces:**

- Consumes: `RunHost`, `RunFlow` (Task 4); `Level`, `LevelRoom`, `Doors` (Task 5); `encounterFor`, `trapLevelAt` (Task 2).
- Produces:

```ts
export interface RoomRunOpts { level: Level; def: LevelTerritoryDef; seed: string; }
export class RoomRun implements RunFlow { constructor(host: RunHost, opts: RoomRunOpts); }
// FAILLE_EVENTS additions
/** (room: { role: RoomRole; depth: number }) as a room's fight starts. */
ROOM: "room",
/** (room: { role: RoomRole; depth: number }) once it is cleared. */
ROOM_CLEARED: "room-cleared",
```

Add to `RUN`:

```ts
/** Beat between walking in and the doors closing, ms. */
enterDelay: 700,
/** The Trésor's gift: pickups dropped at its centre, and pips healed. */
treasure: { seve: 10, eclat: 3, rare: 1, heal: 2 },
```

New `tr` keys (French / English): `roomCleared` "Salle purifiée !" / "Room purified!"; `checkpoint` "Palier ! Le chemin du Cœur est ouvert." / "Checkpoint! The way to the Heart is open."; `roomEntree` "Entrée", `roomCombat` "Combat", `roomTresor` "Trésor", `roomPrison` "Prison", `roomElite` "Élite", `roomCoeur` "Cœur" (with English). `palierGoOn` and `palierGoHome` are reused.

- [ ] **Step 1: Write the flow:**
  - Each frame, `level.roomAt(player)` gives the current room. On first entry to a fight room (Combat, Élite; Prison and Cœur are wired in Tasks 7–8), wait `enterDelay`, `doors.close`, bound the camera to the room's bounds, emit `ROOM`, and queue `encounterFor(...)` with spawns inside the room's area.
  - Cleared means the queue is empty, nothing is rising and only hazards are left, as today. Then dismiss the hazards, open the doors, release the camera to the whole map, emit `ROOM_CLEARED`, banner `roomCleared` and play `wave-cleared`.
  - The Entrée shows the territory intro banner on start. The Trésor drops its gift on first entry. Neither closes its doors.
  - The Élite, once cleared, sets `save.palier[tid] = 2` (`ELITE_PALIER`, exported from `progress.ts`, Task 9). It then offers the checkpoint choice. "Go home" calls `host.goHome(1)`.
  - `trapActive` is true while a room is locked. `label` is the current room's `tr` name. `skip()` clears the current room's queue and enemies.
- [ ] **Step 2: GameScene, for a `"level"` territory:** build the level instead of the arena, create the Graine sprite only in the Cœur (Task 8), and set the world bounds to the whole map. The camera follows the player inside the whole map, or inside the current room while it is locked. Gate `this.trap?.update` on `run.trapActive`. `level.wake(room)` runs on each room change.
- [ ] **Step 3: Temporary switch for this task only.** Under `?territory=goudron&level`, use a minimal `LevelTerritoryDef` for the Marais: its floor and walls, empty `dress`, no pieces, its family, a `prison` hook that draws nothing. Task 8 replaces it, and the `&level` switch is removed there.
- [ ] **Step 4: Verify.** Run `pnpm check`, expected PASS. Then play `?territory=goudron&level&admin`:
  - corridors lead from room to room
  - doors close and open
  - fights stay inside the room
  - the camera locks, then releases
  - the trap only runs during fights
  - N clears a room
  - the Élite's checkpoint choice works both ways
  - a run at full speed holds 60 fps on desktop
- [ ] **Step 5: Commit** `feat(run): rooms flow with doors, encounters and the Élite checkpoint`

---

### Task 7: The Prison and its captive

**Files:**

- Create: `src/faille/run/prison.ts`
- Modify: `src/faille/run/room-run.ts`, `src/scenes/GameScene.ts` (`befriend` becomes `rescue`; life bar of the captive in `drawBars`), `src/faille/level/tuning.ts`, `src/faille/types.ts` (bus event), `src/faille/companions/*.ts` (backstory comments)

**Interfaces:**

- Consumes: `PrisonHook` (Task 5), `RunHost` (Task 4).
- Produces:

```ts
/** The captive companion of a Prison room: a sprite of its texture in the territory's cage, losing life over time while its guards stand. */
export class Captive {
  constructor(host: RunHost, room: LevelRoom, id: CompanionId, hook: PrisonHook);
  readonly hp: number; readonly hpMax: number;
  update(time: number): void;
  /** Guards cleared in time: the cage opens and the companion joins (host adds it to the team and the save). */
  free(): void;
  /** Life ran out: the cage stays shut; the companion can be rescued on a later run. */
  readonly lost: boolean;
}
// FAILLE_EVENTS addition
/** (companion: CompanionId, rescued: boolean) as a Prison room ends. */
PRISON: "prison",
```

Add to `RUN`: `captive: { hp: 12, drainEvery: 4000 }` (one pip every 4 s: 48 s to save them).

- [ ] **Step 1: The room:**
  - The Prison closes like a Combat room, with `encounterFor("prison", ...)` as its guards.
  - The captive stands at the room's centre in its cage and loses one pip every `drainEvery`. Guards target Constantine, per the spec. The captive's bar is drawn above it.
  - Guards cleared with the captive alive: `free()`, `host` adds the companion with today's `befriend` tweens and sounds. The story banner (French) reads `${name} est libre et rejoint Constantine !`. The companion is saved to `save.companions`, and the event is `PRISON(id, true)`.
  - Life out before that: banner `${name} est emporté plus loin dans la Faille...`. The guards stay until cleared, the room counts as cleared, and the event is `PRISON(id, false)`.
- [ ] **Step 2: `befriend` only under `WaveRun`:** in a level territory, a purified champion no longer becomes a companion. `WaveRun` territories keep `befriend` as today, so Méthis, Tiède and Ondine can still be won until their territory is ported. It's deleted with `WaveRun`. Rewrite Sol's header comment (captive, not "the Grand Gluant, purified"). The other companions' comments change with their port.
- [ ] **Step 3: Verify.** Run `pnpm check`, expected PASS. Then clear the save (`localStorage` key `constantine-faille-v1`) and play `?territory=goudron&level&admin` to the Prison: Sol is rescued, then absent from the next run's map. Clear the save again and let the timer run out: Sol is lost, then present again on the next run.
- [ ] **Step 4: Commit** `feat(run): Prison room, rescue the territory's companion`

---

### Task 8: The Cœur, and the Marais as a level

**Files:**

- Create: `src/faille/run/heart.ts`
- Modify: `src/faille/arenas/goudron.ts` (becomes a `LevelTerritoryDef`: the fixed map and positions become dressing rules and set pieces), `src/faille/arenas/index.ts`, `src/faille/enemies/petrole.ts` (the Grand Gluant's tide reads islets from the zones), `src/faille/run/room-run.ts`, `src/scenes/GameScene.ts`, `src/i18n.ts`

**Interfaces:**

- Consumes: `encounterFor("coeur")`, `surgeFor` (Task 2); `Faille.graine` (Task 3).
- Produces:

```ts
/** The Cœur: the champion holds the caged Graine; purified, it frees it; the surge attacks it while it takes root. */
export class Heart {
  constructor(host: RunHost, room: LevelRoom, def: LevelTerritoryDef);
  readonly phase: "champion" | "surge" | "done";
  start(): void;
  update(time: number): void;
}
```

- [ ] **Step 1: The Cœur flow:**
  - The Graine sprite stands on its dais at the Cœur's centre with `graine = "caged"`. Darken it with `setTint(0x5a4a70)`, and draw a dark pulsing tether (Graphics line, depth just above the Graine) from it to the champion while he lives. The HUD Graine bar stays hidden.
  - The doors close and the champion phase starts (`encounterFor("coeur")`).
  - When the champion is purified: tether gone, tint cleared, `graine = "open"`, then a French story banner: `Mère Nature purifie ${champion}...\nLa Graine-Lumière est libre ! Protège-la le temps qu'elle reprenne racine.`
  - After a 2 s beat, `surgeFor(...)` with `trapLevel` 1. The `"seed"` defeat is now possible.
  - Surge cleared: `host.liberate()`.
- [ ] **Step 2: The Marais as a level.** Turn `GOUDRON` into a `LevelTerritoryDef`:
  - Floor frames, walls and anims carry over.
  - `dress` scatters the Marais' content on a room's free floor, by densities in a typed table at the top of the file: pools (bog zones), drowned trees, props (same frames), 1–2 lanterns as the room's real lights, mist and fluff emitters bounded to the room, wisps over pools, and wall pipes on the north face.
  - Set pieces: the pumpjack (any role except Entrée), the islets (2 islets, required in the Cœur, allowed in Combat), a boardwalk stretch (`=` `|` `_` overlays, any role), and the dais.
  - The prison hook is a tar cage around Sol, which melts on `free()`.
  - The trap keeps its tuning and reads `f.arena.floor` (the current room).
  - Delete the fixed `MAP`, `TREES`, `LANTERNS`, `PROPS` and `POOLS` positions, and remove the `&level` switch from Task 6.
- [ ] **Step 3: Grand Gluant.** In the Cœur, the tide spares the zones of kind `"islet"`. Check his whole kit in a room of minimum size (`RUN.floor.min`), and in the largest.
- [ ] **Step 4: Verify.** Run `pnpm check`, expected PASS. Then play a full Marais run (`?territory=goudron&admin`), then without admin:
  - different maps on two runs
  - the Marais look in every room
  - the Cœur has islets
  - the Graine is safe during the champion fight and can be lost during the surge
  - liberation goes back to the Sanctuary as today

  Look at the Cœur and the corridors in WebGL and in Canvas (`?canvas` if available, or `type: Phaser.CANVAS` locally).

- [ ] **Step 5: Commit** `feat(goudron): the Marais as a generated level, with its Cœur`

---

### Task 9: Save, resume and test switches

**Files:**

- Modify: `src/progress.ts`, `src/scenes/GameScene.ts`, `src/scenes/MapScene.ts:148-154`, `src/scenes/SanctuaryScene.ts:819-821`, `src/i18n.ts`
- Test: `src/progress.test.ts` (new)

**Interfaces:**

- Produces:

```ts
/** palier value meaning "the Élite is beaten" for a level territory (2 so 3-wave saves at the wave-2 palier read the same). */
export const ELITE_PALIER = 2;
/** The run to start: a full level, or a short one straight to the Cœur after the checkpoint. */
export function levelShape(save: Save, t: TerritoryId, flags: UrlFlags): LevelShape;
export interface UrlFlags {
  territory: TerritoryId | null;
  wave: number | null;
  room: RoomRole | null;
  seed: string | null;
  admin: boolean;
  reduce: boolean;
}
```

`?room=elite|coeur|prison|tresor|combat` gives a short level, Entrée then that room (the Élite brings its Cœur). `?seed=abc` replays a map. `?wave=` stays for `WaveRun` territories only. The new tr key `resumeHeart` is "{name}\nReprise au Cœur" / "{name}\nResume at the Heart". Map and Sanctuary show "Reprise au Cœur" for a level territory with `palier >= ELITE_PALIER`.

- [ ] **Step 1: Write the failing tests** in `progress.test.ts`:

```ts
it("starts a full level with no palier", ...)            // levelShape(fresh, "goudron", noFlags) → { kind: "full" }
it("resumes at the Cœur after the Élite", ...)           // palier.goudron = 2 → { kind: "short", to: "coeur" }
it("reads an old 3-wave save at palier 2 as the Élite beaten", ...) // same as above, from a JSON save string {"v":1,"palier":{"goudron":2},...}
it("lets ?room= pick a short level", ...)                // flags.room = "prison" → { kind: "short", to: "prison" }
```

- [ ] **Step 2: Run them to make sure they fail.** Run: `pnpm test src/progress.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `levelShape` and the flags. Wire the seed: `flags.seed ?? String(Date.now())`. Update the urlFlags doc comment and the CLAUDE.md line on test switches.
- [ ] **Step 4: Run** `pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(progress): resume at the Cœur, ?room= and ?seed= switches`

---

### Task 10: HUD: minimap, room line, Graine bar

**Files:**

- Create: `src/scenes/hud/minimap.ts`
- Modify: `src/scenes/HudScene.ts` (`HudState`), `src/scenes/GameScene.ts` (`hudState`), `src/i18n.ts` (`hudLine`)

**Interfaces:**

- Produces:

```ts
export interface MinimapRoom {
  x: number;
  y: number;
  w: number;
  h: number;
  role: RoomRole;
  visited: boolean;
  current: boolean;
}
export interface HudState {
  /* …existing… */ label: string;
  seedShown: boolean;
  minimap: MinimapRoom[] | null;
} // `wave`/`waves` replaced by `label`; null minimap under WaveRun
export function drawMinimap(
  g: Phaser.GameObjects.Graphics,
  rooms: MinimapRoom[],
  x: number,
  y: number,
  scale: number,
): void;
```

`hudLine` becomes "{territory} · {label} Sève {seve} Éclats {eclat}". `WaveRun.label` gives "Vague {wave}/{waves}".

- [ ] **Step 1: Implement.**
  - The minimap sits top right: visited rooms filled, rooms next to a visited one outlined, the current room bright, and a dot of the role's colour (Élite and Cœur pink `0xf050f8`, Prison gold `0xffd23f`, Trésor green).
  - Corridors are drawn as lines between door centres.
  - On touch, keep it clear of `TouchScene`'s buttons.
  - The Graine bar only shows when `seedShown` (graine open, or always under `WaveRun`).
- [ ] **Step 2: Verify.** Run `pnpm check`, expected PASS. Then look at it at 640×360 and on a phone-size window with touch controls.
- [ ] **Step 3: Commit** `feat(hud): minimap and room line`

---

### Task 11: Music and analytics follow the rooms

**Files:**

- Modify: `src/sfx.ts`, `src/scenes/GameScene.ts` (`bindMusic`), `src/analytics/events.ts`, `src/analytics/tracker.ts`, `src/analytics/observer.ts`
- Test: `src/analytics/tracker.test.ts`, `src/sfx.test.ts` (new)

**Interfaces:**

- Produces:

```ts
// sfx.ts — tiers by room: calm through the first combat, rising with depth, top tier in the Cœur
export function roomMusic(t: TerritoryId, role: RoomRole, depth: number): SfxKey | null;
// events.ts
export type Level = `${TerritoryId}-${string}`;
export const roomLevel = (t: TerritoryId, role: RoomRole, depth: number): Level; // "goudron-combat-2", "goudron-elite", "goudron-coeur"
room_start: { level: Level; attempt: CountBucket };
room_cleared: { level: Level; attempts: CountBucket };
prison_end: { companion: CompanionId; rescued: boolean };
// tracker.ts
roomStart(t: TerritoryId, room: { role: RoomRole; depth: number }): void;
roomCleared(t: TerritoryId, room: { role: RoomRole; depth: number }): void;
prisonEnd(companion: CompanionId, rescued: boolean): void;
```

`defeat` and `territory_left` take the current room's level under `RoomRun`. The observer reads it through a new `f.where(): Level` on `Faille`, set by the flow. `territory_enter.wave` becomes 1 for a full level and 2 for a resume at the Cœur.

- [ ] **Step 1: Write the failing tests:**

```ts
// sfx.test.ts
it("keeps the first tier through the first combat", ...)  // roomMusic("goudron","combat",1) === "music-goudron-1"
it("rises with depth and tops out in the Cœur", ...)      // combat depth 3 → -2, elite → -2, coeur → -3
// tracker.test.ts
it("tracks a room run: two tries at the Élite, then the Cœur", ...) // roomStart elite ×2, roomCleared elite → room_start attempt "1","2", room_cleared attempts "2", levels "cendres-elite"
it("tracks a rescue", ...)                                 // prisonEnd("sol", true) → ["prison_end", { companion: "sol", rescued: true }]
```

- [ ] **Step 2: Run them to make sure they fail.** Run: `pnpm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** `bindMusic` listens to `ROOM` as well as `WAVE`. The observer maps `ROOM`, `ROOM_CLEARED` and `PRISON`. `sfx.ts` imports `RoomRole` as a type only, so the test doesn't load Phaser; if it does, move `roomMusic` into a small pure module.
- [ ] **Step 4: Run** `pnpm check`. Expected: PASS. Then in dev, play a room and check the console logs `room_start` and `room_cleared` with `goudron-combat-1`.
- [ ] **Step 5: Commit** `feat: music tiers and analytics by room`

---

### Task 12: Phone check

**Files:** none unless the check fails.

- [ ] **Step 1: Measure.** Use `pnpm build && pnpm preview --host` on a mid-range phone. Measure the time from the Brèche to the first frame and the frame rate during a Combat room. Do it once on the Marais level and once on `?territory=brumes` (today's single room) as the bar.
- [ ] **Step 2: Decide.** If the level is within 20 % of the bar on both, note the numbers in the PR description and stop. If not, make `buildLevel` build only the current room and its neighbours, building the next ones as a door opens, and measure again. This is the spec's fallback; it doesn't change the design.
- [ ] **Step 3: Commit** any change as `perf(level): build rooms near the player only`.

---

## Later phases (one plan each, after this one ships)

1. **Port Brumes, Cendres and Rouille** through `LevelTerritoryDef`, one at a time. Each port fills in the contract: dressing rules, set pieces, prison hook, trap reading the current room (Rouille's trap reads `f.wave > 0` at `rouille.ts:818` and becomes `trapActive`), and the boss kit checked in small and large rooms. The measure of success from the spec is that a port touches only the territory's own files and its sprite script.
2. **Delete the wave path** once the last territory is ported:
   - delete `WaveRun`, `befriend`, `ArenaTerritoryDef`, `standardWave`, `trapLevel` and `WAVES_PER_TERRITORY`
   - delete the `WAVE` and `CLEARED` bus events, along with `wave_start` and `wave_cleared` in analytics
   - delete `?wave=`, and the `resumeWave`, `wave`, `lastWave` and `waveCleared` tr keys
