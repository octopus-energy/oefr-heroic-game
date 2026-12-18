import Phaser from "phaser";
import { TERRITORY_ANIMS } from "../faille/arenas";
import { urlFlags } from "../progress";
import { initSound, loadSfx } from "../sfx";
import { createAnimations, loadSprites } from "../sprites";
import { registerFonts } from "../ui";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload(): void {
    loadSprites(this);
    loadSfx(this);
  }

  create(): void {
    createAnimations(this.anims, TERRITORY_ANIMS);
    registerFonts(this);
    initSound(this.game);
    // the village is the hub: its Brèches lead into the territories.
    // ?territory=<id> jumps straight into one, ?scene=Map opens the map
    const q = new URLSearchParams(window.location.search);
    const start = urlFlags().territory ? "Game" : q.get("scene") === "Map" ? "Map" : "Sanctuary";
    // the touch overlay outlives every scene switch, scenes bind to it
    this.scene.launch("Touch");
    this.scene.start(start);
  }
}
