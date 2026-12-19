# Rooms and corridors: a generated level per territory

## Intent

Today a territory is one hand-made room (the `MAP` in `src/faille/arenas/<territory>.ts`) where the
player fights 3 waves around the Graine-Lumière. Every run looks the same, which makes the game repetitive.

Like Enter the Gungeon, each run of a territory becomes a **level generated at random**: rooms of random
size joined by random corridors. Each room has a role, so the pace varies: fast fights, a captive companion
to rescue, a breather, a mini-boss, and the heart room where the champion holds the stolen Graine.

Success: two runs of the same territory have a different map and a different order of encounters, but are
still recognisably that territory (its floor, its trap, its set pieces).

## Goals

- A new map each run: room count, room sizes, layout and corridors are random (seeded by a run seed).
- Room roles that change the pace: combat, prison (companion), treasure/rest, elite (mini-boss), heart (champion).
- A story beat in the heart room: Mazoutor's champion guards the stolen Graine-Lumière; Constantine takes it back.
- Keep the game's tower-defence identity, in the finale: once freed, the Graine has to be defended while it takes root.
- Works on phones (touch controls, `mediump` GPUs, load time) as well as today.
- **Easy to replicate.** The run's structure (roles, generator, doors, waking, checkpoint) is shared code
  that knows no territory. A new territory, built the same way, is only its own content plugged into one
  typed definition (see _Adding a territory_), with no change to `GameScene`, the generator or the room roles.

## Non-goals

- No new territories, arms or enemy families.
- No change to the village, the Map scene or the economy (Sève, Éclats), apart from what the new flow needs.
- No full Gungeon feature set: no shops, no secret rooms, no keys or locked chests, no item pool.

## Anti-goals (a failure even if it works)

- Rooms that all feel alike: a random rectangle with random monsters, without the territory's look and trap.
- A map you can get lost in, or have to backtrack through for long: corridors are short and the way ahead stays readable.
- Load times or frame rate on phones noticeably worse than today's single room.
- Losing what makes the game its own: the Graine, the companions, the traps that grow stronger.

## Decisions taken with the user

1. **The Graine-Lumière lives in the heart room only.** Other rooms have no Graine and you can only lose
   there because Constantine falls (no `"seed"` defeat).
2. **The heart room tells a story:** the territory's champion (Grand Gluant, Bulle-Mère, Mineur, Chaudière)
   defends the captured Graine. Constantine attacks; the boss defends.
3. **Fully random layout** (Gungeon style): random room sizes (with a minimum, never cramped), joined by
   random corridors. Not a fixed map with variations.
4. **Companions are rescued in their own room.** Each territory has one prison room holding its companion
   (Sol, Méthis, Tiède, Ondine). Once rescued, the companion joins for good and the prison room no longer
   appears in that territory's runs. Companions are no longer the purified champion.
5. **The checkpoint is the elite room.** Beating the mini-boss saves a palier: the player may go home with
   all the loot, and the next visit starts in a freshly generated heart room.
6. **Approach A: one continuous level** (below).
7. **Outside the Cœur, everything targets Constantine.** Monsters that go for the Graine today chase
   Constantine instead (and his team, as `"player"` monsters do now); the tools and companions built around
   the Graine get a stand-in effect (see _Enemies, arms and companions without the Graine_). Combat, Prison and
   Élite rooms are pure action; the tower-defence side lives in the Cœur's finale.
