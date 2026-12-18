import Phaser from "phaser";
import { FX } from "../../sprites";
import type { Enemy, EnemyDef } from "../enemy";
import { FAILLE_EVENTS, type AnimDef, type Faille } from "../types";

// Gaz, Plaines Brumeuses. The Pouffeurs, fast little clouds that swell and
// burst; the Brumeux, mist wraiths that hide their allies in a veil; Le
// Souffleur, who sucks Constantine in and blows him away; and La Bulle-Mère,
// who lays Pouffeurs, vanishes in her Grand Brouillard, and whose brood goes
// up all together when shot in a bunch.

export type GazKind = "pouffeur" | "brumeux" | "souffleur" | "bulleMere";

// Frame indexes (scripts/sprites/brumes.mjs)
const POUFF = { move: 0, swell: 4, boom: 8 } as const;
const BRUMEUX = { move: 0, exhale: 4 } as const;
const SOUFFLEUR = { float: 0, inhale: 2, blow: 5 } as const;
const BULLE = { move: 0, lay: 4, roar: 7 } as const;

const r = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i);

export const GAZ_ANIMS: AnimDef[] = [
  ["pouffeur-move", "pouffeur", r(POUFF.move, 4), 8, -1],
  ["pouffeur-swell", "pouffeur", r(POUFF.swell, 4), 6, 0],
  ["pouffeur-boom", "pouffeur", r(POUFF.boom, 6), 18, 0],
  ["brumeux-move", "brumeux", r(BRUMEUX.move, 4), 5, -1],
  ["brumeux-exhale", "brumeux", r(BRUMEUX.exhale, 4), 8, 0],
  ["souffleur-float", "souffleur", r(SOUFFLEUR.float, 2), 3, -1],
  ["souffleur-inhale", "souffleur", [2, 3, 4, 3], 10, -1],
  ["souffleur-blow", "souffleur", r(SOUFFLEUR.blow, 3), 8, 0],
  ["bulle-mere-move", "bulle-mere", r(BULLE.move, 4), 4, -1],
  ["bulle-mere-lay", "bulle-mere", r(BULLE.lay, 3), 8, 0],
  ["bulle-mere-roar", "bulle-mere", [BULLE.roar], 1, 0],
];

/** Pouffeur burst: radius, swell time (its warning), trigger distance, Méthis' reach to swallow it. */
const BURST = { radius: 30, swellMs: 750, trigger: 24, methisReach: 64, color: 0xd8f070 };
/** Brood Pouffeurs closer than this to each other go up together when one is hit. */
const CHAIN_REACH = 46;

/** Brumeux veil: radius, time between two, how long it hangs, alpha of what it hides. */
const VEIL = { radius: 62, every: 7000, lasts: 4500, hidden: 0.15, tint: 0xb8c8c0 };
/** Souffle-Vent reach (Mines de Cendres arm): it blows veils away around Constantine. */
const SOUFFLE_REACH = 90;

/** Le Souffleur: orbit, suction (reach, pull px/s), blow (speed, cone range, length). */
const SOUFFLEUR_TUNING = {
  orbit: 130,
  driftMs: 3400,
  shotEvery: 1500,
  warnMs: 1000,
  inhaleMs: 2200,
  reach: 230,
  pull: 105,
  bite: 30,
  blowSpeed: 430,
  blowMs: 380,
  blowRange: 160,
  blowCone: 0.55,
};

/** La Bulle-Mère: orbit, laying, spiral, Grand Brouillard. */
const BULLE_TUNING = {
  orbit: 145,
  layEvery: 3800,
  broodMax: 8,
  spiralEvery: 170,
  spiralOn: 2600,
  spiralOff: 2400,
  fogEvery: 16_000,
  fogMs: 5500,
  warnMs: 1000,
  fogAlpha: 0.04,
};

/** False while the scene shuts down: destroyed objects then just go, no tweens. */
const live = (f: Faille) => f.scene.sys.settings.status === Phaser.Scenes.RUNNING;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Phaser.Math.Distance.BetweenPoints(a, b);

