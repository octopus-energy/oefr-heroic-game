import Phaser from "phaser";
import { nextLang, setLang, tr } from "./i18n";
import { playSfx } from "./sfx";

export const UI_FONT: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: "monospace",
  fontSize: "10px",
  color: "#F0FFFF",
  stroke: "#100030",
  strokeThickness: 3,
};

/** Small grey key hints in the bottom-right corner of the screen. */
export const HINT_FONT: Phaser.Types.GameObjects.Text.TextStyle = {
  ...UI_FONT,
  fontSize: "8px",
  color: "#A49FC8",
};

/**
 * The language switch of the menu scenes (village and map): a tap on the label or the L
 * key. The scene restarts, so every label it built is drawn again in the new language.
 */
export function addLangToggle(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Text {
  const toggle = () => {
    setLang(nextLang());
    playSfx(scene, "ui-click");
    scene.scene.restart({});
  };
  scene.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + "L", toggle);
  const label = scene.add
    .text(x, y, tr("langToggle"), { ...HINT_FONT, color: "#F0FFFF" })
    .setScrollFactor(0)
    .setDepth(10_000)
    .setInteractive({ useHandCursor: true });
  label.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, toggle);
  label.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => label.setColor("#FFD23F"));
  label.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => label.setColor("#F0FFFF"));
  return label;
}
