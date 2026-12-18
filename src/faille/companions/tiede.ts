import Phaser from "phaser";
import { lit } from "../../fx/render";
import { FX } from "../../sprites";
import type { Companion, CompanionDef } from "../companion";
import type { Enemy } from "../enemy";
import type { Faille } from "../types";

// Tiède, la Taupe Géothermale: the purified Mineur de Cendres. A russet mole
// in miner's goggles, her paws glowing, a soft steam rising from her back.
// Myopic, she finds her way by the heat of the ground. Role: Contrôle. She lobs
// clods of hot earth from afar, and her Effondrement opens a hole that swallows
// the enemies above it for 3 s. Redoutable contre les Golems de Suie.

// Frames of the tiede sheet (scripts/sprites/cendres.mjs)
const FRAME = { throw: [6, 7, 8], burrow: [9, 10, 11, 12] } as const;

const CLOD = {
  /** Damage of a clod, doubled on the Golems de Suie (their soot cracks in the heat). */
  damage: 1,
  vsGolem: 2,
  /** Splash radius where it lands. */
  splash: 16,
  flightMs: 420,
  arc: 26,
} as const;

const HOLE = {
  /** The ground caves in this far around the chosen spot. */
  rx: 44,
  ry: 30,
  /** Held in the hole (scenario: 3 s), and bosses, who climb out faster. */
  holdMs: 3000,
  bossHoldMs: 1200,
  damage: 1,
  /** Dig in, rumble under the spot, then the floor gives way. */
  digMs: 300,
  rumbleMs: 450,
  /** The hole stays open this long after. */
  openMs: 3600,
} as const;

const THROW_FRAME_MS = 90;

/** The spot with the most enemies around it, near the current target. */
function crowdSpot(c: Companion, f: Faille): Phaser.Math.Vector2 | null {
  const foes = f.enemies().filter((e) => Phaser.Math.Distance.BetweenPoints(e, c) < 190);
  let best: Enemy | null = null;
  let bestN = 0;
  for (const e of foes) {
    const n = foes.filter((o) => Phaser.Math.Distance.BetweenPoints(o, e) < HOLE.rx).length;
    if (n > bestN) {
      best = e;
      bestN = n;
    }
  }
  return best ? new Phaser.Math.Vector2(best.x, best.y + best.def.shadow[1]) : null;
}

/** The enemy drops into the hole, stuck, then climbs back out. */
function sink(f: Faille, e: Enemy, ms: number): void {
  const until = f.time.now + ms;
  if (e.frozenUntil >= until) return;
  e.frozenUntil = until;
  const sx = e.scaleX;
  const sy = e.scaleY;
  e.setVelocity(0, 0);
  f.scene.tweens.add({
    targets: e,
    scaleY: sy * 0.55,
    y: e.y + 7,
    duration: 180,
    ease: "Quad.easeIn",
  });
  f.scene.time.delayedCall(ms, () => {
    if (!e.active) return;
    e.setScale(sx, sy * 0.55);
    f.scene.tweens.add({ targets: e, scaleY: sy, y: e.y - 7, duration: 220, ease: "Back.easeOut" });
    f.fx.dust.explode(5, e.x, e.y + 10);
  });
}

function collapse(f: Faille, x: number, y: number): void {
  const scene = f.scene;
  const hole = lit(scene.add.image(x, y, "cendres-hole").setDepth(1.6).setScale(0.3));
  scene.tweens.add({ targets: hole, scale: 1.8, duration: 200, ease: "Back.easeOut" });
  scene.tweens.add({
    targets: hole,
    alpha: 0,
    delay: HOLE.openMs,
    duration: 600,
    onComplete: () => hole.destroy(),
  });
  f.fx.dust.explode(16, x, y);
  f.fx.puffs.explode(6, x, y);
  f.flash(x, y + 4, 0xff7a2a, 110, 1.6, 500);
  f.shake(220, 0.005);
  for (const e of f.enemies()) {
    const dx = (e.x - x) / HOLE.rx;
    const dy = (e.y + e.def.shadow[1] - y) / HOLE.ry;
    if (dx * dx + dy * dy > 1) continue;
    sink(f, e, e.def.rank ? HOLE.bossHoldMs : HOLE.holdMs);
    f.hitEnemy(e, e.kind === "golem" ? HOLE.damage * 2 : HOLE.damage);
  }
}

