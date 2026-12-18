import Phaser from "phaser";
import { FAILLE_EVENTS, type DefeatCause } from "../faille/types";
import { PLAY_MESSAGE } from "../play-layer";
import { loadSave } from "../progress";
import type { GameScene } from "../scenes/GameScene";
import { TERRITORY_ORDER, type TerritoryId } from "../territories";
import { Attempts, PlayClock, type KeyValueStore } from "./session";
import { analyticsMode, createSink, startPageViews } from "./sink";
import { RunTracker } from "./tracker";

// Listens to the game from outside: scenes never call tracking code. A run is followed
// through the Game scene's bus, which each restart recreates and clears on SHUTDOWN.

export function startAnalytics(game: Phaser.Game): void {
  const mode = analyticsMode();
  if (mode === "off") return;
  startPageViews();
  const clock = new PlayClock();
  const tracker = new RunTracker(createSink(mode), new Attempts(browserStore()), clock);
  const end = () => tracker.sessionEnd(furthestFreed());

  game.events.once(Phaser.Core.Events.READY, () => {
    const scene = game.scene.getScene("Game") as GameScene;
    // the Scene object outlives its restarts, so this listener is added once
    scene.events.on(Phaser.Scenes.Events.CREATE, () => {
      const f = scene.faille;
      const t = f.territory.id;
      tracker.enter(t, f.wave + 1);
      f.bus.on(FAILLE_EVENTS.WAVE, (wave: number) => tracker.waveStart(t, wave));
      f.bus.on(FAILLE_EVENTS.CLEARED, (wave: number) => tracker.waveCleared(t, wave));
      f.bus.on(FAILLE_EVENTS.DEFEAT, (cause: DefeatCause) => tracker.defeat(t, f.wave, cause));
      f.bus.on(FAILLE_EVENTS.LEFT, (safe: boolean) => tracker.left(t, f.wave, safe));
      f.bus.on(FAILLE_EVENTS.LIBERATED, () => tracker.liberated(t));
    });
  });

  game.events.on(Phaser.Core.Events.HIDDEN, () => clock.pause());
  game.events.on(Phaser.Core.Events.VISIBLE, () => clock.resume());
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.origin !== window.location.origin) return;
    if (event.data === PLAY_MESSAGE.pause) clock.pause();
    else if (event.data === PLAY_MESSAGE.resume) clock.resume();
    else if (event.data === PLAY_MESSAGE.end) end();
  });

  // Sent when the page goes away, not when it is hidden: a player who switches tab and
  // comes back is still in the same visit. In the landing's play layer, the layer says when.
  window.addEventListener("pagehide", end);
}

function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function furthestFreed(): TerritoryId | "none" {
  const freed = loadSave().liberated;
  return [...TERRITORY_ORDER].reverse().find((t) => freed.includes(t)) ?? "none";
}