8. **(Claude's call) In the Cœur the Graine is safe while the champion lives.** It is caged and the champion
   draws power from it: a clean boss fight first, then the surge where it can be hurt. Monsters only target it
   during the surge.

## Approaches considered

- **A. One continuous level (chosen).** The generator writes the whole level (rooms and corridors) as one
  ASCII map and `buildRoom` builds it in one go. You really walk from room to room through corridors.
  Only the current room is "awake" (enemies, trap, real lights). It is the closest to the corridors the user
  asked for. Cost: `GameScene` changes the most (waves become room encounters), and the bigger map takes longer
  to build, to be measured on a phone.
- **B. One room at a time.** Each room is built alone; a door fades to the next room. Closer to today's code
  and cheaper, but it drops the corridors, which are the point of the request, and the level feels like a series
  of screens. Rejected.
- **Later, if needed (not a separate design):** if building the whole map is too slow on phones, only
  build the rooms near the player. The design doesn't change.

## The run

```
[Entrée] ─ [Combat] ─ [Combat] ─┬─ [Prison: companion]   (until rescued)
                                ├─ [Trésor / repos]
                                └─ [Élite: mini-boss] ─ [Cœur: champion + Graine]
```

The level is a tree of rooms (a main path from Entrée to Cœur, with side branches). Proposed sizes:
6–9 rooms, the main path being Entrée → 2–4 Combat → Élite → Cœur, and Prison and Trésor/repos as side
branches off the main path before the Élite. The Cœur is only reachable through the Élite.

### Room roles

| Role               | What happens                                                                                                                                                                                                                                                                           | Notes                                                                                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entrée**         | No enemies. Mère Nature's intro banner; the companions appear.                                                                                                                                                                                                                         | Start point.                                                                                                                                                      |
| **Combat**         | One short, fast fight: one burst of the territory's monsters, sized to the room. Doors close on entry, open when cleared.                                                                                                                                                              | The trap's strength rises with depth (see below).                                                                                                                 |
| **Prison**         | The territory's companion is trapped (tar, gas bubble, cage...) and guarded. Clearing the guards frees them; the prison slowly hurts the captive, so the player has a reason to hurry.                                                                                                 | Only while the companion isn't rescued. If the captive is lost, the room just stays cleared; they can be rescued on a later run.                                  |
| **Trésor / repos** | No fight. Loot (Sève, Éclats and the existing rare drops: Rosée, Rayon, Brise) or a heal for Constantine.                                                                                                                                                                              | Breather. No new items.                                                                                                                                           |
| **Élite**          | The territory's mini-boss with an escort. Clearing it saves the palier and offers _Continue / Go home_.                                                                                                                                                                                | Checkpoint.                                                                                                                                                       |
| **Cœur**           | The champion guards the captured Graine, caged and out of reach (no damage, Graine life bar hidden). Purifying him frees it. Then a last surge of the territory's monsters (today's wave 3, "la libération") attacks the Graine while it takes root. Surviving it frees the territory. | Only room where the Graine exists, and the `"seed"` defeat can only happen during the surge. Champion escorts need retuning, since they no longer hit the Graine. |

The prison's mechanics (how the captive is held, how the timer looks, what "lost" means exactly) are left
to the builder within the frame above; one per territory, using that territory's theme.

### Doors and corridors

- Corridors are short, never wider than 2–3 tiles, and never hold enemies.
- Entering an unvisited room closes its doors and starts its encounter after a short beat; clearing it
  opens them. Rooms without a fight (Entrée, Trésor, a Prison already handled) don't close.
- The camera is bounded to the current room during a fight, and follows freely in corridors and cleared rooms.

### Difficulty and the trap

`trapLevel` becomes a function of the room's depth along the main path instead of the wave:
discreet in the first Combat rooms, rising through the Élite, full in the Cœur. Combat rooms deeper in
the level send more monsters, and the territory's `second` monster joins after the first Combat.
The 20-beat scenario order of `src/faille/waves.ts` is replaced by per-role encounter specs.

### Checkpoint and leaving

- Beating the Élite writes `save.palier[territory]` (meaning changes from "wave reached" to "elite beaten").
- _Go home_ at the checkpoint banks all the loot, as today. Coming back starts in a short generated level:
  an Entrée directly linked to a Cœur.
- Leaving any other time (TAB, pause panel) banks half the loot, as today. Defeat: half the loot, palier kept.
- Freeing the territory resets its palier, as today.

### Companions

- `save.companions` still lists the companions won; the prison room is generated only when the territory's
  companion isn't in it.
- The champion no longer becomes a companion (`befriend` goes away). Mère Nature purifying him stays as the
  story moment that frees the Graine.
- The team behaves as today in every room; the "protège" order guards Constantine outside the Cœur's surge.

### Enemies, arms and companions without the Graine

Today 12 of the 18 enemy defs have `target: "seed"`, and several AIs read `f.lightSeed` / `f.arena.seedPos`
directly (the gaz monsters orbit the Graine; charbon, huile and petrole do similar things). Outside the
Cœur's surge:

- `target: "seed"` resolves to Constantine. AIs that orbit or circle the Graine circle Constantine (or the
  room's centre, where circling a moving target reads badly; builder's call per monster).
- `Faille` exposes the Graine as optional (absent, or present-but-caged), so no plugin reads a Graine that
  isn't there. `onTouchSeed` and shots hitting the Graine only apply during the surge.
