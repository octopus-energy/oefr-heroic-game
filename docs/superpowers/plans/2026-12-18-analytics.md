# Play Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Send Vercel Web Analytics custom events for territories, waves, retries, defeats and play time, without any tracking call inside scenes.

**Architecture:** A typed event catalogue (`events.ts`) and a single sink (`sink.ts`, the only file importing `@vercel/analytics`). Pure, unit-tested logic (`session.ts`: buckets, attempt counters, active-time clock; `tracker.ts`: game facts → catalogue events). A thin Phaser wiring (`observer.ts`) subscribes to the Game scene's `FAILLE_EVENTS` bus on each scene `CREATE`, started once from `main.ts`.

**Tech Stack:** Phaser 4, TypeScript (strict), Vite 8, `@vercel/analytics@2.0.1`, `vitest@5.1.2` (new, for the pure modules).

**Spec:** `docs/superpowers/specs/2026-12-18-analytics-design.md`

## Global Constraints

- At most **2 flat properties** per event (string, number, boolean). Event and property names exactly as in the spec's table.
- `level` is `"<territory>-<wave>"`, e.g. `cendres-2`.
- Count buckets: `"1"`, `"2"`, `"3"`, `"4"`, `"5+"`. Minute buckets: `"<1"`, `"1-5"`, `"5-15"`, `"15-30"`, `"30-60"`, `"60+"` (lower bound inclusive).
- Only `src/analytics/sink.ts` imports `@vercel/analytics`. No scene imports `src/analytics/`.
- Modes: dev build → log to console (`console.debug`), never send. `?notrack` → off. Production otherwise → send. (Admin is dev-only already, so it never sends.)
- Attempt counters: `localStorage` key `constantine-attempts-v1`, JSON `Record<level, number>`, separate from the save. Blocked storage must never throw.
- No personal data, no identifier of our own.
- Dependencies pinned to exact versions. Code and comments in English. Listeners via event constants, never raw strings. `pnpm check` passes after every task.

## Review Focus

1. **Closing the landing's play layer removes the game iframe**: `session_end` must still leave (check the Network tab for the `/_vercel/insights/event` request; `pagehide` fires in the removed iframe).
2. **Retry with R after a defeat restarts the Game scene**: exactly one `territory_enter` and one `wave_start` (attempt +1) per restart, no doubled listeners. Pinned by a tracker test (Task 2) and the browser check (Task 4).
3. **Private window / blocked storage**: attempts fall back to memory, nothing throws. Pinned by a test in Task 1.
4. **Tab hidden then shown again**: the clock pauses while hidden; `session_end` is sent once per visit only. Pinned by tests in Tasks 1 and 2.
5. **Landing pauses the game (`PLAY_MESSAGE.pause`)**: active time stops counting until `resume`. Checked in Task 4.

---

### Task 1: Test runner and session helpers

**Files:**

- Modify: `package.json` (devDependency `vitest@5.1.2` exact; script `"test": "vitest run"`; `check` becomes `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test`)
- Create: `src/analytics/session.ts`
- Test: `src/analytics/session.test.ts`

**Interfaces:**

- Produces:
  - `type CountBucket = "1" | "2" | "3" | "4" | "5+"`; `countBucket(n: number): CountBucket` (n ≤ 1 → `"1"`)
  - `type MinutesBucket = "<1" | "1-5" | "5-15" | "15-30" | "30-60" | "60+"`; `minutesBucket(ms: number): MinutesBucket`
  - `type KeyValueStore = Pick<Storage, "getItem" | "setItem">`
  - `class Attempts { constructor(store: KeyValueStore | null); start(level: string): number; clear(level: string): number }` — `start` increments and returns the new count; `clear` returns the count (at least 1) and forgets the level. Store errors (throwing `getItem`/`setItem`, bad JSON) fall back to an in-memory map.
  - `class PlayClock { constructor(now?: () => number); pause(): void; resume(): void; elapsed(): number }` — starts running; `pause`/`resume` are idempotent; `elapsed` is active ms. Default `now` is `performance.now`.

- [ ] **Step 1: Install vitest**

Run: `pnpm add -D -E vitest@5.1.2`, then edit the `test` and `check` scripts as above.

- [ ] **Step 2: Write the failing tests** in `src/analytics/session.test.ts`

