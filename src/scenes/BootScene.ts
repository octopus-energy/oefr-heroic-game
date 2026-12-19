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
    // the touch overlay outlives every scene switch, scenes bind to it
    this.scene.launch("Touch");
    if (urlFlags().territory) this.scene.start("Game");
    else
      this.scene.start("Sanctuary", {
        showCompanions: new URLSearchParams(window.location.search).get("scene") === "Map",
      });
  }
}