- **Arms and companions** with a Graine effect get a stand-in (Claude's call, tunable): the Arrosoir's and
  Méthis' Graine heal go to Constantine or the most wounded companion; Ondine's Raz-de-marée starts from
  Constantine; the Clé's ivy turrets stay as decoys and shooters (the `"defence"` monster still goes for them).
- Each territory's trap is checked against this: anything reading `f.wave` (the Rouille trap does) reads
  the room's depth instead.

## How the level is built

- **Generator** (new, pure code, unit tested): from a seed and the territory's set of room roles, places
  rectangles of random size (minimum size large enough for a fight and for the territory's set pieces),
  links them as a tree with corridors, and returns both the ASCII map for `buildRoom` and a list of rooms
  (rectangle, role, depth, doors). Seeded with `Phaser.Math.RandomDataGenerator`; the seed is new each run.
- **Empty space** gets a "void" character that `buildRoom` doesn't draw or collide with (rooms are closed
  by their own walls), so the map's cost is its rooms and corridors, not its bounding box.
- **Doors** are wall cells that become solid while the room is locked, with a visible door sprite.
- **Waking rooms:** only the current room runs its encounter, its share of the trap and its real lights
  (torches), to stay within `render.maxLights` (24) and today's CPU cost. Other rooms keep only cheap visuals.

## Each territory

- The hand-placed dressing becomes **placement rules** per room (scatter pools away from doors, trees on
  free floor, ...), seeded per room.
- Each territory keeps a few hand-made **set pieces** (the Marais' pumpjack and islets, a mine-cart rail...)
  that the generator places in rooms big enough for them. The Cœur and the Prison get their own set pieces.
- Anything that reads fixed positions has to read the current room instead, e.g. `MARSH_ISLETS`, which the
  Grand Gluant's tide spares: the Cœur of the Marais must contain islets.
- `TerritoryDef` changes from `buildArena` + `waves(wave)` to: floor/wall sheets and frames, room dressing
  rules, set pieces, and an encounter spec per role.

### Adding a territory

The four territories are ported through the same contract a fifth would use. A territory provides only:

- **Look:** floor sheet and weighted frames, wall sheet (`recolor` of the shared walls), ambient colour, camera grade.
- **Dressing rules:** what to scatter on a room's free floor (props, pools, decals), with densities, in a
  typed table at the top of its file.
- **Set pieces:** a few hand-made ASCII stamps with their dressing, each tagged with the roles it may
  appear in (any, Cœur, Prison...) and its minimum room size.
- **Encounters:** its monsters by slot (`base`, `second`, `mini`, `champion`, `previous`, as `FamilyPlan`
  today); the shared code turns them into each role's fight from the room's size and depth.
- **Trap**, reading the room it runs in and its depth.
- **Prison:** how its companion is held (the visual and the hurt-over-time), through one small hook.
- **Story text, music tiers, ambience,** as today.

Every tuning value of the run itself (room counts and sizes, depth curve, encounter sizes) lives in one
shared table, so the run can be retuned for every territory at once. A territory may override a value
only where the table allows it. The Marais port is the template: once done, porting each other territory
should be a "fill in the definition" job, and that is how the plan measures it.

### Rollout

1. The generator, doors, room waking and the new run flow, on the **Marais de Goudron** first.
   The implementation plan covers step 1 in full, and designs the new contracts (`TerritoryDef`, placement
   rules, set pieces, encounter specs, the optional Graine) against all four territories' traps and bosses,
   so the later ports don't rework them (Claude's call).

2. The other three territories ported one by one, each as its own phase. Until a territory is ported it keeps its current
   single-room arena and 3 waves, so the game stays playable at each step; the old wave path is deleted
   once the last territory is ported.

## Knock-on changes

- **Story text:** the companions' backstory (captives, not purified champions), the champion's banner in
  the Cœur, Mère Nature's intro lines. Story text stays French only.
- **Interface text** (`tr`): room cleared, checkpoint choice, resume banner ("resume at the heart"), in
  French and English.
- **Music:** the tiers map to room roles instead of waves (calm in Entrée/Trésor, tier rising with depth,
  top tier in the Cœur). `TERRITORY_MUSIC` and `bindMusic` change accordingly.
- **Analytics:** `wave_start` / `wave_cleared` and the `WAVE` / `CLEARED` bus events become room events
  (e.g. `room_start` / `room_cleared` with a level like `goudron-elite`), plus a companion rescue event. Follow
  the rules in CLAUDE.md (bus event → `events.ts` → `tracker.ts` → `observer.ts`, at most 2 flat properties).
- **Test switches:** `?wave=` is replaced by something like `?room=elite|heart|prison` (start a short level
  with that room next to the Entrée), and `?seed=` to replay a map. Admin N clears the current room.
- **HUD:** a small minimap of visited rooms (Gungeon style) so the way ahead stays readable.
- **Save:** `palier` changes meaning; old saves with `palier: 2` are read as "elite beaten".

## Left to the builder

- The exact generator algorithm (room placement, corridor routing), as long as rooms never overlap,
  corridors stay short and the level is a tree with the Cœur behind the Élite.
- Room size bounds, room counts per role and encounter sizes, as tuning tables.
- The look of doors and of the minimap.
- Each territory's prison mechanics and dressing rules.
- When to build only nearby rooms, if the full build turns out too slow on phones. The bar (Claude's call):
  today's single-room arena on a mid-range phone, for both load time and frame rate.