```ts
it("buckets counts", () => {
  expect([0, 1, 2, 4, 5, 12].map(countBucket)).toEqual(["1", "1", "2", "4", "5+", "5+"]);
});
it("buckets minutes, lower bound inclusive", () => {
  const m = 60_000;
  expect([0, m - 1, m, 5 * m, 15 * m, 30 * m, 60 * m].map(minutesBucket)).toEqual([
    "<1",
    "<1",
    "1-5",
    "5-15",
    "15-30",
    "30-60",
    "60+",
  ]);
});
it("counts attempts per level and resets on clear", () => {
  const a = new Attempts(memoryStore());
  expect([a.start("cendres-2"), a.start("cendres-2"), a.start("goudron-1")]).toEqual([1, 2, 1]);
  expect(a.clear("cendres-2")).toBe(2);
  expect(a.start("cendres-2")).toBe(1);
});
it("keeps attempts across instances through the store", () => {
  const s = memoryStore();
  new Attempts(s).start("brumes-3");
  expect(new Attempts(s).start("brumes-3")).toBe(2);
  expect(s.getItem("constantine-attempts-v1")).toBe('{"brumes-3":2}');
});
it("survives a store that throws", () => {
  const broken = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  const a = new Attempts(broken);
  expect([a.start("x-1"), a.start("x-1")]).toEqual([1, 2]);
});
it("counts only active time", () => {
  let t = 0;
  const c = new PlayClock(() => t);
  t = 1000;
  c.pause();
  c.pause();
  t = 5000;
  c.resume();
  c.resume();
  t = 7000;
  expect(c.elapsed()).toBe(3000);
});
```

(`memoryStore()` is a small `Map`-backed `KeyValueStore` helper in the test file.)

- [ ] **Step 3: Run to see them fail**

Run: `pnpm test` — Expected: FAIL, cannot resolve `./session`.

- [ ] **Step 4: Implement `src/analytics/session.ts`** with the interfaces above. Bucket thresholds as a typed constant table at the top of the file.

- [ ] **Step 5: Run tests and check**

Run: `pnpm test && pnpm check` — Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml src/analytics/session.ts src/analytics/session.test.ts
git commit -m "feat(analytics): session helpers for buckets, attempts and active time"
```

### Task 2: Event catalogue, sink and tracker

**Files:**

- Modify: `package.json` (dependency `@vercel/analytics@2.0.1` exact)
- Modify: `src/faille/types.ts` (add `export type DefeatCause = "player" | "seed";` next to `FAILLE_EVENTS`)
- Create: `src/analytics/events.ts`, `src/analytics/sink.ts`, `src/analytics/tracker.ts`
- Modify: `src/landing.ts` (call `startPageViews()` once at module top level)
- Test: `src/analytics/sink.test.ts`, `src/analytics/tracker.test.ts`

**Interfaces:**

- Consumes: Task 1's `countBucket`, `minutesBucket`, `Attempts`, `PlayClock`.
- Produces:
  - `events.ts`: `type Level = \`${TerritoryId}-${number}\``; `level(t: TerritoryId, wave: number): Level`;
    `interface AnalyticsEvents { territory_enter: { territory: TerritoryId; wave: number }; wave_start: { level: Level; attempt: CountBucket }; wave_cleared: { level: Level; attempts: CountBucket }; defeat: { level: Level; cause: DefeatCause }; territory_left: { level: Level; safe: boolean }; liberated: { territory: TerritoryId; minutes: MinutesBucket }; session_end: { minutes: MinutesBucket; furthest: TerritoryId | "none" } }`; `type EventName = keyof AnalyticsEvents`. A comment at the top: each event has at most 2 flat properties (Vercel Pro limit); removing a feature means removing its entry.
  - `sink.ts`: `type Sink = <E extends EventName>(name: E, props: AnalyticsEvents[E]) => void`; `type AnalyticsMode = "send" | "log" | "off"`; `analyticsMode(): AnalyticsMode` (from `import.meta.env.DEV` and `?notrack`); `createSink(mode: AnalyticsMode, send?: (name: string, props: Record<string, string | number | boolean>) => void): Sink` (default `send` is Vercel's `track`); `startPageViews(): void` (calls Vercel's `inject({ mode: "production" })` once, only in `"send"` mode).
  - `tracker.ts`: `class RunTracker { constructor(sink: Sink, attempts: Attempts, clock: PlayClock); enter(t: TerritoryId, firstWave: number): void; waveStart(t: TerritoryId, wave: number): void; waveCleared(t: TerritoryId, wave: number): void; defeat(t: TerritoryId, wave: number, cause: DefeatCause): void; left(t: TerritoryId, wave: number, safe: boolean): void; liberated(t: TerritoryId): void; sessionEnd(furthest: TerritoryId | "none"): void }`. `enter` remembers `clock.elapsed()`; `liberated` sends the bucketed difference; `sessionEnd` sends `clock.elapsed()` bucketed and is a no-op after its first call.