function lobClod(c: Companion, f: Faille, target: Enemy): void {
  const scene = f.scene;
  const fromX = c.x + (c.flipX ? -8 : 8);
  const fromY = c.y - 6;
  // aim where the target will be
  const v = (target.body as Phaser.Physics.Arcade.Body).velocity;
  const toX = target.x + v.x * (CLOD.flightMs / 1000);
  const toY = target.y + v.y * (CLOD.flightMs / 1000) + 6;
  const clod = scene.add.sprite(fromX, fromY, "cendres-clod").play("cendres-clod").setDepth(9_400);
  f.glowFor(clod, 0xff7a2a, 10, 0.4);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: CLOD.flightMs,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      clod.setPosition(
        Phaser.Math.Linear(fromX, toX, t),
        Phaser.Math.Linear(fromY, toY, t) - Math.sin(Math.PI * t) * CLOD.arc,
      );
    },
    onComplete: () => {
      clod.destroy();
      f.fx.dust.explode(4, toX, toY + 4);
      f.fx.sparks.explode(2, toX, toY);
      for (const e of f.enemies())
        if (Phaser.Math.Distance.Between(e.x, e.y, toX, toY) < CLOD.splash + e.width * 0.25)
          f.hitEnemy(
            e,
            e.kind === "golem" ? CLOD.vsGolem : CLOD.damage,
            new Phaser.Math.Vector2(e.x - fromX, e.y - fromY).normalize(),
          );
    },
  });
}

export const TIEDE: CompanionDef = {
  id: "tiede",
  name: "Tiède, la Taupe Géothermale",
  texture: "tiede",
  idle: "tiede-idle",
  run: "tiede-run",
  body: [14, 8, 9, 22],
  shadow: [20, 11],
  light: [0xff7a2a, 56, 0.6],
  hp: 5,
  speed: 100,
  range: 110,
  every: 1150,
  cooldown: 18_000,
  setup(c, f) {
    c.vars.actUntil = 0;
    const steam = f.scene.add
      .particles(0, 0, "fx", {
        frame: FX.smoke,
        frequency: 260,
        lifespan: 1000,
        speedY: { min: -22, max: -10 },
        speedX: { min: -5, max: 5 },
        scale: { start: 0.15, end: 0.55 },
        alpha: { start: 0.35, end: 0 },
        tint: 0xf0f4ff,
      })
      .setDepth(9_000);
    steam.startFollow(c, -3, -10);
    c.once(Phaser.GameObjects.Events.DESTROY, () => steam.destroy());
    c.setData("steam", steam);
  },
  attack(c, f, target) {
    c.vars.act = 1;
    c.vars.actAt = f.time.now;
    c.vars.actUntil = f.time.now + THROW_FRAME_MS * 3;
    f.time.delayedCall(
      THROW_FRAME_MS * 2,
      () => c.active && target.active && lobClod(c, f, target),
    );
  },
  special(c, f) {
    const spot = crowdSpot(c, f);
    if (!spot) return;
    const now = f.time.now;
    c.vars.act = 2;
    c.vars.actAt = now;
    c.vars.actUntil = now + HOLE.digMs + HOLE.rumbleMs + 400;
    // safe underground while she digs
    c.hurtUntil = Math.max(c.hurtUntil, c.vars.actUntil);
    f.fx.dust.explode(8, c.x, c.y + 10);
    f.time.delayedCall(HOLE.digMs, () => {
      // the ground rumbles where it will give way
      const rumble = f.time.addEvent({
        delay: 70,
        repeat: Math.floor(HOLE.rumbleMs / 70),
        callback: () => {
          const a = Math.random() * Math.PI * 2;
          f.fx.dust.explode(
            1,
            spot.x + Math.cos(a) * HOLE.rx * 0.8,
            spot.y + Math.sin(a) * HOLE.ry * 0.8,
          );
        },
      });
      f.time.delayedCall(HOLE.rumbleMs, () => {
        rumble.remove();
        collapse(f, spot.x, spot.y);
      });
    });
  },
  update(c, _f, time) {
    const steam = c.getData("steam") as Phaser.GameObjects.Particles.ParticleEmitter | undefined;
    steam?.setDepth(c.depth + 1);
    if (time >= (c.vars.actUntil ?? 0)) return;
    // the base class plays idle/run every frame: hold the action's frames over it
    const t = time - (c.vars.actAt ?? time);
    let frame: number;
    if (c.vars.act === 2) {
      c.setVelocity(0, 0);
      const total = (c.vars.actUntil ?? time) - (c.vars.actAt ?? time);
      const b = FRAME.burrow;
      frame = t < HOLE.digMs ? b[0] : t > total - 200 ? b[3] : t > total - 400 ? b[2] : b[1];
    } else {
      frame = FRAME.throw[Math.min(2, Math.floor(t / THROW_FRAME_MS))]!;
    }
    c.anims.stop();
    c.setFrame(frame);
  },
};