// -----------------------------------------------------------------------------
// Pouffeur
// -----------------------------------------------------------------------------

/** Burst at (x, y): hurts what stands near, unless Méthis swallows the gas. */
function burst(f: Faille, x: number, y: number): void {
  const methis = f
    .companions()
    .find((c) => c.def.id === "methis" && !c.out && dist(c, { x, y }) < BURST.methisReach);
  if (methis) {
    // Méthis breathes the gas in and purrs: no harm done
    for (let i = 0; i < 5; i++) {
      const puff = f.scene.add
        .image(x, y, "fx", FX.gas)
        .setDepth(9_300)
        .setScale(1.4)
        .setAlpha(0.8);
      f.scene.tweens.add({
        targets: puff,
        x: methis.x,
        y: methis.y - 4,
        scale: 0.3,
        delay: i * 50,
        duration: 260,
        ease: "Quad.easeIn",
        onComplete: () => puff.destroy(),
      });
    }
    methis.heal(1);
    f.fx.leaves.explode(4, methis.x, methis.y - 6);
    f.flash(methis.x, methis.y, 0x8fd0ff, 70, 1.2, 300);
    return;
  }
  const fx = f.scene.add
    .sprite(x, y, "pouffeur", POUFF.boom)
    .setDepth(y + 20)
    .play("pouffeur-boom");
  fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  f.fx.puffs.explode(10, x, y);
  f.flash(x, y, BURST.color, 120, 2, 300);
  f.shake(120, 0.005);
  const p = f.player;
  if (Phaser.Math.Distance.Between(x, y, p.x, p.y + 6) < BURST.radius) f.hurtPlayer(1, { x, y });
  const s = f.lightSeed;
  if (Phaser.Math.Distance.Between(x, y, s.x, s.y + 12) < BURST.radius + 10) f.damageSeed(2);
  for (const c of f.companions()) if (dist(c, { x, y }) < BURST.radius) c.hurt(1, f);
  for (const d of f.defences()) if (dist(d, { x, y }) < BURST.radius) d.hurt(2);
}

function explode(f: Faille, e: Enemy): void {
  if (!e.active) return;
  const { x, y } = e;
  e.destroy();
  burst(f, x, y);
}

/** It stops and swells for a moment, its burst marked on the ground: time to step away. */
function swell(f: Faille, e: Enemy): void {
  if (e.vars.swellAt) return;
  e.vars.swellAt = f.time.now;
  e.setVelocity(0, 0);
  e.play("pouffeur-swell");
  f.telegraph({ x: e.x, y: e.y + 8, r: BURST.radius }, BURST.swellMs, BURST.color);
}

/** The Bulle-Mère's brood, hit in a bunch: every chick close to another goes up. */
function chainReaction(f: Faille, first: Enemy): void {
  const brood = f.enemies().filter((o) => o.vars.brood && !o.vars.chained);
  const wave: Enemy[] = [first];
  first.vars.chained = 1;
  for (let i = 0; i < wave.length; i++)
    for (const o of brood)
      if (!o.vars.chained && dist(o, wave[i]!) < CHAIN_REACH) {
        o.vars.chained = 1;
        wave.push(o);
      }
  if (wave.length < 2) {
    first.vars.chained = 0;
    return;
  }
  first.hp = Math.max(first.hp, 1); // it bursts instead of being purified
  wave.forEach((o, i) => {
    o.setVelocity(0, 0).setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    f.time.delayedCall(i * 70, () => explode(f, o));
  });
  f.screenFlash([0.85, 0.95, 0.4], 0.3, 400);
  f.banner("Réaction en chaîne !", 900);
}

