import Phaser from "phaser";
import type { AnimDef, ToolDef } from "../types";

// Bouclier-Feuille (arm 3): a ring of leaves turns around Constantine and
// blocks every hit for a few seconds. Shots that reach the ring are stopped
// there, and the leaves flare each time they block something.

export const BOUCLIER_ANIMS: AnimDef[] = [
  ["bouclier-spin", "bouclier-leaves", [0, 1, 2, 3], 12, -1],
];

/** Shield time, radius of the ring that stops shots, contact distance that makes it flare. */
const SHIELD = { ms: 3000, radius: 24, contact: 20 };

let ring: Phaser.GameObjects.Sprite | null = null;
let until = 0;
let nextFlare = 0;

export const BOUCLIER: ToolDef = {
  id: "bouclier",
  name: "Bouclier-Feuille",
  cooldown: 12_000,
  start() {
    ring = null;
    until = nextFlare = 0;
  },
  use(f) {
    const p = f.player;
    f.shieldPlayer(SHIELD.ms);
    until = f.time.now + SHIELD.ms;
    ring?.destroy();
    ring = f.scene.add
      .sprite(p.x, p.y, "bouclier-leaves")
      .play("bouclier-spin")
      .setScale(0.3)
      .setDepth(p.depth + 1);
    f.scene.tweens.add({ targets: ring, scale: 1, duration: 220, ease: "Back.easeOut" });
    f.fx.leaves.explode(10, p.x, p.y);
    f.flash(p.x, p.y, 0x4fd16b, 110, 1.6, 400);
    return true;
  },
  update(f, time) {
    if (!ring) return;
    const p = f.player;
    ring.setPosition(p.x, p.y + 3).setDepth(p.depth + 1);
    const blocked = f.clearShots(p.x, p.y, SHIELD.radius);
    const bumped = f
      .enemies()
      .some((e) => Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < SHIELD.contact);
    if ((blocked || bumped) && time > nextFlare) {
      // the leaves flare where they take the hit
      nextFlare = time + 120;
      ring.setScale(1.18).setTint(0xf0ffff);
      f.scene.tweens.add({ targets: ring, scale: 1, duration: 180 });
      f.time.delayedCall(80, () => ring?.clearTint());
      f.fx.leaves.explode(3, p.x, p.y);
      f.flash(p.x, p.y, 0xa6f57e, 70, 1.2, 200);
    }
    const left = until - time;
    if (left < 600) ring.setAlpha(Math.floor(time / 70) % 2 ? 0.35 : 1);
    if (left <= 0) {
      f.fx.leaves.explode(14, p.x, p.y);
      ring.destroy();
      ring = null;
    }
  },
};
