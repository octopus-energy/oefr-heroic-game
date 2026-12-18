import Phaser from "phaser";
import { MARSH_FX } from "../arenas/goudron";
import type { Companion, CompanionDef } from "../companion";
import type { Enemy } from "../enemy";
import type { Faille } from "../types";

// Sol, le Chien Soleil: held captive in the Marais' Prison, rescued by
// clearing his guards before the tar drains him. A short-haired golden dog
// with sunbeam ears; his tail glows when he is happy and he leaves a trail of
// light when he runs. Attaquant: a very fast glowing bite, a dash at the
// nearest enemy every 3 s, and the Éclat solaire, a cone of light that melts
// tar and dazzles enemies. Redoutable contre les Visqueux; he also smells the
// Marais' oil puddles before they well up (see the trap in arenas/goudron.ts).

const SOL_TUNING = {
  hp: 6,
  speed: 128,
  biteEvery: 420,
  biteDamage: 1,
  /** Pétrole monsters (Visqueux and kin) take this much more. */
  tarBonus: 2,
  dashEvery: 3000,
  dashRange: [36, 150],
  dashSpeed: 330,
  dashMs: 240,
  dashDamage: 2,
  cooldown: 12_000,
  cone: { range: 140, half: 0.55 },
  dazzleMs: 2000,
  coneDamage: 1,
};

/** Ground kinds his light melts (the same as the Lanterne Solaire). */
const MELTS = new Set(["tar", "mud"]);
const PETROLE = new Set(["visqueux", "cracheur", "grosseFlaque", "flaquette", "grandGluant"]);
const GOLD = 0xffd23f;

/** Animations he holds over the base idle/run, by index in vars.anim. */
const HELD = ["sol-bite", "sol-sniff", "sol-eclat"] as const;

/** His light trail, one emitter each (destroyed with him). */
const trails = new WeakMap<Companion, Phaser.GameObjects.Particles.ParticleEmitter>();

function hold(c: Companion, anim: (typeof HELD)[number], ms: number): void {
  c.vars.anim = HELD.indexOf(anim);
  c.vars.animUntil = c.scene.time.now + ms;
  c.play(anim);
}

function damageFor(e: Enemy, base: number): number {
  return PETROLE.has(e.kind) ? base * SOL_TUNING.tarBonus : base;
}

function bite(c: Companion, f: Faille, e: Enemy, dmg: number): void {
  f.hitEnemy(e, damageFor(e, dmg), new Phaser.Math.Vector2(e.x - c.x, e.y - c.y).normalize());
  f.fx.sparks.explode(3, e.x, e.y);
  f.flash(e.x, e.y, GOLD, 50, 1.2, 140);
}

