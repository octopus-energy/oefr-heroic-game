import Phaser from "phaser";
import { FX } from "../../sprites";
import { addLabel } from "../../ui";
import { MARSH_FX } from "../arenas/goudron";
import type { Faille, ToolDef } from "../types";

// Arrosoir de Pluie (arm 1): Mère Nature's little cloud gathers over
// Constantine and pours for a moment, healing him, the companions nearby and
// the Graine-Lumière if she is close; a small rainbow follows. The Mines de
// Cendres listen for it (FAILLE_EVENTS.TOOL) to put their chimneys out.

/** Reach of the shower around Constantine. */
export const RAIN_RADIUS = 70;
const HEAL = { player: 2, companion: 2, seed: 3 };
/** How long the cloud pours, following Constantine. */
const POUR_MS = 1300;
const RAINBOW = [0xff3e68, 0xff9a3c, 0xffd23f, 0x4fd16b, 0x3e8fd8, 0x8f80ff];

let rain: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
let splash: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
let sparkle: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

/** Green "+n" rising from what the rain healed. */
function healText(f: Faille, x: number, y: number, n: number): void {
  const t = addLabel(f.scene, x, y, `+${n}`, { color: 0xa6f57e }).setOrigin(0.5).setDepth(10_000);
  f.scene.tweens.add({
    targets: t,
    y: y - 16,
    alpha: 0,
    duration: 900,
    onComplete: () => t.destroy(),
  });
  sparkle?.explode(6, x, y + 8);
}

export const ARROSOIR: ToolDef = {
  id: "arrosoir",
  name: "Arrosoir de Pluie",
  cooldown: 12_000,
  start(f) {
    rain = f.scene.add
      .particles(0, 0, "goudron-fx", {
        frame: MARSH_FX.rain,
        emitting: false,
        lifespan: 300,
        speedY: { min: 240, max: 300 },
        speedX: { min: -14, max: -6 },
        alpha: { start: 1, end: 0.5 },
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Rectangle(-22, -4, 44, 6),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      })
      .setDepth(9_300);
    splash = f.scene.add
      .particles(0, 0, "fx", {
        frame: FX.ripple,
        emitting: false,
        lifespan: 420,
        scaleX: { start: 0.3, end: 1.1 },
        scaleY: { start: 0.15, end: 0.5 },
        alpha: { start: 0.8, end: 0 },
        tint: 0x8fd0ff,
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Ellipse(0, 0, RAIN_RADIUS * 1.2, RAIN_RADIUS * 0.5),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      })
      .setDepth(2.4);
    sparkle = f.scene.add
      .particles(0, 0, "fx", {
        frame: [FX.twinkle, FX.dot],
        emitting: false,
        lifespan: { min: 500, max: 900 },
        speedY: { min: -40, max: -15 },
        speedX: { min: -16, max: 16 },
        scale: { start: 0.5, end: 0 },
        color: [0xf0ffff, 0x8fd0ff, 0xa6f57e],
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(9_400);
  },
  use(f: Faille) {
    const p = f.player;
    const scene = f.scene;
    // the cloud gathers over his head, then pours, following him
    const cloud = scene.add
      .sprite(p.x, p.y - 44, "rain-cloud", 0)
      .setScale(0.2)
      .setAlpha(0)
      .setDepth(9_200);
    scene.tweens.add({
      targets: cloud,
      scale: 1,
      alpha: 0.95,
      duration: 220,
      ease: "Back.easeOut",
    });
    scene.time.delayedCall(200, () => cloud.play("rain-cloud"));
    scene.tweens.add({
      targets: cloud,
      alpha: 0,
      scale: 1.3,
      delay: POUR_MS,
      duration: 350,
      onComplete: () => cloud.destroy(),
    });
    let pours = 0;
    scene.time.addEvent({
      delay: 60,
      repeat: Math.floor(POUR_MS / 60) - 1,
      callback: () => {
        cloud.setPosition(p.x, p.y - 44 + Math.sin(pours * 0.6));
        rain?.explode(4, p.x, p.y - 34);
        if (pours++ % 2) splash?.explode(2, p.x, p.y + 10);
      },
    });
    // the wet ground darkens in a ring around him
    const ring = scene.add
      .graphics({ x: p.x, y: p.y + 10 })
      .setDepth(2.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 700,
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        ring.clear();
        ring
          .lineStyle(1, 0x8fd0ff, (1 - k) * 0.9)
          .strokeEllipse(0, 0, RAIN_RADIUS * 2 * k, RAIN_RADIUS * 1.1 * k);
        ring
          .fillStyle(0x3e8fd8, (1 - k) * 0.15)
          .fillEllipse(0, 0, RAIN_RADIUS * 2 * k, RAIN_RADIUS * 1.1 * k);
      },
      onComplete: () => ring.destroy(),
    });
    f.flash(p.x, p.y, 0x8fd0ff, 140, 1.4, 900);

    f.healPlayer(HEAL.player);
    healText(f, p.x, p.y - 18, HEAL.player);
    for (const c of f.companions())
      if (Phaser.Math.Distance.BetweenPoints(c, p) < RAIN_RADIUS * 1.5) {
        c.heal(HEAL.companion);
        healText(f, c.x, c.y - 14, HEAL.companion);
      }
    const seed = f.lightSeed;
    if (
      seed &&
      f.graine === "open" &&
      Phaser.Math.Distance.BetweenPoints(seed, p) < RAIN_RADIUS * 1.8
    ) {
      f.healSeed(HEAL.seed);
      healText(f, seed.x, seed.y - 26, HEAL.seed);
    }
    f.fx.leaves.explode(8, p.x, p.y);

    // after the shower, a little rainbow
    const bow = scene.add
      .graphics({ x: p.x, y: p.y + 4 })
      .setDepth(8_950)
      .setBlendMode(Phaser.BlendModes.ADD);
    RAINBOW.forEach((c, i) => {
      bow.lineStyle(2, c, 0.55).beginPath();
      bow.arc(0, 0, 40 - i * 2, Math.PI, 0, false).strokePath();
    });
    bow.setAlpha(0);
    scene.tweens.chain({
      targets: bow,
      tweens: [
        { alpha: 1, delay: POUR_MS - 200, duration: 300 },
        { alpha: 0, delay: 700, duration: 600 },
      ],
      onComplete: () => bow.destroy(),
    });
    return true;
  },
};