const pouffeur: EnemyDef = {
  name: "Pouffeur",
  fiche: "Rapides, ils gonflent puis éclatent au contact : recule dès qu'ils enflent !",
  texture: "pouffeur",
  anim: "pouffeur-move",
  hp: 1,
  speed: 74,
  target: "player",
  body: [16, 14, 8, 10],
  shadow: [16, 14],
  sap: 1,
  contact: 0,
  setup(e, f) {
    f.glowFor(e, e.vars.brood ? 0xf0a0ff : 0xb7d45a, 16, 0.3);
  },
  // Chases the nearer of Constantine and the Graine; swells once close
  update(e, f, time) {
    if (e.vars.swellAt) {
      e.setVelocity(0, 0);
      if (time > e.vars.swellAt + BURST.swellMs) explode(f, e);
      return true;
    }
    const p = { x: f.player.x, y: f.player.y + 6 };
    const s = { x: f.lightSeed.x, y: f.lightSeed.y + 20 };
    const dp = dist(e, p);
    const ds = dist(e, s);
    if (Math.min(dp, ds) < BURST.trigger) {
      swell(f, e);
      return true;
    }
    if (ds >= dp || time < e.knockUntil) return false;
    const v = new Phaser.Math.Vector2(s.x - e.x, s.y - e.y)
      .normalize()
      .scale(e.def.speed * e.speedScale * (e.elite ? 1.15 : 1));
    e.setVelocity(v.x, v.y);
    return true;
  },
  onHit(e, f, dmg) {
    if (e.vars.brood && dmg > 0) chainReaction(f, e);
  },
  onTouchPlayer(e, f) {
    swell(f, e);
    return true;
  },
  onTouchSeed(e, f) {
    swell(f, e);
    return true;
  },
};

// -----------------------------------------------------------------------------
// Brumeux
// -----------------------------------------------------------------------------

const veils = new Map<Enemy, Phaser.GameObjects.Image[]>();

/** Bring back whatever a veil was hiding once it is gone. */
function unveil(f: Faille, time: number, all = false): void {
  for (const o of f.enemies())
    if (o.vars.veiled && (all || time > (o.vars.veiledUntil ?? 0))) {
      o.vars.veiled = 0;
      o.setAlpha(1);
    }
}

function dropVeil(f: Faille, e: Enemy, blown = false): void {
  const parts = veils.get(e);
  if (!parts) return;
  veils.delete(e);
  for (const p of parts) {
    if (!live(f)) {
      p.destroy();
      continue;
    }
    const away = blown
      ? new Phaser.Math.Vector2(p.x - f.player.x, p.y - f.player.y).normalize().scale(60)
      : new Phaser.Math.Vector2(0, -10);
    f.scene.tweens.add({
      targets: p,
      x: p.x + away.x,
      y: p.y + away.y,
      alpha: 0,
      scale: p.scale * 1.3,
      duration: blown ? 400 : 900,
      onComplete: () => p.destroy(),
    });
  }
}

function raiseVeil(f: Faille, e: Enemy): void {
  if (!e.active || veils.has(e)) return;
  const parts = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    const p = f.scene.add
      .sprite(e.x + Math.cos(a) * 22, e.y + Math.sin(a) * 14, "brumes-cloud")
      .play({ key: "brumes-cloud", startFrame: i })
      .setTint(VEIL.tint)
      .setScale(0.4)
      .setAlpha(0)
      .setDepth(8_700 + i);
    f.scene.tweens.add({
      targets: p,
      scale: 1.5,
      alpha: 0.78,
      duration: 500,
      ease: "Sine.easeOut",
    });
    return p;
  });
  veils.set(e, parts);
  e.vars.veilUntil = f.time.now + VEIL.lasts;
}

