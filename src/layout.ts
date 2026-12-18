import Phaser from "phaser";

/**
 * Runs `place` now and again whenever the game is resized (rotating a phone, Safari's
 * toolbars showing or hiding), so interface pinned to a screen edge follows it.
 */
export function onResize(scene: Phaser.Scene, place: () => void): void {
  place();
  scene.scale.on(Phaser.Scale.Events.RESIZE, place);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    scene.scale.off(Phaser.Scale.Events.RESIZE, place),
  );
}
