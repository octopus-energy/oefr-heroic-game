import Phaser from "phaser";
import { tr } from "./i18n";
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
    autoCenter: Phaser.Scale.CENTER_BOTH,
    // fullscreen the page's #game, so the rotate prompt inside it stays visible
    fullscreenTarget: "game",
  },
  // two thumbs on the twin sticks, plus a spare for the swap button
  input: { activePointers: 3 },
  scene: [BootScene, MapScene, GameScene, SanctuaryScene, HudScene, TouchScene],
};

// the page itself is French; the language switch only reaches it through code
const rotate = document.getElementById("rotate");
if (rotate) rotate.textContent = tr("rotate");

const game = new Phaser.Game(config);
// dev only: lets browser tests reach the game (sounds playing, scenes)
if (import.meta.env.DEV) (window as Window & { __game?: Phaser.Game }).__game = game;

export default game;