const brumeux: EnemyDef = {
  name: "Brumeux",
  fiche: "Ils soufflent un nuage qui cache leurs alliés. Le Souffle-Vent le disperse.",
  texture: "brumeux",
  anim: "brumeux-move",
  hp: 3,
  speed: 32,
  target: "seed",
  body: [18, 12, 11, 26],
  shadow: [20, 18],
  sap: 2,
  setup(e, f) {
    e.vars.nextVeil = f.time.now + Phaser.Math.Between(1800, 3200);
    const onTool = (id: string) => {
      if (id === "souffle" && dist(e, f.player) < SOUFFLE_REACH + VEIL.radius) {
        dropVeil(f, e, true);
        e.vars.nextVeil = f.time.now + VEIL.every;
      }
    };
    f.bus.on(FAILLE_EVENTS.TOOL, onTool);
    e.once(Phaser.GameObjects.Events.DESTROY, () => {
      f.bus.off(FAILLE_EVENTS.TOOL, onTool);
      dropVeil(f, e);
      if (!veils.size && live(f)) unveil(f, 0, true);
    });
  },
  update(e, f, time) {
    const parts = veils.get(e);
    if (parts) {
      parts.forEach((p, i) => {
        const a = time * 0.0006 + (i / 3) * Math.PI * 2;
        p.setPosition(e.x + Math.cos(a) * 22, e.y + Math.sin(a) * 14);
      });
      // what stands inside fades into the mist; bosses are too big to hide
      for (const o of f.enemies())
        if (o !== e && !o.def.rank && dist(o, e) < VEIL.radius) {
          o.vars.veiled = 1;
          o.vars.veiledUntil = time + 150;
          o.setAlpha(VEIL.hidden);
        }
      if (time > (e.vars.veilUntil ?? 0)) dropVeil(f, e);
    }
    unveil(f, time);
    if (time > (e.vars.nextVeil ?? 0) && !parts) {
      e.vars.nextVeil = time + VEIL.every;
      e.vars.exhaleUntil = time + 500;
      e.play("brumeux-exhale").chain("brumeux-move");
      f.time.delayedCall(350, () => raiseVeil(f, e));
    }
    if (time < (e.vars.exhaleUntil ?? 0)) {
      e.setVelocity(0, 0);
      return true;
    }
    return false;
  },
  onHit(e, f) {
    f.fx.puffs.explode(2, e.x, e.y);
  },
};

// -----------------------------------------------------------------------------
// Le Souffleur (mini-boss, waves 5 and 15)
// -----------------------------------------------------------------------------

/** Le Souffleur's cycle: drift and shoot, warn, inhale, warn, blow. */
const PHASE = { drift: 0, inhaleWarn: 1, inhale: 2, blowWarn: 3, blow: 4 } as const;

/** Drift along a circle around the Graine: bosses don't come to her. */
function orbit(e: Enemy, f: Faille, radius: number, speed: number, delta: number): void {
  e.vars.orbitA =
    (e.vars.orbitA ?? Math.atan2(e.y - f.lightSeed.y, e.x - f.lightSeed.x)) + delta * 0.00018;
  const b = f.arena.floor;
  const tx = Phaser.Math.Clamp(
    f.lightSeed.x + Math.cos(e.vars.orbitA) * radius,
    b.left + 30,
    b.right - 30,
  );
  const ty = Phaser.Math.Clamp(
    f.lightSeed.y + 10 + Math.sin(e.vars.orbitA) * radius * 0.7,
    b.top + 30,
    b.bottom - 20,
  );
  const v = new Phaser.Math.Vector2(tx - e.x, ty - e.y);
  if (v.length() > 4) v.normalize().scale(speed * e.speedScale);
  else v.reset();
  e.setVelocity(v.x, v.y);
}

/** Air streaks rushing into each Souffleur's mouth. */
const suctions = new Map<Enemy, Phaser.GameObjects.Particles.ParticleEmitter>();

