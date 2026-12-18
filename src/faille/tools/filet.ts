import Phaser from "phaser";
import { lit } from "../../fx/render";
import type { Enemy } from "../enemy";
import { RFX } from "../enemies/huile";
import type { Faille, ToolDef } from "../types";

// Filet des Marées (arm 6): a net of water and seaweed, thrown in an arc to the
// cursor. Where it lands it wraps every enemy within reach and holds them
// (bosses only a moment), then dissolves into droplets.

const NET = {
  /** Catch radius on the ground (concepts: 34 + 4 per level). */
  radius: 38,
  hold: 2500,
  bossHold: 1000,
  /** Furthest throw from Constantine. */
  reach: 210,
  flight: 420,
  arc: 46,
};

interface Wrap {
  e: Enemy;
  img: Phaser.GameObjects.Sprite;
}
let wraps: Wrap[] = [];
let splash: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

function land(f: Faille, x: number, y: number, net: Phaser.GameObjects.Image): void {
  const scene = f.scene;
  net.setPosition(x, y).setRotation(0).setFrame(1).setDepth(2.6);
  lit(net);
  scene.time.delayedCall(70, () => net.active && net.setFrame(2));
  splash?.explode(14, x, y);
  f.flash(x, y, 0x3de0c8, 90, 1.4, 350);
  const now = f.time.now;
  let caught = 0;
  for (const e of f.enemies()) {
    const dx = (e.x - x) / NET.radius;
    const dy = (e.y + e.displayHeight * 0.3 - y) / (NET.radius * 0.75);
    if (dx * dx + dy * dy > 1) continue;
    caught++;
    e.frozenUntil = Math.max(e.frozenUntil, now + (e.def.rank ? NET.bossHold : NET.hold));
    e.setVelocity(0, 0);
    if (wraps.some((w) => w.e === e)) continue;
    const img = scene.add.sprite(e.x, e.y, "rouille-wrap").play("rouille-wrap");
    img.setScale(Math.max(1, e.displayWidth / 28), Math.max(1, e.displayHeight / 30));
    wraps.push({ e, img });
  }
  if (caught >= 3) f.banner(`Filet : ${caught} prisonniers !`, 900);
  scene.tweens.add({
    targets: net,
    alpha: 0,
    delay: NET.hold - 500,
    duration: 500,
    onStart: () => net.setFrame(3),
    onComplete: () => net.destroy(),
  });
}

export const FILET: ToolDef = {
  id: "filet",
  name: "Filet des Marées",
  cooldown: 12_000,
  start(f) {
    wraps = [];
    splash = f.scene.add
      .particles(0, 0, "rouille-fx", {
        frame: [RFX.waterDrop, RFX.foam, RFX.weed],
        emitting: false,
        lifespan: { min: 300, max: 600 },
        speed: { min: 40, max: 110 },
        angle: { min: 200, max: 340 },
        gravityY: 260,
        scale: { start: 1, end: 0.4 },
      })
      .setDepth(9_300);
  },
  use(f, point) {
    const p = f.player;
    const scene = f.scene;
    const to = new Phaser.Math.Vector2(point.x - p.x, point.y - p.y);
    if (to.length() > NET.reach) to.setLength(NET.reach);
    const x = p.x + to.x;
    const y = p.y + to.y;
    const net = scene.add.image(p.x, p.y - 6, "rouille-net", 0).setDepth(9_400);
    const shadow = scene.add
      .image(p.x, p.y + 10, "blob-shadow")
      .setScale(0.4, 0.3)
      .setDepth(3);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: NET.flight,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        const gx = Phaser.Math.Linear(p.x, x, t);
        const gy = Phaser.Math.Linear(p.y + 10, y, t);
        // it opens in flight
        if (t > 0.6) net.setFrame(1);
        net.setPosition(gx, gy - 16 * (1 - t) - Math.sin(Math.PI * t) * NET.arc).setRotation(t * 6);
        shadow.setPosition(gx, gy).setScale(0.4 + t * 0.8, 0.3 + t * 0.4);
      },
      onComplete: () => {
        shadow.destroy();
        land(f, x, y, net);
      },
    });
    return true;
  },
  update(f, time) {
    wraps = wraps.filter((w) => {
      if (w.e.active && time < w.e.frozenUntil) {
        w.img.setPosition(w.e.x, w.e.y + 2).setDepth(w.e.depth + 1);
        return true;
      }
      // the net dissolves into droplets
      splash?.explode(6, w.img.x, w.img.y);
      f.scene.tweens.add({
        targets: w.img,
        alpha: 0,
        scaleY: w.img.scaleY * 0.3,
        duration: 250,
        onComplete: () => w.img.destroy(),
      });
      return false;
    });
  },
};
