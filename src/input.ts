import Phaser from "phaser";

export type Dir = "down" | "up" | "side";

/** Facing from a direction vector: "side" sprites face right, flip for left. */
export function facing(x: number, y: number): { dir: Dir; flip: boolean } {
  if (Math.abs(x) > Math.abs(y)) return { dir: "side", flip: x < 0 };
  return { dir: y < 0 ? "up" : "down", flip: false };
}

export type MoveKeys = Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key[]>;

/** WASD, ZQSD (AZERTY) and the arrow keys. */
export function createMoveKeys(scene: Phaser.Scene): MoveKeys {
  const kb = scene.input.keyboard!;
  const K = Phaser.Input.Keyboard.KeyCodes;
  return {
    up: [kb.addKey(K.W), kb.addKey(K.Z), kb.addKey(K.UP)],
    down: [kb.addKey(K.S), kb.addKey(K.DOWN)],
    left: [kb.addKey(K.A), kb.addKey(K.Q), kb.addKey(K.LEFT)],
    right: [kb.addKey(K.D), kb.addKey(K.RIGHT)],
  };
}

const anyDown = (keys: Phaser.Input.Keyboard.Key[]) => keys.some((k) => k.isDown);

/** Normalised movement vector from the held keys (zero when idle). */
export function readMove(keys: MoveKeys): Phaser.Math.Vector2 {
  const v = new Phaser.Math.Vector2(
    (anyDown(keys.right) ? 1 : 0) - (anyDown(keys.left) ? 1 : 0),
    (anyDown(keys.down) ? 1 : 0) - (anyDown(keys.up) ? 1 : 0),
  );
  return v.lengthSq() > 0 ? v.normalize() : v;
}
