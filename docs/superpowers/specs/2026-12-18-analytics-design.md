# Play analytics with Vercel Web Analytics

## Why

See how people play: which territories and waves they reach, how long they play, and how
often they retry a wave before clearing it, mainly to tune difficulty. Tracking must stay
out of the way of game development: adding or removing a feature should not mean hunting
down `track()` calls.

## Goals, non-goals

- Goals: levels played, retries before a clear, defeats and their cause, play time, where
  players stop. Page views on the landing page and the game.
- Non-goals (for now): per-player funnels, retention, averages. Vercel Analytics only
  counts events and filters them by property; these would need PostHog or our own
  Postgres later. The design keeps that switch to one new sink file.
- Anti-goals: tracking calls scattered through scenes; any personal data; tracking in dev
  or admin runs polluting the numbers.

## Constraints

- Vercel **Pro**: custom events are Pro only, with **at most 2 flat properties** per event
  (strings, numbers, booleans). Assumed: the game is deployed on a Pro team with Web
  Analytics enabled in the project.
- No averages in the dashboard, so durations and counts are sent as **buckets** (strings).
- Cookieless, daily hashed visitor: no consent banner needed; we add no identifier of our own.

## Approaches considered

1. **Vercel Web Analytics** (chosen): built-in dashboard, no backend, cookieless. Counts
   only, 2 properties per event.
2. PostHog EU: funnels, retention and averages out of the box; a third-party service.
3. Postgres on Vercel (Neon) behind an `api/events` function: any question in SQL, but an
   open endpoint, dashboards and migrations to maintain.

Chosen for now because it is enough to see levels, retries and play time, and costs no
backend. Retries and durations are computed in the game and sent once, already summarised.

## Design

```
src/analytics/
  events.ts    the typed catalogue: every event name and its (max 2) properties
  observer.ts  started once from main.ts; turns scene changes and game events into events
  session.ts   active play time (paused when the tab is hidden or the landing pauses the
               game), per-wave attempt counters, buckets
  sink.ts      the one place that knows Vercel: track() in production, console in dev,
               nothing in admin runs or with ?notrack
```

- **Scenes never import analytics.** `observer.ts` listens to Phaser scene events
  (`Phaser.Scenes.Events.CREATE` / `SHUTDOWN` of `Game`, `Sanctuary`, `Map`) and to the
  Game scene's existing `FAILLE_EVENTS` bus, which `GameScene` exposes read-only.
- **Three gameplay events added to `FAILLE_EVENTS`**, useful beyond tracking:
  `DEFEAT (cause: "player" | "seed")`, `LIBERATED`, `LEFT (safe: boolean)`, emitted from
  `gameOver()`, `liberate()`, `leave()` / `choosePalier(false)`.
- **The catalogue is a TypeScript map** `{ eventName: { prop: type } }`; `track()` only
  accepts names and properties from it. Removing a feature means deleting its entry, and
  `pnpm check` points at what's left.
- `level` is `"<territory>-<wave>"` (e.g. `cendres-2`) so territory and wave fit in one
  property.

### Events

| Event             | Properties                                                     | Answers                           |
| ----------------- | -------------------------------------------------------------- | --------------------------------- |
| `territory_enter` | `territory`, `wave` (first wave, >1 when resuming at a palier) | which territories are played      |
| `wave_start`      | `level`, `attempt` (`"1"`…`"5+"`)                              | levels reached, how often retried |
| `wave_cleared`    | `level`, `attempts` (`"1"`…`"5+"`)                             | retries needed to clear           |
| `defeat`          | `level`, `cause` (`player` / `seed`)                           | where and why players lose        |
| `territory_left`  | `level`, `safe` (at a palier or running away)                  | where players give up             |
| `liberated`       | `territory`, `minutes` (bucket)                                | time to free a territory          |
| `session_end`     | `minutes` (bucket), `furthest` (furthest territory freed)      | play time per visit               |

- Attempt counters are kept in `localStorage` (own key, separate from the save), per
  level, reset when that level is cleared, so retries count across visits.
- Minute buckets: `<1`, `1-5`, `5-15`, `15-30`, `30-60`, `60+`. Only active time counts.
- `session_end` is sent once per visit, on `pagehide` or when the landing closes its play layer (it tells the game first). Not on a tab switch, which would end the visit early.
- Page views: `inject()` once on the landing page and once in the game.

## Left to the builder

- Exact hook point for `territory_enter` (Game `CREATE` with its `data`) and how
  `GameScene` exposes its bus and territory.
- Whether the landing page's play-layer pause message is read in `session.ts` directly.
- The `@vercel/analytics` version (pin an exact one).
