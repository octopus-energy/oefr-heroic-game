import Phaser from "phaser";
import { startAnalytics } from "./analytics/observer";
import { PLAY_MESSAGE } from "./play-layer";
import { BootScene } from "./scenes/BootScene";
import { GameScene } from "./scenes/GameScene";
import { HudScene } from "./scenes/HudScene";
import { MapScene } from "./scenes/MapScene";
import { SanctuaryScene } from "./scenes/SanctuaryScene";
import { TouchScene } from "./scenes/TouchScene";

// Low-res pixel-art canvas, 360px tall and as wide as the window allows (at least 640):
// EXPAND grows the game size to the window's shape, so a phone shows no black bars.
// The camera scrolls over bigger rooms, and scenes lay their interface out from
// scale.width / scale.height (see src/layout.ts).
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  width: 640,
  height: 360,
  pixelArt: true,
  // torches, the Graine-Lumière, enemies and pooled flashes share these
  render: { maxLights: 24 },
  backgroundColor: "#100030",
  physics: {
    default: "arcade",
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scale: {
    mode: Phaser.Scale.EXPAND,
    // #game centres the canvas itself: Phaser's centring measures the canvas on screen,
    // which is turned sideways on a phone held upright (see game.html)
    autoCenter: Phaser.Scale.NO_CENTER,
    fullscreenTarget: "game",
  },
  // two thumbs on the twin sticks, plus a spare for the swap button
  input: { activePointers: 3 },
  scene: [BootScene, MapScene, GameScene, SanctuaryScene, HudScene, TouchScene],
};

// On a phone held upright, game.html turns #game a quarter turn. Phaser sizes the game
// from the parent's on-screen box, which the turn swaps to portrait, so measure its
// layout size instead (offsetWidth/Height ignore CSS transforms). This is patched before
// the game exists, since the Scale Manager first measures in its constructor. Touches are
// mapped through the turn by Phaser itself.
const ScaleManager = Phaser.Scale.ScaleManager as unknown as {
  prototype: Phaser.Scale.ScaleManager & { getParentBounds(): boolean };
};
ScaleManager.prototype.getParentBounds = function (): boolean {
  const parent = this.parent as HTMLElement | null;
  if (!parent) return false;
  const width = parent.offsetWidth;
  const height = parent.offsetHeight;
  if (this.parentSize.width === width && this.parentSize.height === height) return false;
  this.parentSize.setSize(width, height);
  return true;
};

const game = new Phaser.Game(config);
startAnalytics(game);

// The landing page pauses the game while its play layer is out of fullscreen. Pausing the
// scenes, not the game, keeps them drawn: leaving fullscreen resizes the canvas, which
// clears it, and a paused game would never redraw it.
let pausedByLayer: Phaser.Scene[] = [];
const resumeGame = () => {
  for (const scene of pausedByLayer) scene.scene.resume();
  pausedByLayer = [];
  game.sound.resumeAll();
};
window.addEventListener("message", (event: MessageEvent<unknown>) => {
  if (event.origin !== window.location.origin) return;
  if (event.data === PLAY_MESSAGE.pause && pausedByLayer.length === 0) {
    pausedByLayer = game.scene.getScenes(true);
    for (const scene of pausedByLayer) scene.scene.pause();
    game.sound.pauseAll();
    // the pause panel offers to leave the arena only when there is one to leave
    if (game.scene.isActive("Game"))
      window.parent.postMessage(PLAY_MESSAGE.inArena, window.location.origin);
  } else if (event.data === PLAY_MESSAGE.resume) {
    resumeGame();
  } else if (event.data === PLAY_MESSAGE.leaveArena) {
    resumeGame();
    (game.scene.getScene("Game") as GameScene).leave();
  }
});
// dev only: lets browser tests reach the game (sounds playing, scenes)
if (import.meta.env.DEV) (window as Window & { __game?: Phaser.Game }).__game = game;

export default game;