const souffleur: EnemyDef = {
  name: "Le Souffleur",
  fiche: "Il t'aspire vers lui puis te repousse d'un grand souffle. Abrite-toi derrière un talus !",
  texture: "souffleur",
  anim: "souffleur-float",
  rank: "mini",
  hp: 28,
  speed: 34,
  target: "seed",
  body: [36, 18, 14, 42],
  shadow: [46, 26],
  light: [0xd8f070, 90, 0.8],
  sap: 6,
  eclat: 3,
  knock: 0,
  bite: 2,
  setup(e, f) {
    e.vars.phase = PHASE.drift;
    e.vars.until = f.time.now + 2000;
    e.vars.nextShot = f.time.now + 1200;
    // air streaks rushing into its mouth while it inhales
    const em = f.scene.add
      .particles(0, 0, "fx", {
        frame: [FX.dust, FX.gas],
        emitting: false,
        lifespan: 520,
        scale: { start: 1.2, end: 0.3 },
        alpha: { start: 0.9, end: 0.2 },
        moveToX: { onEmit: () => e.x },
        moveToY: { onEmit: () => e.y + 6 },
        tint: [0xf0ffff, 0xe2f28a],
      })
      .setDepth(9_200);
    suctions.set(e, em);
    e.once(Phaser.GameObjects.Events.DESTROY, () => {
      suctions.delete(e);
      em.destroy();
    });
  },
  update(e, f, time, delta) {
    const T = SOUFFLEUR_TUNING;
    const p = f.player;
    const angry = e.hp < e.hpMax / 2 ? 0.7 : 1;
    const phase = e.vars.phase;
    const toPlayer = new Phaser.Math.Vector2(p.x - e.x, p.y - e.y);
    const d = toPlayer.length() || 1;
    const next = (ph: number, ms: number) => {
      e.vars.phase = ph;
      e.vars.until = time + ms;
    };
    switch (phase) {
      case PHASE.drift:
        orbit(e, f, T.orbit, e.def.speed / angry, delta);
        if (time > (e.vars.nextShot ?? 0)) {
          e.vars.nextShot = time + T.shotEvery * angry;
          const base = toPlayer.angle();
          for (let i = -1; i <= 1; i++)
            f.shoot({
              x: e.x,
              y: e.y + 6,
              dir: new Phaser.Math.Vector2(Math.cos(base + i * 0.25), Math.sin(base + i * 0.25)),
              speed: 95,
              glow: BURST.color,
            });
        }
        if (time > e.vars.until!) {
          next(PHASE.inhaleWarn, T.warnMs);
          e.setVelocity(0, 0);
          f.telegraph({ x: e.x, y: e.y + 20, r: T.reach * 0.6 }, T.warnMs, BURST.color);
          e.play("souffleur-inhale");
          e.anims.timeScale = 0.4;
        }
        return true;
      case PHASE.inhaleWarn:
        e.setVelocity(0, 0);
        if (time > e.vars.until!) {
          next(PHASE.inhale, T.inhaleMs);
          e.anims.timeScale = 1;
          f.shake(T.inhaleMs, 0.002);
        }
        return true;
      case PHASE.inhale: {
        e.setVelocity(0, 0);
        if (d < T.reach) {
          // the pull grows as Constantine gets closer
          const k = T.pull * (1.2 - (d / T.reach) * 0.6);
          f.pushPlayer((-toPlayer.x / d) * k, (-toPlayer.y / d) * k);
          if (d < T.bite) f.hurtPlayer(1, e);
        }
        const a = Math.random() * Math.PI * 2;
        suctions.get(e)?.explode(2, e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 70);
        if (time > e.vars.until!) {
          next(PHASE.blowWarn, T.warnMs);
          e.vars.dirA = toPlayer.angle();
          e.anims.stop();
          e.setFrame(SOUFFLEUR.blow);
          const dir = new Phaser.Math.Vector2(Math.cos(e.vars.dirA), Math.sin(e.vars.dirA));
          f.telegraph(
            {
              x: e.x,
              y: e.y + 10,
              x2: e.x + dir.x * T.blowRange,
              y2: e.y + 10 + dir.y * T.blowRange,
              w: 48,
            },
            T.warnMs,
            BURST.color,
          );
        }
        return true;
      }
      case PHASE.blowWarn:
        e.setVelocity(0, 0);
        if (time > e.vars.until!) {
          next(PHASE.blow, T.blowMs);
          e.play("souffleur-blow");
          e.vars.blowHit = 0;
          f.shake(260, 0.008);
          const dir = new Phaser.Math.Vector2(Math.cos(e.vars.dirA!), Math.sin(e.vars.dirA!));
          for (let i = 1; i <= 5; i++)
            f.fx.puffs.explode(3, e.x + dir.x * i * 28, e.y + dir.y * i * 28);
          f.flash(e.x + dir.x * 40, e.y + dir.y * 40, 0xf0ffff, 160, 1.6, 400);
        }
        return true;
      case PHASE.blow: {
        e.setVelocity(0, 0);
        const dir = new Phaser.Math.Vector2(Math.cos(e.vars.dirA!), Math.sin(e.vars.dirA!));
        const off = Math.abs(Phaser.Math.Angle.Wrap(toPlayer.angle() - e.vars.dirA!));
        if (off < T.blowCone && d < T.blowRange + 40) {
          f.pushPlayer(dir.x * T.blowSpeed, dir.y * T.blowSpeed);
          if (!e.vars.blowHit && d < T.blowRange) {
            e.vars.blowHit = 1;
            f.hurtPlayer(1, e);
          }
        }
        // its own Pouffeurs ride the gust
        for (const o of f.enemies())
          if (o !== e && !o.def.rank && dist(o, e) < T.blowRange) {
            o.knock.copy(dir).scale(T.blowSpeed * 0.6);
            o.knockUntil = time + 120;
          }
        if (time > e.vars.until!) {
          next(PHASE.drift, T.driftMs * angry);
          e.play("souffleur-float");
        }
        return true;
      }
    }
    return true;
  },
};

