import Phaser from "phaser";
import type { Companion, CompanionDef } from "../companion";
import type { Enemy } from "../enemy";
import { inHarbourWater } from "../arenas/rouille";
import { RFX } from "../enemies/huile";

// Ondine, la Loutre des Marées: the purified Chaudière Folle. A turquoise otter
// with foam whiskers, drops and glints of water circling her; she collects
// shiny pebbles. Role: Dégagement. Her water jet pushes the enemies back (the
// Rouilleux far from the defences), she belly-slides over the water and
// bowls enemies over, and her Raz-de-marée sweeps the whole zone clear.
// She also wipes the oil stains off the screen (enemies/huile.ts).

// Water jet: reach, half-width of the stream, knockback (Rouilleux get more)
const JET = { reach: 72, width: 10, knock: 210, knockRouilleux: 340, knockMs: 220 };
// Raz-de-marée: how far and how fast the wave runs, its push, damage
const WAVE = { radius: 460, ms: 1400, push: 380, pushMs: 420, dmg: 1, bossDmg: 2 };
// Belly slide: speed above which she slides, contact range, how long a bowled enemy stays down
const SLIDE = { speed: 140, reach: 15, topple: 650, every: 700 };
/** Drops circling her. */
const ORBIT = { n: 3, rx: 12, ry: 5 };

interface OtterKit {
  jet: Phaser.GameObjects.Particles.ParticleEmitter;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
  drops: Phaser.GameObjects.Image[];
  /** Enemies already bowled over by this slide (time they can be hit again). */
  bowled: Map<Enemy, number>;
}
const kits = new Map<Companion, OtterKit>();
// read by the jet particles as they are emitted
let jetAngle = 0;

const mouth = (c: Companion) => new Phaser.Math.Vector2(c.x + (c.flipX ? -9 : 9), c.y - 5);

