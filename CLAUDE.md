# Heroic Game

Phaser 4 game written in TypeScript, bundled with Vite, linted with oxlint and formatted with oxfmt.

## Phaser skills

This project uses **Phaser 4**, not Phaser 3. Many Phaser 3 APIs (`preFX`, `postFX`, pipelines, `BitmapMask`, `setMask`, ...) no longer exist.

- Before writing Phaser code, load the `phaser4-core` skill, then the skill for the task (e.g. `physics-arcade`, `tweens`, `scenes`).
- Skills live in `.claude/skills/` and are copied from `node_modules/phaser/skills`. Don't edit them by hand: after upgrading Phaser, run `pnpm skills:sync`.

## Project layout

- `src/scenes/`: one class per Scene. `Boot` loads assets and anims, `Map` (companion selection), `Game` (a territory's run: its 3 waves, `WAVES_PER_TERRITORY`, for an arena territory, its generated rooms for a level territory), `Sanctuary` (the village), `Hud` (UI on its own camera, launched by `Game`), `Touch` (mobile controls). `hud/minimap.ts`: the level's map in the HUD corner.
- `src/territories.ts`: the four territories and their captive companions. `src/progress.ts`: the save, Sanctuary companion selection and URL test switches.
- `src/faille/`: what plugs into `Game`, through the `Faille` interface in `types.ts`. The Scene keeps the game rules.
  - `arenas/<territory>.ts`: the room, its trap and its waves (`room.ts` builds walls and floor from an ASCII map, `waves.ts` the scenario's wave order).
  - `level/`: a level territory's run map, pure where it can be tested. `generate.ts` the seeded rooms and corridors, `encounters.ts` each room's fight and trap strength, `gates.ts` the root gates' geometry, `doors.ts` the gates themselves, `build.ts` the plan turned into game objects (only rooms near Constantine awake), `tuning.ts` every run value (`RUN`), `types.ts` the territory contract (`LevelTerritoryDef`).
  - `run/`: how a run unfolds (`RunFlow`, `RunHost` in `types.ts`). `wave-run.ts` an arena's 3 waves, `room-run.ts` a level's rooms, `burst.ts` one locked room's fight (Combat and Élite get timed reinforcements scaled to floor area, then the room must be cleared), `heart.ts` the Cœur (champion, then the surge), `prison.ts` the captive companion, `elite.ts` the elite roll.
  - `enemies/<family>.ts`: each fossil family's monsters and bosses. `companions/<id>.ts`: the purified champions (`companion.ts` is their shared AI). Route their attacks through `companions/hit.ts` to cap damage and prevent simultaneous hits.
- `src/fx/`: rendering helpers. `render.ts` (`isWebGL`, `lit`, `addCameraFx`), `shaders.ts` (GLSL objects and the grade filter), `shadows.ts` (blob shadows).
- `src/autotile.ts`: 3/4-view wall tops and contact shadows, shared by the arena and the village.
- `src/sprites.ts`: loading, frame constants and animations. `src/input.ts`: movement keys. `src/ui.ts`: text styles.
- `src/room-music.ts`: a level room's music tier (`roomMusic`), apart from `sfx.ts` so it can be tested.
- `src/sfx.ts`: sound loading, `playSfx` (pitch variation, per-key throttle, voice cap), ambience loops, volume and mute (saved in the browser, M key and the HUD button). Territory code plays sounds with `f.sfx(key)`.
- `src/analytics/`: play tracking with Vercel Web Analytics, outside the scenes. `events.ts` lists every event (at most 2 flat properties each), `tracker.ts` turns game facts into events, `observer.ts` listens to the Game scene's bus, `sink.ts` is the only file that knows Vercel. Dev builds log events to the console instead of sending them; `?notrack` turns tracking off.
- The game opens in the village. The first rescue joins immediately; press C or tap the companion card in the Sanctuary to open the picker. Enter or tap selects a rescue; C returns without changing it. Companions attack automatically and guard the Graine-Lumière in the Cœur and during arena boss waves. All four Brèches lead to generated levels. Open the picker with `?scene=Map`, test any territory's room with `?territory=cendres&room=prison` (`elite|coeur|prison|tresor|combat`: Entrée, that room, then the Élite and Cœur; no palier saved), replay a map with `&seed=abc`, and add `&admin` for every companion choice, invincibility and N to skip a fight. `&wave=2` explicitly tests the old single-room arenas in Brumes, Cendres and Rouille.

## Good practice

The Sanctuary has five districts. The plaza starts open; first liberations restore the cottages, pond, mill and hen yard in that order. Each grows the Mother Tree and the first three reveal another replayable Brèche. Use `?admin` to walk all districts without changing the saved tree stage.

### Phaser 4

- **WebGL guard:** lighting, filters, shaders and PointLights are WebGL only, and `Phaser.AUTO` can fall back to Canvas.
  - Light objects with `lit(obj)` rather than calling `setLighting(true)`.
  - Add camera effects with `addCameraFx`.
  - Check `isWebGL(scene)` before `this.lights.addLight`, `this.add.pointlight` or `this.add.shader`.
  - Give a Canvas fallback when the object matters to gameplay, such as the tar pools.
- **Lights:**
  - Call `this.lights.enable().setAmbientColor(...)` in `create()`. Without it, lit objects render black.
  - Stay within `render.maxLights` (24, in `src/main.ts`). Prefer a raised ambient colour and cheap `pointlight` glows over many real lights.
- **Events:** use event constants (`Phaser.Input.Keyboard.Events.KEY_DOWN + "C"`, `Phaser.Scenes.Events.SHUTDOWN`), never raw strings.
- **Scene state and cleanup:**
  - Scenes restart (`scene.restart()`, switching scenes), so reset all state at the top of `create()`, not in field initialisers.
  - Remove listeners and stop launched scenes on `SHUTDOWN`.
  - Register shared render nodes once per game (`registerShaders` checks `hasNode`).
- **Shaders:**
  - `outTexCoord.y` is 0 at the bottom.
  - Output premultiplied alpha.
  - Use the shared `PRECISION` header (highp when the GPU has it). Phones run `mediump` as real 16-bit floats, so `sin(x) * 43758.5` hashes and growing time values overflow to NaN and draw black. Keep hash inputs small.
  - Set every uniform yourself, including time from `game.loop.getDuration()`.
- **Pooling:** pool frequent objects (seeds and oil shots in Arcade groups, flashes in a light pool) and reuse burst emitters with `explode()` instead of creating new ones.

### 3/4 view and depth

- **Depth order:** depth is the y of an object's feet: `setDepth(y + offset)`, updated each frame for moving actors. Floor tiles sit at 0, decals and shadows at 1–3. Overlays sit at 8000–9500: fog and sky at 8800, particles in the air, the HUD text at 10000.
- **Walls:** a wall block draws at the y of its bottom edge. Colliders on wall tops facing the floor are tucked 14 px, so actors can walk behind them.
- **Shadows:** actors get a blob shadow from `Shadows`, not one baked into their sprite. Large static scenery, such as the trees and the windmill, can keep a baked one.
- **Lighting stays consistent per scene:** the arena is lit by torches and the Graine-Lumière, the village by a sun that follows the camera. Shadows lean away from that light.

### Code

- TypeScript is strict (`noUncheckedIndexedAccess`, `noUnusedLocals`). Avoid `any`, and cast Phaser callback arguments to the precise type.
- Keep tuning data (enemy stats, layouts, colours) in typed constant tables at the top of a file, with a short comment for each.
- Comments explain why, or describe the game design, not what the next line does.
- Game text is in French, with the setting's names (Constantine, Graine-Lumière, Sève, ...). Code and comments are in English.
- Interface text goes through `tr(key, vars)` from `src/i18n.ts` (French and English tables; the choice is saved and shared with the landing page). The setting's names stay French in both. Story text (monster fiches, boss banners, territory intros) is French only for now.
- On the landing page, mark translatable elements with `data-i18n` (or `data-i18n-alt` / `data-i18n-content`) and add the English to `src/landing-i18n.ts`, keyed by the French text. Dev builds warn in the console about a missing translation.
- Use seeded randomness (`Phaser.Math.RandomDataGenerator` with a fixed seed) for level dressing, so layouts stay stable between runs.
- Don't leave dead code, unused exports or unused assets behind. When removing a sheet or frame, update the generator and `src/sprites.ts` together.
- Scenes never call tracking code. A new gameplay fact goes on `FAILLE_EVENTS`; to track it, add it to `src/analytics/events.ts` and map it in `tracker.ts` and `observer.ts`. Removing a feature means deleting its entry there too.
- Run `pnpm check` before calling a change done. For visual changes, also look at the running game.

## Sprites

All art is drawn in code: `scripts/sprites/<type>.mjs` (characters, enemies, combat, tiles, props, scenery, fx) draws it, and `scripts/generate-sprites.mjs` lists every sheet. Each territory draws its own sheets in `scripts/sprites/<territory>.mjs` (its room, monsters and companion), merged into the table; `recolor` in `core.mjs` reskins a shared sheet.

- `pnpm sprites` writes `public/assets/sprites/<type>/<key>.png` (plus `<key>_n.png` normal maps), `src/sheets.gen.ts` (the table the game loads) and `resources/sprites-preview.png`. Never edit these outputs by hand.
- Frame indexes (`TILE`, `WALL`, `DECOR`, ...) live in `src/sprites.ts` and must follow the frame order in the generator.

## Sound

All sound is synthesised in code too: `scripts/sfx/<group>.mjs` (player, game, companions, territories, music) renders each sound on the small synth in `scripts/sfx/core.mjs`, and `scripts/generate-sfx.mjs` lists them, with a loudness target per sound.

- `pnpm sfx` writes `public/assets/sfx/<key>.wav` (22050 Hz mono, `<key>-<n>.wav` for variants) and `src/sfx.gen.ts` (the key table, and the `SfxKey` type). Never edit these outputs by hand. It prints each file's length, peak and loudness, and checks the ambience loop seams.
- Keep randomness seeded (the `r` passed to each sound) so the files stay the same between runs. Tune how often and how loud a key plays in the `TUNING` table of `src/sfx.ts`.
- Frequent sounds (shots, steps, hits) stay quiet and throttled; purification sounds joyful, never like a death.
- Music (`scripts/sfx/music.mjs`): the village tune and, per territory, one loop per intensity tier (`music-<territory>-<n>`). A territory's tiers share tempo, bars and chords, render past the loop and `fold` the tail onto the start; the game crossfades them at the same playback position (`bindMusic` in the Game scene). Arenas follow waves (`TERRITORY_MUSIC` in `src/sfx.ts`). Levels follow active fights (`roomMusic`): medium for Combat and Prison (800 ms), high for Élite and Cœur (500 ms), back to calm on clear (2500 ms). Balance layers with each tune's `*_MIX` table and tier loudness with `TIER_LEVELS`; playback volume and default fades are the `CHANNELS` table of `src/sfx.ts`.
- Territory music is not loaded at Boot: `loadTerritoryMusic` fetches a territory's tiers on entering it, and the music starts once they are in the cache.

## Commands

- `pnpm dev`: dev server on http://localhost:8080
- `pnpm check`: typecheck + lint + format check + tests (also run by the pre-commit hook)
- `pnpm test`: the unit tests (Vitest), next to the code as `*.test.ts`
- `pnpm build`: production build into `dist/`
- `pnpm sfx`: regenerate the sound effects