- [ ] **Step 1: Install** — `pnpm add -E @vercel/analytics@2.0.1`

- [ ] **Step 2: Write the failing tests**

`sink.test.ts`:

```ts
it("send mode forwards name and props", () => {
  const send = vi.fn();
  createSink("send", send)("defeat", { level: "cendres-2", cause: "seed" });
  expect(send).toHaveBeenCalledWith("defeat", { level: "cendres-2", cause: "seed" });
});
it("log mode never sends", () => {
  const send = vi.fn();
  const log = vi.spyOn(console, "debug").mockImplementation(() => {});
  createSink("log", send)("wave_start", { level: "goudron-1", attempt: "1" });
  expect(send).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalled();
});
it("off mode does nothing", () => {
  const send = vi.fn();
  createSink("off", send)("liberated", { territory: "brumes", minutes: "5-15" });
  expect(send).not.toHaveBeenCalled();
});
```

`tracker.test.ts` (fake sink collecting `[name, props]`, fake clock with settable time, `Attempts(null)`):

```ts
it("tracks a run: enter, two tries at wave 1, clear, liberate", () => {
  tr.enter("cendres", 1);
  tr.waveStart("cendres", 1);
  tr.defeat("cendres", 1, "player");
  tr.enter("cendres", 1); // retry after R
  tr.waveStart("cendres", 1);
  tr.waveCleared("cendres", 1);
  t = 6 * 60_000;
  tr.liberated("cendres");
  expect(sent).toEqual([
    ["territory_enter", { territory: "cendres", wave: 1 }],
    ["wave_start", { level: "cendres-1", attempt: "1" }],
    ["defeat", { level: "cendres-1", cause: "player" }],
    ["territory_enter", { territory: "cendres", wave: 1 }],
    ["wave_start", { level: "cendres-1", attempt: "2" }],
    ["wave_cleared", { level: "cendres-1", attempts: "2" }],
    ["liberated", { territory: "cendres", minutes: "5-15" }],
  ]);
});
it("left reports the level and whether it was safe", () => {
  tr.left("rouille", 2, true);
  expect(sent).toEqual([["territory_left", { level: "rouille-2", safe: true }]]);
});
it("sends session_end once", () => {
  tr.sessionEnd("goudron");
  tr.sessionEnd("goudron");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toEqual(["session_end", { minutes: "<1", furthest: "goudron" }]);
});
```

- [ ] **Step 3: Run to see them fail** — `pnpm test`, Expected: FAIL (missing modules).

- [ ] **Step 4: Implement** `events.ts`, `sink.ts`, `tracker.ts`, `DefeatCause`, and the `startPageViews()` call in `landing.ts`.