// -----------------------------------------------------------------------------
// La Bulle-Mère (champion, waves 10 and 20)
// -----------------------------------------------------------------------------

const bulleMere: EnemyDef = {
  name: "La Bulle-Mère",
  fiche:
    "Elle pond des Pouffeurs et se cache dans le brouillard : suis son ombre ! Ne tire pas dans un tas de petits.",
  texture: "bulle-mere",
  anim: "bulle-mere-move",
  rank: "champion",
  hp: 80,
  speed: 24,
  target: "seed",
  body: [56, 26, 20, 62],
  shadow: [72, 38],
  light: [0xc8e05a, 120, 0.9],
  sap: 12,
  eclat: 5,
  knock: 0,
  bite: 2,
  setup(e, f) {
    const now = f.time.now;
    e.vars.nextLay = now + 2000;
    e.vars.spiralA = 0;
    e.vars.nextShot = now + 1500;
    e.vars.nextFog = now + 9000;
    e.once(Phaser.GameObjects.Events.DESTROY, () => endFog(f, e, false));
  },
  update(e, f, time, delta) {
    const T = BULLE_TUNING;
    const angry = e.hp < e.hpMax / 2 ? 0.7 : 1;
    if (time < (e.vars.busyUntil ?? 0)) e.setVelocity(0, 0);
    else orbit(e, f, T.orbit, e.def.speed / angry, delta);

    // Ponte: Pouffeurs squeezed out of her underside, all the time
    if (time > e.vars.nextLay!) {
      e.vars.nextLay = time + T.layEvery * angry;
      const brood = f.enemies().filter((o) => o.vars.brood).length;
      if (brood < T.broodMax) {
        e.vars.busyUntil = time + 420;
        if (!e.vars.fogged) e.play("bulle-mere-lay").chain("bulle-mere-move");
        f.time.delayedCall(300, () => {
          if (!e.active) return;
          for (const side of [-1, 1]) {
            const chick = f.addEnemy("pouffeur", e.x + side * 14, e.y + 34, { rise: true });
            chick.vars.brood = 1;
            f.glowFor(chick, 0xf0a0ff, 16, 0.35);
          }
          f.fx.puffs.explode(6, e.x, e.y + 34);
        });
      }
    }

    // a slow spiral of gas bubbles, on and off: even hidden, it gives her away
    const cycle = time % (T.spiralOn + T.spiralOff) < T.spiralOn;
    if (cycle && time > e.vars.nextShot!) {
      e.vars.nextShot = time + T.spiralEvery * angry;
      e.vars.spiralA = (e.vars.spiralA ?? 0) + 0.42;
      for (const k of [0, Math.PI]) {
        const a = e.vars.spiralA + k;
        f.shoot({
          x: e.x,
          y: e.y + 4,
          dir: new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)),
          speed: 72,
          glow: 0xf050f8,
        });
      }
    }

    // Grand Brouillard: a roar, then she fades out; only her shadow shows where she is
    if (!e.vars.fogged && !e.vars.fogWarn && time > e.vars.nextFog!) {
      e.vars.fogWarn = 1;
      e.vars.busyUntil = time + T.warnMs;
      e.play("bulle-mere-roar");
      f.telegraph({ x: e.x, y: e.y + 38, r: 60 }, T.warnMs, 0xf050f8);
      f.banner("Grand Brouillard !", 1200);
      f.shake(T.warnMs, 0.003);
      f.time.delayedCall(T.warnMs, () => e.active && startFog(f, e));
    }
    if (e.vars.fogged && time > e.vars.fogUntil!) endFog(f, e, true);
    return true;
  },
  onHit(e, f) {
    f.fx.puffs.explode(3, e.x, e.y);
    // a seed hitting her in the mist shows her outline for a moment
    if (e.vars.fogged) {
      e.setAlpha(0.45);
      f.time.delayedCall(140, () => e.active && e.vars.fogged && e.setAlpha(BULLE_TUNING.fogAlpha));
    }
  },
  onPurify(_e, f) {
    // her brood is purified with her, a garden of little flowers
    for (const o of f.enemies())
      if (o.vars.brood) {
        o.vars.brood = 0;
        f.hitEnemy(o, 99);
      }
  },
};