export const ONDINE: CompanionDef = {
  id: "ondine",
  name: "Ondine, la Loutre des Marées",
  texture: "ondine",
  idle: "ondine-idle",
  run: "ondine-run",
  body: [14, 8, 9, 22],
  shadow: [18, 12],
  light: [0x3de0c8, 64, 0.6],
  hp: 5,
  speed: 118,
  range: 58,
  every: 950,
  cooldown: 20_000,

  setup(c, f) {
    const scene = f.scene;
    const jet = scene.add
      .particles(0, 0, "rouille-fx", {
        frame: [RFX.waterDrop, RFX.foam],
        emitting: false,
        lifespan: 260,
        speed: { min: 230, max: 280 },
        angle: { onEmit: () => jetAngle + Phaser.Math.FloatBetween(-5, 5) },
        scale: { start: 0.9, end: 0.4 },
        alpha: { start: 1, end: 0.3 },
      })
      .setDepth(9_300);
    const trail = scene.add
      .particles(0, 0, "fx", {
        frame: 5,
        emitting: false,
        lifespan: 500,
        scaleX: { start: 0.4, end: 1.3 },
        scaleY: { start: 0.2, end: 0.6 },
        alpha: { start: 0.7, end: 0 },
        tint: 0x9ff2e4,
      })
      .setDepth(2);
    const drops = Array.from({ length: ORBIT.n }, (_, i) =>
      scene.add
        .image(c.x, c.y, "rouille-fx", i === 0 ? RFX.glint : RFX.waterDrop)
        .setScale(0.7)
        .setBlendMode(Phaser.BlendModes.ADD),
    );
    kits.set(c, { jet, trail, drops, bowled: new Map() });
    c.vars.nextPebble = f.time.now + 5000;
    c.once(Phaser.GameObjects.Events.DESTROY, () => {
      jet.destroy();
      trail.destroy();
      for (const d of drops) d.destroy();
      kits.delete(c);
    });
  },

  // Jet d'eau: a short stream that pushes back everything along it
  attack(c, f, target) {
    const kit = kits.get(c);
    const from = mouth(c);
    const dir = new Phaser.Math.Vector2(target.x - from.x, target.y - from.y).normalize();
    c.setFlipX(dir.x < 0);
    c.vars.sprayUntil = f.time.now + 420;
    c.play("ondine-spray");
    jetAngle = Phaser.Math.RadToDeg(dir.angle());
    kit?.jet.explode(16, from.x, from.y);
    const end = from.clone().add(dir.clone().scale(JET.reach));
    f.clearShots((from.x + end.x) / 2, (from.y + end.y) / 2, 18);
    const now = f.time.now;
    for (const e of f.enemies()) {
      const ab = end.clone().subtract(from);
      const t = Phaser.Math.Clamp(
        ((e.x - from.x) * ab.x + (e.y - from.y) * ab.y) / ab.lengthSq(),
        0,
        1,
      );
      const d = Phaser.Math.Distance.Between(e.x, e.y, from.x + ab.x * t, from.y + ab.y * t);
      if (d > JET.width + e.displayWidth * 0.25) continue;
      const rouilleux = e.kind === "rouilleux";
      f.hitEnemy(e, rouilleux ? 2 : 1, dir);
      if (!e.def.rank && e.active) {
        // much further than a seed: she sweeps them off the defences
        e.knock.copy(dir).scale(rouilleux ? JET.knockRouilleux : JET.knock);
        e.knockUntil = now + JET.knockMs;
      }
      f.fx.drops.explode(2, e.x, e.y);
    }
  },

  // Raz-de-marée: a wave runs out from the Graine-Lumière and throws every enemy outwards
  special(c, f) {
    const scene = f.scene;
    const o = f.objective().add({ x: 0, y: -2 }); // the dais centre
    f.banner("Raz-de-marée !", 900);
    f.screenFlash([0.6, 1, 0.95], 0.25, 500);
    f.shake(500, 0.005);
    c.play("ondine-spray");
    c.vars.sprayUntil = f.time.now + 600;
    const crests = Array.from({ length: 28 }, () =>
      scene.add.sprite(o.x, o.y, "rouille-wave").play("rouille-wave").setDepth(8_500).setAlpha(0.9),
    );
    const hit = new Set<Enemy>();
    scene.tweens.addCounter({
      from: 20,
      to: WAVE.radius,
      duration: WAVE.ms,
      ease: "Sine.easeOut",
      onUpdate: (tw) => {
        const r = tw.getValue() ?? 0;
        const k = r / WAVE.radius;
        crests.forEach((s, i) => {
          const a = (i / crests.length) * Math.PI * 2;
          s.setPosition(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r * 0.7)
            .setScale(1 + k, 1 + k * 0.5)
            .setAlpha(0.9 * (1 - k * k));
          if (i % 4 === 0) f.fx.drops.explode(1, s.x, s.y);
        });
        f.clearShots(o.x, o.y, r);
        const now = f.time.now;
        for (const e of f.enemies()) {
          if (hit.has(e)) continue;
          const dx = e.x - o.x;
          const dy = (e.y - o.y) / 0.7;
          if (dx * dx + dy * dy > r * r) continue;
          hit.add(e);
          const out = new Phaser.Math.Vector2(dx, dy).normalize();
          f.hitEnemy(e, e.def.rank ? WAVE.bossDmg : WAVE.dmg, out);
          if (!e.def.rank && e.active) {
            e.knock.copy(out).scale(WAVE.push);
            e.knockUntil = now + WAVE.pushMs;
          }
        }
      },
      onComplete: () => {
        for (const s of crests) s.destroy();
      },
    });
  },

  update(c, f, time) {
    const kit = kits.get(c);
    if (!kit) return;
    // drops and glints circling her
    kit.drops.forEach((d, i) => {
      const a = time * 0.004 + (i * Math.PI * 2) / ORBIT.n;
      d.setPosition(c.x + Math.cos(a) * ORBIT.rx, c.y - 4 + Math.sin(a) * ORBIT.ry)
        .setDepth(c.depth + (Math.sin(a) > 0 ? 1 : -1))
        .setVisible(!c.out)
        .setAlpha(0.6 + 0.4 * Math.sin(time * 0.01 + i));
    });
    if (c.out) return;
    if (time < (c.vars.sprayUntil ?? 0)) {
      c.play("ondine-spray", true);
      return;
    }
    const v = (c.body as Phaser.Physics.Arcade.Body).velocity;
    const water = inHarbourWater(c.x, c.y + 10);
    if (v.length() > SLIDE.speed || (water && v.length() > 10)) {
      // belly slide: over the water, or racing to catch up, bowling enemies over
      c.play("ondine-slide", true);
      if (Math.random() < 0.4) kit.trail.explode(1, c.x - v.x * 0.05, c.y + 10);
      for (const e of f.enemies()) {
        if (e.def.rank || (kit.bowled.get(e) ?? 0) > time) continue;
        if (Phaser.Math.Distance.BetweenPoints(e, c) > SLIDE.reach + e.displayWidth * 0.3) continue;
        kit.bowled.set(e, time + SLIDE.every);
        f.hitEnemy(e, 1, v.clone().normalize());
        e.frozenUntil = Math.max(e.frozenUntil, time + SLIDE.topple);
        f.fx.sparks.explode(4, e.x, e.y - 6);
      }
    } else if (v.lengthSq() < 4 && time > (c.vars.nextPebble ?? 0)) {
      // resting: she juggles one of her shiny pebbles
      c.vars.nextPebble = time + Phaser.Math.Between(6000, 10_000);
      const p = f.scene.add
        .image(c.x + 6, c.y - 10, "rouille-fx", RFX.pebble)
        .setDepth(c.depth + 2);
      f.scene.tweens.add({
        targets: p,
        y: c.y - 26,
        duration: 260,
        yoyo: true,
        repeat: 2,
        ease: "Quad.easeOut",
        onComplete: () => p.destroy(),
      });
    }
  },
};
