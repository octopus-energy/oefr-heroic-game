import Phaser from "phaser";
import { FX } from "../../sprites";
import { clearSoot } from "../enemies/charbon";
import type { Faille, ToolDef } from "../types";

// Souffle-Vent (arm 5): a gust all around Constantine. It stings the monsters
// near him and blows them away (not the bosses), sweeps away the enemy shots,
// the soot of the Golems and the small fires. The Plaines Brumeuses listen for
// it to blow their gas clouds away in the same radius.

/** Reach of the gust: the Plaines trap uses the same radius for its gas clouds. */
export const SOUFFLE_RADIUS = 90;
const GUST = {
  damage: 1,
  /** Speed and time of the push on the monsters. */
  push: 340,
  pushMs: 300,
} as const;

let streaks: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

export const SOUFFLE: ToolDef = {
  id: "souffle",
  name: "Souffle-Vent",
  cooldown: 8_000,
  start(f) {
    streaks = f.scene.add
      .particles(0, 0, "fx", {
        frame: [FX.dust, FX.leaf, FX.smoke],
        emitting: false,
        lifespan: { min: 350, max: 600 },
        speed: { min: 160, max: 260 },
        scaleX: { start: 1.6, end: 0.4 },
        scaleY: { start: 0.5, end: 0.2 },
        alpha: { start: 0.8, end: 0 },
        tint: [0x9ff2e4, 0xf0ffff, 0xa6f57e],
      })
      .setDepth(9_300);
  },
  use(f: Faille) {
    const p = f.player;
    const scene = f.scene;
    const now = f.time.now;
    const x = p.x;
    const y = p.y + 4;
    for (const e of f.enemies()) {
      const d = Phaser.Math.Distance.Between(e.x, e.y, x, y);
      if (d > SOUFFLE_RADIUS) continue;
      const dir = new Phaser.Math.Vector2(e.x - x, e.y - y);
      if (dir.lengthSq() < 1) dir.set(0, 1);
      dir.normalize();
      f.hitEnemy(e, GUST.damage);
      if (!e.active || e.def.rank) continue;
      e.knock.copy(dir).scale(GUST.push * (1.2 - d / SOUFFLE_RADIUS / 2));
      e.knockUntil = now + GUST.pushMs;
    }
    f.clearShots(x, y, SOUFFLE_RADIUS);
    clearSoot(f, x, y, SOUFFLE_RADIUS);
    for (const z of f.zones.slice())
      if (
        z.kind === "fire" &&
        z.until !== undefined &&
        Phaser.Math.Distance.Between(z.x, z.y, x, y) < SOUFFLE_RADIUS
      ) {
        f.fx.puffs.explode(2, z.x, z.y);
        f.removeZone(z);
      }

    // wind streaks flying out, curling rings, leaves and dust
    if (streaks)
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        streaks.emitParticleAt(x + Math.cos(a) * 12, y + Math.sin(a) * 9, 2);
      }
    f.fx.leaves.explode(12, x, y);
    f.fx.dust.explode(10, x, y + 6);
    const rings = scene.add.graphics().setDepth(9_250).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 420,
      ease: "Quad.easeOut",
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        rings.clear();
        for (let k = 0; k < 3; k++) {
          const r = SOUFFLE_RADIUS * Math.max(0, t - k * 0.12) * 1.1;
          if (r <= 0) continue;
          rings.lineStyle(3 - k, 0xc8fff4, (1 - t) * 0.95);
          for (let s = 0; s < 6; s++) {
            const a0 = (s / 6) * Math.PI * 2 + t * 2 + k;
            rings.beginPath();
            rings.arc(x, y, r, a0, a0 + 0.6);
            rings.strokePath();
          }
        }
      },
      onComplete: () => rings.destroy(),
    });
    f.flash(x, y, 0x9ff2e4, SOUFFLE_RADIUS * 1.6, 1.2, 350);
    f.shake(120, 0.003);
    return true;
  },
};