const fogs = new Map<Enemy, Phaser.GameObjects.Rectangle>();

function startFog(f: Faille, e: Enemy): void {
  e.vars.fogWarn = 0;
  e.vars.fogged = 1;
  e.vars.fogUntil = f.time.now + BULLE_TUNING.fogMs;
  e.play("bulle-mere-move");
  f.scene.tweens.add({ targets: e, alpha: BULLE_TUNING.fogAlpha, duration: 500 });
  e.light?.setIntensity(0);
  f.fx.puffs.explode(20, e.x, e.y);
  // the whole plain sinks into a thick green mist (lighter in the accessible mode)
  const a = f.arena;
  const veil = f.scene.add
    .rectangle(0, 0, a.width, a.height, 0x9fb070, 1)
    .setOrigin(0)
    .setAlpha(0)
    .setDepth(8_850);
  fogs.set(e, veil);
  f.scene.tweens.add({ targets: veil, alpha: f.reduceEffects ? 0.12 : 0.26, duration: 700 });
}

function endFog(f: Faille, e: Enemy, reveal: boolean): void {
  const veil = fogs.get(e);
  fogs.delete(e);
  if (veil && !live(f)) veil.destroy();
  else if (veil)
    f.scene.tweens.add({
      targets: veil,
      alpha: 0,
      duration: 800,
      onComplete: () => veil.destroy(),
    });
  if (!reveal || !e.active) return;
  e.vars.fogged = 0;
  e.vars.nextFog = f.time.now + BULLE_TUNING.fogEvery;
  f.scene.tweens.add({ targets: e, alpha: 1, duration: 400 });
  e.light?.setIntensity(e.def.light?.[2] ?? 1);
  f.flash(e.x, e.y, 0xd8f070, 160, 1.6, 500);
}

export const GAZ: Record<GazKind, EnemyDef> = { pouffeur, brumeux, souffleur, bulleMere };