export const SOL: CompanionDef = {
  id: "sol",
  name: "Sol, le Chien Soleil",
  texture: "sol",
  idle: "sol-idle",
  run: "sol-run",
  body: [14, 8, 9, 20],
  shadow: [18, 11],
  light: [GOLD, 64, 0.7],
  hp: SOL_TUNING.hp,
  speed: SOL_TUNING.speed,
  range: 16,
  every: SOL_TUNING.biteEvery,
  attack(c, f, target) {
    hold(c, "sol-bite", 170);
    bite(c, f, target, SOL_TUNING.biteDamage);
  },
  cooldown: SOL_TUNING.cooldown,
  special(c, f) {
    eclat(c, f);
  },
  setup(c, f) {
    c.vars.nextDash = f.time.now + SOL_TUNING.dashEvery;
    // light pawprints and sparks behind him as he runs
    const trail = f.scene.add
      .particles(0, 0, "goudron-fx", {
        frame: MARSH_FX.sun,
        emitting: false,
        lifespan: { min: 300, max: 600 },
        speedY: { min: -14, max: -4 },
        speedX: { min: -8, max: 8 },
        scale: { start: 0.6, end: 0 },
        alpha: { start: 0.9, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(9_000);
    trails.set(c, trail);
    c.once(Phaser.GameObjects.Events.DESTROY, () => trail.destroy());
  },
  update(c, f, time) {
    const trail = trails.get(c);
    const body = c.body as Phaser.Physics.Arcade.Body;
    // the dash: a straight lunge at the nearest enemy, biting on arrival
    if (time < (c.vars.dashUntil ?? 0)) {
      body.velocity.set(c.vars.dashX ?? 0, c.vars.dashY ?? 0);
      c.play("sol-run", true);
      trail?.explode(2, c.x, c.y + 6);
      const t = c.target;
      if (t?.active && !c.vars.dashHit && Phaser.Math.Distance.BetweenPoints(t, c) < 18) {
        c.vars.dashHit = 1;
        hold(c, "sol-bite", 170);
        bite(c, f, t, SOL_TUNING.dashDamage);
        c.vars.dashUntil = time;
      }
      return;
    }
    const t = c.target;
    const [near, far] = SOL_TUNING.dashRange;
    if (t?.active && time > (c.vars.nextDash ?? 0)) {
      const d = Phaser.Math.Distance.BetweenPoints(t, c);
      if (d > near! && d < far!) {
        c.vars.nextDash = time + SOL_TUNING.dashEvery;
        c.vars.dashUntil = time + SOL_TUNING.dashMs;
        c.vars.dashHit = 0;
        const v = new Phaser.Math.Vector2(t.x - c.x, t.y - c.y)
          .normalize()
          .scale(SOL_TUNING.dashSpeed);
        c.vars.dashX = v.x;
        c.vars.dashY = v.y;
        c.setFlipX(v.x < 0);
        f.fx.dust.explode(3, c.x, c.y + 8);
      }
    }
    // he stops and points at a puddle he smells (the Marais trap tells him where)
    if (time < (c.vars.sniffUntil ?? 0) && !t) {
      body.velocity.set(0, 0);
      c.setFlipX((c.vars.sniffX ?? c.x) < c.x);
      if (c.vars.animUntil === undefined || time > c.vars.animUntil) hold(c, "sol-sniff", 300);
    }
    // the base AI plays idle/run each frame: keep the held animation on top
    if (time < (c.vars.animUntil ?? 0)) {
      const key = HELD[c.vars.anim ?? 0]!;
      if (c.anims.currentAnim?.key !== key) c.play(key);
    }
    if (body.velocity.lengthSq() > 900 && Math.random() < 0.35)
      trail?.explode(1, c.x - (c.flipX ? -6 : 6), c.y + 4);
  },
};

/** Éclat solaire: a cone of sunlight melts the tar and dazzles the enemies for 2 s. */
function eclat(c: Companion, f: Faille): void {
  const scene = f.scene;
  const t = c.target;
  const aim = t?.active ? Math.atan2(t.y - c.y, t.x - c.x) : c.flipX ? Math.PI : 0;
  c.setFlipX(Math.cos(aim) < 0);
  hold(c, "sol-eclat", 420);
  const trail = trails.get(c);
  const { range, half } = SOL_TUNING.cone;
  const inCone = (x: number, y: number): boolean => {
    const d = Phaser.Math.Distance.Between(c.x, c.y, x, y);
    if (d > range) return false;
    const a = Phaser.Math.Angle.Wrap(Math.atan2(y - c.y, x - c.x) - aim);
    return Math.abs(a) < half;
  };
  // the light
  const g = scene.add
    .graphics({ x: c.x, y: c.y })
    .setDepth(8_900)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 500,
    onUpdate: (tw) => {
      const k = tw.getValue() ?? 0;
      g.clear();
      for (let i = 0; i < 3; i++) {
        const r = range * (0.45 + i * 0.27) * Math.min(1, k * 2);
        g.fillStyle(i ? 0xffd23f : 0xfff4b0, (1 - k) * 0.22);
        g.slice(0, 0, r, aim - half, aim + half, false).fillPath();
      }
    },
    onComplete: () => g.destroy(),
  });
  f.flash(c.x + Math.cos(aim) * 40, c.y + Math.sin(aim) * 40, 0xfff4b0, range * 1.4, 2.4, 600);
  f.screenFlash([1, 0.95, 0.7], 0.18, 300);
  for (let i = 0; i < 12; i++) {
    const a = aim + (Math.random() - 0.5) * half * 2;
    const r = Math.random() * range;
    trail?.explode(1, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
  }
  const now = scene.time.now;
  for (const e of f.enemies()) {
    if (!inCone(e.x, e.y)) continue;
    e.dazzledUntil = now + SOL_TUNING.dazzleMs;
    f.hitEnemy(e, damageFor(e, SOL_TUNING.coneDamage));
    f.fx.sparks.explode(4, e.x, e.y - 6);
  }
  // the tar melts away in the light
  for (const z of f.zones.filter((zone) => MELTS.has(zone.kind) && inCone(zone.x, zone.y))) {
    f.fx.puffs.explode(3, z.x, z.y - 2);
    f.removeZone(z);
  }
}