- [ ] **Step 5: Run tests and check** — `pnpm test && pnpm check`, Expected: pass.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml src/faille/types.ts src/analytics src/landing.ts
git commit -m "feat(analytics): typed event catalogue, Vercel sink and run tracker"
```

### Task 3: Game events on the bus

**Files:**

- Modify: `src/faille/types.ts` (`FAILLE_EVENTS`)
- Modify: `src/scenes/GameScene.ts` (`gameOver`, its two callers near lines 1584 and 1598, `liberate`, `leave`, `choosePalier`, the `faille` field)

**Interfaces:**

- Consumes: `DefeatCause` (Task 2).
- Produces:
  - `FAILLE_EVENTS.DEFEAT: "defeat"` — `(cause: DefeatCause)`, emitted at the start of `gameOver`.
  - `FAILLE_EVENTS.LIBERATED: "liberated"` — `()`, emitted at the start of `liberate`.
  - `FAILLE_EVENTS.LEFT: "left"` — `(safe: boolean)`: in `choosePalier` when `goOn` is false (`safe = true`); in `leave` only when `!this.over`, with `safe = this.choosing` read before banking.
  - `gameOver(cause: DefeatCause)` picks its message itself (`"player"` → `tr("playerDown")`, `"seed"` → `tr("seedOut")`).
  - `GameScene.faille` becomes public (`faille!: Faille`, comment: read by the analytics observer).
  - Each constant keeps a doc comment with its payload, like the existing ones.

- [ ] **Step 1: Implement** the changes above.

- [ ] **Step 2: Check** — `pnpm check`, Expected: pass.

- [ ] **Step 3: Commit**

```bash
git add src/faille/types.ts src/scenes/GameScene.ts
git commit -m "feat: emit defeat, liberated and left on the game bus"
```

### Task 4: Observer wiring and docs

**Files:**

- Create: `src/analytics/observer.ts`
- Modify: `src/main.ts` (call `startAnalytics(game)` after `new Phaser.Game`)
- Modify: `CLAUDE.md` (project layout line for `src/analytics/`; a Good practice line: "New gameplay facts go on `FAILLE_EVENTS`; to track one, add it to `src/analytics/events.ts` and map it in `tracker.ts`/`observer.ts`, never call tracking from a scene"; mention `pnpm test` in Commands and that `check` runs it)

**Interfaces:**

- Consumes: everything above.
- Produces: `startAnalytics(game: Phaser.Game): void`.

Wiring (decisions the implementer can't infer):

- Build `sink = createSink(analyticsMode())`; return early when the mode is `"off"`. Call `startPageViews()`. Create `Attempts(window.localStorage)` inside a try (null on throw), one `PlayClock`, one `RunTracker`.
- The Game scene object persists across restarts, so register **once**: `game.scene.getScene("Game").events.on(Phaser.Scenes.Events.CREATE, ...)`. `getScene` is valid once the game has booted: register inside `game.events.once(Phaser.Core.Events.READY, ...)`.
- On each `CREATE`: `const f = (scene as GameScene).faille; const t = f.territory.id; tracker.enter(t, f.wave + 1);` then subscribe on `f.bus` to `WAVE` → `waveStart(t, wave)`, `CLEARED` → `waveCleared(t, wave)`, `DEFEAT` → `defeat(t, f.wave, cause)`, `LEFT` → `left(t, f.wave, safe)`, `LIBERATED` → `liberated(t)`. The bus is recreated per run and cleared on `SHUTDOWN`, so no manual removal.
- Clock: `game.events` `Phaser.Core.Events.HIDDEN` → `pause`, `VISIBLE` → `resume`; `window` `message` with `event.origin === window.location.origin` and `PLAY_MESSAGE.pause` / `.resume` → `pause` / `resume`.
- `session_end`: on `window` `pagehide`, and on `document` `visibilitychange` when hidden → `tracker.sessionEnd(furthest)`, where `furthest` is the last of `TERRITORY_ORDER` in `loadSave().liberated`, or `"none"`.

- [ ] **Step 1: Implement** `observer.ts`, the `main.ts` call and the `CLAUDE.md` lines.

- [ ] **Step 2: Check** — `pnpm check`, Expected: pass.

- [ ] **Step 3: Browser check** — `pnpm dev`, open `http://localhost:8080/game.html?territory=goudron`, console filtered on `analytics`:
  - entering logs `territory_enter { territory: "goudron", wave: 1 }` then `wave_start { level: "goudron-1", attempt: "1" }`;
  - lose, press R: one new `territory_enter` and `wave_start` with `attempt: "2"` (no doubles);
  - clear wave 1: `wave_cleared { attempts: "2" }`; at the palier choose to go home: `territory_left { safe: true }`;
  - switch tab and back, then close the tab: one `session_end` only.
  - From the landing (`http://localhost:8080/`), open Play, press Esc to pause: time stops (pause/resume visible with a temporary breakpoint or by the `session_end` minutes).

- [ ] **Step 4: Commit**

```bash
git add src/analytics/observer.ts src/main.ts CLAUDE.md
git commit -m "feat(analytics): observe game runs and send play events"
```

After deploy (outside this plan): turn on Web Analytics in the Vercel project, then check in the Network tab that closing the play layer sends `session_end` (Review Focus 1).
