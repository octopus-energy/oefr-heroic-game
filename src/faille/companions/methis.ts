import Phaser from "phaser";
import type { Companion, CompanionDef } from "../companion";
import type { AnimDef, Faille } from "../types";

// Méthis, le Chat Biométhane: the Bulle-Mère, purified. A chubby soft-green
// cat with leaf spots; little blue bubbles float up when it purrs. The healer
// of the team: it claws, and every few seconds sends a healing bubble to the
// most wounded ally. Nuage douillet wraps Constantine in a bubble that drinks
// every shot. It swallows the Pouffeurs' bursts (see enemies/gaz.ts).

// Frame indexes in methis.png (scripts/sprites/brumes.mjs)
const FRAME = { claw: 8, cast: 11 } as const;

export const METHIS_ANIMS: AnimDef[] = [
  ["methis-idle", "methis", [0, 1, 2, 3], 4, -1],
  ["methis-run", "methis", [4, 5, 6, 7], 10, -1],
  ["methis-bubble", "methis-bubble", [0, 1], 6, -1],
  ["methis-cosy", "methis-cosy", [0, 1, 2, 3], 8, -1],
  ["methis-slash", "methis-slash", [0, 1, 2], 20, 0],
];

/** Healing bubble: every, flight time, pips healed per kind of ally. */
const HEAL = { every: 5000, flightMs: 520, player: 1, companion: 1, seed: 2 };
/** Nuage douillet: shield time, radius of the bubble that drinks shots. */
const COSY = { ms: 4000, radius: 30 };
const CLAW_MS = 220;

/** The ally with the lowest share of life, if anyone is hurt. */
function mostWounded(f: Faille): { x: number; y: number; heal: () => void } | null {
  const options: { k: number; x: number; y: number; heal: () => void }[] = [
    {
      k: f.playerLife,
      x: f.player.x,
      y: f.player.y,
      heal: () => f.healPlayer(HEAL.player),
    },
    ...(f.graine === "open" && f.lightSeed
      ? [
          {
            k: f.seedLife,
            x: f.lightSeed.x,
            y: f.lightSeed.y,
            heal: () => f.healSeed(HEAL.seed),
          },
        ]
      : []),
    ...f
      .companions()
      .filter((c) => !c.out)
      .map((c) => ({ k: c.hp / c.hpMax, x: c.x, y: c.y, heal: () => c.heal(HEAL.companion) })),
  ];
  const best = options.reduce((a, b) => (b.k < a.k ? b : a));
  return best.k < 1 ? best : null;
}

function sendBubble(c: Companion, f: Faille): void {
  const to = mostWounded(f);
  if (!to) return;
  c.vars.castUntil = f.time.now + 300;
  const scene = f.scene;
  const b = scene.add
    .sprite(c.x + (c.flipX ? -8 : 8), c.y - 10, "methis-bubble")
    .play("methis-bubble");
  b.setDepth(9_400);
  f.glowFor(b, 0x8fd0ff, 14, 0.5);
  const x0 = b.x;
  const y0 = b.y;
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: HEAL.flightMs,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      b.setPosition(
        Phaser.Math.Linear(x0, to.x, t),
        Phaser.Math.Linear(y0, to.y - 6, t) - Math.sin(Math.PI * t) * 26,
      );
    },
    onComplete: () => {
      to.heal();
      f.fx.leaves.explode(6, b.x, b.y);
      f.flash(b.x, b.y, 0x8fd0ff, 70, 1.4, 350);
      b.destroy();
    },
  });
}

let cosy: Phaser.GameObjects.Sprite | null = null;

export const METHIS: CompanionDef = {
  id: "methis",
  name: "Méthis, le Chat Biométhane",
  texture: "methis",
  idle: "methis-idle",
  run: "methis-run",
  body: [14, 8, 9, 22],
  shadow: [20, 10],
  light: [0xa6f57e, 50, 0.5],
  hp: 5,
  speed: 100,
  range: 22,
  every: 750,
  attack(c, f, target) {
    c.vars.clawAt = f.time.now;
    f.hitEnemy(target, 1, new Phaser.Math.Vector2(target.x - c.x, target.y - c.y).normalize());
    const s = f.scene.add
      .sprite(target.x, target.y, "methis-slash")
      .setFlipX(target.x < c.x)
      .setDepth(target.depth + 1)
      .play("methis-slash");
    s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  },
  cooldown: 15_000,
  // Nuage douillet: a bubble around Constantine drinks every shot for 4 s
  special(c, f) {
    f.shieldPlayer(COSY.ms);
    cosy?.destroy();
    const p = f.player;
    const bubble = f.scene.add
      .sprite(p.x, p.y, "methis-cosy")
      .play("methis-cosy")
      .setAlpha(0.9)
      .setScale(0.2)
      .setDepth(p.depth + 2);
    cosy = bubble;
    c.vars.cosyUntil = f.time.now + COSY.ms;
    f.scene.tweens.add({ targets: bubble, scale: 1, duration: 260, ease: "Back.easeOut" });
    f.flash(p.x, p.y, 0x8fd0ff, 120, 1.6, 500);
    f.banner("Méthis : Nuage douillet !", 900);
  },
  setup(c, f) {
    cosy = null;
    c.vars.nextHeal = f.time.now + HEAL.every;
    // purr bubbles rising from its back
    const purr = f.scene.add
      .particles(0, 0, "methis-bubble", {
        frame: 0,
        follow: c,
        followOffset: { x: 0, y: -8 },
        frequency: 700,
        lifespan: 1200,
        speedY: { min: -22, max: -12 },
        speedX: { min: -6, max: 6 },
        scale: { start: 0.35, end: 0.6 },
        alpha: { start: 0.9, end: 0 },
      })
      .setDepth(9_300);
    c.once(Phaser.GameObjects.Events.DESTROY, () => purr.destroy());
  },
  update(c, f, time) {
    // claw swipe and bubble cast frames over the base idle/run
    const clawT = (time - (c.vars.clawAt ?? -1e9)) / CLAW_MS;
    if (clawT >= 0 && clawT < 1) {
      c.anims.stop();
      c.setFrame(FRAME.claw + Math.min(2, Math.floor(clawT * 3)));
    } else if (time < (c.vars.castUntil ?? 0)) {
      c.anims.stop();
      c.setFrame(FRAME.cast);
    }
    if (!c.out && time > (c.vars.nextHeal ?? 0)) {
      c.vars.nextHeal = time + HEAL.every;
      sendBubble(c, f);
    }
    if (cosy) {
      const p = f.player;
      cosy.setPosition(p.x, p.y + 2).setDepth(p.depth + 2);
      const n = f.clearShots(p.x, p.y, COSY.radius);
      if (n) {
        f.fx.drops.explode(2 * n, p.x, p.y);
        cosy.setScale(1.12);
        f.scene.tweens.add({ targets: cosy, scale: 1, duration: 160 });
      }
      const left = (c.vars.cosyUntil ?? 0) - time;
      if (left < 600) cosy.setAlpha(Math.floor(time / 80) % 2 ? 0.3 : 0.9);
      if (left <= 0) {
        f.fx.puffs.explode(8, p.x, p.y);
        cosy.destroy();
        cosy = null;
      }
    }
  },
};
