import Phaser from "phaser";
import { lit } from "../../fx/render";
import { addTarPool } from "../../fx/shaders";
import { addLabel } from "../../ui";
import { MARSH_FX, onIslet } from "../arenas/goudron";
import type { Enemy, EnemyDef } from "../enemy";
import type { Faille, GroundZone } from "../types";

// Pétrole, Marais de Goudron: the living tar of Mazoutor's army. Visqueux
// crawl in numbers and leave sticky trails, Cracheurs spit from afar, the
// Grosse Flaque splits when struck, and the Grand Gluant drinks the puddles,
// bombs the marsh and floods it with a black tide.

export type PetroleKind = "visqueux" | "cracheur" | "grosseFlaque" | "flaquette" | "grandGluant";

// Visqueux mud: throw range, and how long a direct hit leaves Constantine englué
const MUD_RANGE = 170;
const MUD_STUCK_MS = 1400;
const TRAIL_MS = 4400;
const PUDDLE_MS = 5900;

/** Orange rim of the Pétrole shots and bombs: reads on the black marsh. */
const HOT = 0xff9a3c;

/** Cracheur de goudron: keeps its distance and spits hot tar. */
const CRACHEUR = {
  /** Backs off closer than this, strafes until `far`. */
  near: 90,
  far: 160,
  /** Spits when Constantine is within this. */
  reach: 230,
  every: [3000, 4400],
  /** From the inhale to the shot (the throat glows meanwhile). */
  windup: 320,
  shotSpeed: 105,
  /** Shots per spit on reinforced waves (wave 3). */
  fanReinforced: 3,
  /** Chance a shot leaves a tar splat where it pops. */
  splat: 0.3,
};

/** La Grosse Flaque, mini-boss of waves 5 and 15. */
const FLAQUE = {
  hp: 30,
  /** After reforming, she can be struck this long before splitting again. */
  splitCooldown: 7000,
  /** The three pieces scatter, then hurry back to the core after this. */
  regroupAfter: 6500,
  /** Damage to the core for each piece purified before it rejoins. */
  pieceDamage: 5,
  /** Life the core regains for each piece that makes it back. */
  pieceHeal: 3,
  slamEvery: 5200,
  slamRadius: 52,
  slamShots: 8,
};

/** Height of a tide patch relative to its width: the 3/4 view squashes circles. */
const TIDE_SQUASH = 0.7;

/** Le Grand Gluant, champion of waves 10 and 20. */
const GLUANT = {
  hp: 96,
  speed: 18,
  /** Below half life it hurries (concepts doc: +35 %). */
  enragedSpeed: 1.35,
  bombEvery: [4200, 3000],
  bombs: 2,
  bombRadius: 20,
  /** Flight time, also the telegraph countdown the player reads to dodge. */
  bombFlight: 1500,
  bombPuddleMs: 14_000,
  /** Absorption: drinks the tar zones in reach to heal. */
  absorbEvery: 9000,
  absorbReach: 340,
  absorbMin: 2,
  absorbHealPerZone: 3,
  absorbHealMax: 15,
  /** While gaping it takes double damage: the counter, for those who stand and shoot. */
  gapeMs: 1600,
  tideFirst: 8000,
  tideEvery: [17_000, 13_000],
  tideMs: 5200,
  /** Patches of tar the tide floods, in a ring around the player. */
  tidePatches: 5,
  /** Horizontal radius of a patch, in pixels (its warning ellipse has the same size). */
  tideRadius: 60,
  /** Ring around the player (feet) where patches land: the inner edge leaves room to dodge. */
  tideMinDist: 60,
  tideMaxDist: 160,
  /** Warning before the flood lands: time to reach an islet or leave the zone. */
  tideWarnMs: 1500,
  tideHurtEvery: 1500,
  /** Tar puddles the tide leaves behind as it recedes. */
  tideLeftovers: 2,
};

/** The trap's and the bombs' puddles, in goudron-puddle.png. */
const PUDDLE_ACTIVE = 3;

// -----------------------------------------------------------------------------
// Visqueux
// -----------------------------------------------------------------------------

const visqueux: EnemyDef = {
  name: "Visqueux",
  fiche: "Les Visqueux : des flaques de goudron vivantes. Leurs traînées collent aux pieds.",
  texture: "visqueux",
  anim: "visqueux-move",
  hp: 3,
  speed: 34,
  target: "seed",
  body: [20, 10, 6, 18],
  shadow: [24, 11],
  sap: 1,
  setup(e, f) {
    e.vars.nextThrow = f.time.now + Phaser.Math.Between(1500, 3000);
    // The glob leaves the pseudopod on the release frame of the throw
    e.on(
      Phaser.Animations.Events.ANIMATION_UPDATE,
      (anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) => {
        if (anim.key === "visqueux-throw" && frame.index === 3) releaseMud(f, e);
      },
    );
  },
  // Trails tar while it crawls; stops to lob mud at Constantine in range
  update(e, f, time) {
    if (time < (e.vars.throwingUntil ?? 0)) {
      e.setVelocity(0, 0);
      return true;
    }
    const p = f.player;
    const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
    if (time > (e.vars.nextThrow ?? 0) && d > 40 && d < MUD_RANGE && !e.frozen) {
      e.vars.nextThrow = time + Phaser.Math.Between(2600, 4200);
      e.vars.throwingUntil = time + 450; // 4 frames at 10 fps
      e.setFlipX(p.x < e.x);
      e.play("visqueux-throw").chain("visqueux-move");
      e.setVelocity(0, 0);
      return true;
    }
    if (time > e.nextAction) {
      e.nextAction = time + 380;
      dropTrail(f, e.x, e.y + 10);
    }
    return false;
  },
  onHit(e, f) {
    f.fx.drops.explode(3, e.x, e.y);
    squash(f, e);
  },
  onPurify(e, f) {
    mudBurst(f, e.x, e.y);
  },
};

/** A jelly wobble when struck. */
function squash(f: Faille, e: Enemy, k = 0.25): void {
  const sx = e.scaleX;
  const sy = e.scaleY;
  f.scene.tweens.add({
    targets: e,
    scaleX: sx * (1 + k),
    scaleY: sy * (1 - k),
    duration: 60,
    yoyo: true,
    onComplete: () => e.active && e.setScale(sx, sy),
  });
}

// -----------------------------------------------------------------------------
// Cracheur de goudron
// -----------------------------------------------------------------------------

const cracheur: EnemyDef = {
  name: "Cracheur de goudron",
  fiche:
    "Les Cracheurs : ils gardent leurs distances et crachent du goudron brûlant. Fonce-leur dessus !",
  texture: "cracheur",
  anim: "cracheur-move",
  hp: 4,
  speed: 30,
  target: "player",
  body: [14, 8, 9, 21],
  shadow: [20, 13],
  sap: 1,
  contact: 1,
  setup(e, f) {
    e.vars.nextSpit = f.time.now + Phaser.Math.Between(1400, 2600);
    // the hot glow of its throat gives it away in the dark
    f.glowFor(e, HOT, 14, 0.25);
    e.vars.strafe = Math.random() < 0.5 ? 1 : -1;
  },
  update(e, f, time) {
    if (time < (e.vars.spitUntil ?? 0)) {
      e.setVelocity(0, 0);
      return true;
    }
    const p = f.player;
    const to = new Phaser.Math.Vector2(p.x - e.x, p.y - e.y);
    const d = to.length() || 1;
    const dazzled = time < e.dazzledUntil;
    if (time > (e.vars.nextSpit ?? 0) && d < CRACHEUR.reach && !dazzled) {
      const [a, b] = CRACHEUR.every;
      e.vars.nextSpit = time + Phaser.Math.Between(a!, b!);
      e.vars.spitUntil = time + 520;
      e.setFlipX(p.x < e.x);
      e.play("cracheur-spit").chain("cracheur-move");
      f.time.delayedCall(CRACHEUR.windup, () => spit(f, e));
      e.setVelocity(0, 0);
      return true;
    }
    if (dazzled) return false;
    // keep its distance: back off, then circle Constantine
    const speed = e.def.speed * e.speedScale;
    to.scale(1 / d);
    if (d < CRACHEUR.near) to.negate().scale(speed);
    else if (d < CRACHEUR.far) {
      if (time - e.bumpedAt < 50) e.vars.strafe = -(e.vars.strafe ?? 1);
      to.set(-to.y * (e.vars.strafe ?? 1), to.x * (e.vars.strafe ?? 1)).scale(speed * 0.7);
    } else return false;
    if (time < e.knockUntil) to.copy(e.knock);
    e.setVelocity(to.x, to.y);
    e.setFlipX(p.x < e.x);
    return true;
  },
  onHit(e, f) {
    f.fx.drops.explode(2, e.x, e.y);
    squash(f, e, 0.18);
  },
  onPurify(e, f) {
    f.fx.drops.explode(6, e.x, e.y);
  },
};

function spit(f: Faille, e: Enemy): void {
  if (!e.active) return;
  const side = e.flipX ? -1 : 1;
  const x = e.x + side * 10;
  const y = e.y - 8;
  const p = f.player;
  const base = Math.atan2(p.y + 4 - y, p.x - x);
  const n = e.reinforced ? CRACHEUR.fanReinforced : 1;
  for (let i = 0; i < n; i++) {
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * 0.5 : 0);
    tarShot(f, x, y, a, CRACHEUR.shotSpeed);
  }
  f.flash(x, y, HOT, 50, 1.2, 160);
  f.fx.drops.explode(2, x, y);
}

/** A dark tar glob with a hot rim; may leave a splat where it pops. */
function tarShot(f: Faille, x: number, y: number, angle: number, speed: number): void {
  f.shoot({
    x,
    y,
    dir: new Phaser.Math.Vector2(Math.cos(angle), Math.sin(angle)),
    speed,
    texture: "tar-shot",
    anim: "tar-shot",
    glow: HOT,
    radius: 4,
    onPop: (px, py) => {
      if (Math.random() < CRACHEUR.splat) dropTrail(f, px, py + 6);
    },
  });
}

// -----------------------------------------------------------------------------
// La Grosse Flaque and its pieces
// -----------------------------------------------------------------------------

/** Each piece remembers the Grosse Flaque it came from. */
const cores = new WeakMap<Enemy, Enemy>();

const grosseFlaque: EnemyDef = {
  name: "La Grosse Flaque",
  fiche:
    "La Grosse Flaque : touchée, elle se divise en trois. Purifie les petites avant qu'elles ne se rassemblent !",
  texture: "grosse-flaque",
  anim: "grosse-flaque-move",
  rank: "mini",
  hp: FLAQUE.hp,
  speed: 20,
  target: "seed",
  body: [44, 14, 10, 30],
  shadow: [56, 20],
  sap: 6,
  eclat: 3,
  bite: 2,
  setup(e, f) {
    e.vars.nextSplit = 0;
    e.vars.nextSlam = f.time.now + 3000;
  },
  update(e, f, time) {
    if (e.vars.split) {
      e.setVelocity(0, 0);
      return true;
    }
    if (e.vars.slamAt) {
      e.setVelocity(0, 0);
      if (time >= e.vars.slamAt) slam(f, e);
      return true;
    }
    if (time > (e.vars.nextSlam ?? 0) && Phaser.Math.Distance.BetweenPoints(e, f.player) < 170) {
      // the strong attack: a heavy slam, announced one second ahead
      e.vars.slamAt = time + 1000;
      f.telegraph({ x: e.x, y: e.y + 16, r: FLAQUE.slamRadius }, 1000);
      e.play("grosse-flaque-hit");
      return true;
    }
    if (time > e.nextAction) {
      e.nextAction = time + 520;
      dropTrail(f, e.x, e.y + 18, 1.6);
    }
    return false;
  },
  onHit(e, f) {
    f.fx.drops.explode(4, e.x, e.y);
    if (e.vars.split || e.hp <= 0) return;
    if (f.time.now > (e.vars.nextSplit ?? 0)) split(f, e);
    else e.play("grosse-flaque-hit").chain("grosse-flaque-move");
  },
  onPurify(e, f) {
    for (let i = 0; i < 6; i++) mudBurst(f, e.x, e.y);
  },
};

function slam(f: Faille, e: Enemy): void {
  e.vars.slamAt = 0;
  e.vars.nextSlam = f.time.now + FLAQUE.slamEvery;
  const y = e.y + 16;
  f.shake(220, 0.007);
  f.flash(e.x, y, HOT, 120, 1.6, 400);
  f.fx.drops.explode(14, e.x, y);
  for (let i = 0; i < FLAQUE.slamShots; i++)
    tarShot(f, e.x, e.y + 6, (i / FLAQUE.slamShots) * Math.PI * 2 + f.time.now * 0.001, 90);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.random();
    dropTrail(f, e.x + Math.cos(a) * 34, y + Math.sin(a) * 16, 1.4);
  }
  if (Phaser.Math.Distance.Between(e.x, y, f.player.x, f.player.y + 10) < FLAQUE.slamRadius)
    f.hurtPlayer(1, e);
  e.play("grosse-flaque-move");
}

/** Struck, she bursts into three pieces and sinks into a puddle until they return. */
function split(f: Faille, e: Enemy): void {
  const now = f.time.now;
  e.vars.split = 1;
  e.vars.splitAt = now;
  e.vars.pieces = 3;
  e.vars.back = 0;
  e.vars.slamAt = 0;
  e.invulnerable = true;
  (e.body as Phaser.Physics.Arcade.Body).enable = false;
  e.play("grosse-flaque-split");
  f.scene.tweens.add({
    targets: e,
    scaleY: 0.35,
    alpha: 0.6,
    delay: 250,
    duration: 300,
  });
  f.shake(160, 0.005);
  f.fx.drops.explode(12, e.x, e.y);
  // the ring closes as the pieces are due back
  f.telegraph({ x: e.x, y: e.y + 16, r: 36 }, FLAQUE.regroupAfter, 0x8f80ff);
  if (!e.vars.told) {
    e.vars.told = 1;
    f.banner("Elle se divise !\nPurifie les petites flaques avant qu'elles se rassemblent !", 2000);
  }
  const base = Math.random() * Math.PI * 2;
  for (let i = 0; i < 3; i++) {
    const a = base + (i / 3) * Math.PI * 2;
    const piece = f.addEnemy("flaquette", e.x + Math.cos(a) * 12, e.y + 10 + Math.sin(a) * 8);
    cores.set(piece, e);
    piece.vars.fleeUntil = now + 800;
    piece.vars.fleeX = Math.cos(a);
    piece.vars.fleeY = Math.sin(a) * 0.7;
    if (e.reinforced) piece.hp = piece.hpMax = Math.round(piece.hpMax * 1.5);
  }
}

/** The pieces are all gone, purified or back: the Grosse Flaque rises again. */
function reform(f: Faille, e: Enemy): void {
  if (!e.active) return;
  e.vars.split = 0;
  e.invulnerable = false;
  (e.body as Phaser.Physics.Arcade.Body).enable = true;
  e.hp = Math.min(e.hpMax, e.hp + (e.vars.back ?? 0) * FLAQUE.pieceHeal);
  e.vars.nextSplit = f.time.now + FLAQUE.splitCooldown;
  e.vars.nextSlam = f.time.now + 2000;
  f.scene.tweens.killTweensOf(e);
  f.scene.tweens.add({
    targets: e,
    scaleY: 1,
    alpha: 1,
    duration: 300,
    ease: "Back.easeOut",
  });
  e.play("grosse-flaque-move");
  f.fx.drops.explode(10, e.x, e.y);
  if (e.vars.back) f.banner("La Grosse Flaque se reforme !", 1000);
}

const flaquette: EnemyDef = {
  name: "Petite flaque",
  texture: "flaquette",
  anim: "flaquette-move",
  hp: 3,
  speed: 58,
  target: "seed",
  body: [16, 8, 8, 14],
  shadow: [18, 9],
  sap: 1,
  update(e, f, time) {
    const core = cores.get(e);
    if (!core?.active || !core.vars.split) return false;
    const to = new Phaser.Math.Vector2();
    if (time < (e.vars.fleeUntil ?? 0)) to.set(e.vars.fleeX ?? 0, e.vars.fleeY ?? 0).scale(120);
    else if (time < (core.vars.splitAt ?? 0) + FLAQUE.regroupAfter) return false;
    else {
      // hurrying back to the others
      to.set(core.x - e.x, core.y + 8 - e.y);
      if (to.length() < 14) {
        core.vars.back = (core.vars.back ?? 0) + 1;
        core.vars.pieces = (core.vars.pieces ?? 1) - 1;
        f.fx.drops.explode(5, e.x, e.y);
        e.destroy();
        if (!core.vars.pieces) reform(f, core);
        return true;
      }
      to.normalize().scale(e.def.speed * 1.4 * e.speedScale);
    }
    if (time < e.knockUntil) to.copy(e.knock);
    e.setVelocity(to.x, to.y);
    if (Math.abs(to.x) > 1) e.setFlipX(to.x < 0);
    return true;
  },
  onHit(e, f) {
    squash(f, e);
  },
  onPurify(e, f) {
    const core = cores.get(e);
    if (!core?.active || !core.vars.split) return;
    core.vars.pieces = (core.vars.pieces ?? 1) - 1;
    core.hp -= FLAQUE.pieceDamage;
    f.flash(core.x, core.y, 0xd8ffb0, 90, 1.4, 300);
    if (core.hp <= 0) {
      // the last pieces gone: the core is purified with them
      core.invulnerable = false;
      core.setScale(1).setAlpha(1);
      f.hitEnemy(core, 0);
    } else if (!core.vars.pieces) reform(f, core);
  },
};

// -----------------------------------------------------------------------------
// Le Grand Gluant
// -----------------------------------------------------------------------------

const grandGluant: EnemyDef = {
  name: "Le Grand Gluant",
  fiche:
    "Le Grand Gluant : il aspire les flaques pour guérir. Esquive ses bombes et fuis la marée noire sur les îlots !",
  texture: "grand-gluant",
  anim: "grand-gluant-move",
  rank: "champion",
  hp: GLUANT.hp,
  speed: GLUANT.speed,
  target: "player",
  body: [60, 18, 18, 70],
  shadow: [84, 40],
  sap: 12,
  eclat: 5,
  bite: 2,
  setup(e, f) {
    const now = f.time.now;
    e.vars.nextBomb = now + 2500;
    e.vars.nextAbsorb = now + 6000;
    e.vars.nextTide = now + GLUANT.tideFirst;
    // its golden eyes: the sun trapped inside
    f.glowFor(e, 0xffd23f, 34, 0.22);
  },
  update(e, f, time) {
    const enraged = e.hp < e.hpMax / 2;
    if (enraged) e.speedScale *= GLUANT.enragedSpeed;
    if (time < (e.vars.busyUntil ?? 0) || e.frozen) {
      e.setVelocity(0, 0);
      return true;
    }
    if (time > (e.vars.nextTide ?? 0) && f.territory.id === "goudron") tide(f, e, enraged);
    else if (
      time > (e.vars.nextAbsorb ?? 0) &&
      e.hp < e.hpMax * 0.9 &&
      drinkable(f, e).length >= GLUANT.absorbMin
    )
      absorb(f, e);
    else if (time > (e.vars.nextBomb ?? 0)) bombs(f, e, enraged);
    else return false;
    e.setVelocity(0, 0);
    return true;
  },
  onHit(e, f, dmg) {
    // gaping while it drinks: every seed counts twice
    if (f.time.now < (e.vars.gapeUntil ?? 0)) {
      e.hp -= dmg;
      f.fx.sparks.explode(4, e.x, e.y);
    }
    const key = e.anims.currentAnim?.key;
    if (key === "grand-gluant-move" && Math.random() < 0.3)
      e.play("grand-gluant-hurt").chain("grand-gluant-move");
  },
  onPurify(e, f) {
    for (let i = 0; i < 4; i++) mudBurst(f, e.x, e.y);
    f.screenFlash([1, 0.9, 0.5], 0.5, 900);
  },
};

/** Tar zones it can drink from where it stands. */
function drinkable(f: Faille, e: Enemy): GroundZone[] {
  return f.zones.filter(
    (z) =>
      z.kind === "tar" && Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) < GLUANT.absorbReach,
  );
}

function bombs(f: Faille, e: Enemy, enraged: boolean): void {
  const now = f.time.now;
  const [calm, angry] = GLUANT.bombEvery;
  e.vars.nextBomb = now + (enraged ? angry! : calm!);
  e.vars.busyUntil = now + 700;
  e.setFlipX(false);
  e.play("grand-gluant-throw").chain("grand-gluant-move");
  const n = GLUANT.bombs + (enraged ? 1 : 0) + (e.reinforced ? 1 : 0);
  const p = f.player;
  const b = f.arena.floor;
  f.time.delayedCall(330, () => {
    if (!e.active) return;
    for (let i = 0; i < n; i++) {
      // the first bomb on Constantine, the others around him or on the Graine
      const a = Math.random() * Math.PI * 2;
      const d = i === 0 ? 0 : Phaser.Math.Between(45, 110);
      const onSeed = i === n - 1 && n > 2;
      const o = f.objective();
      const tx = Phaser.Math.Clamp(
        (onSeed ? o.x : p.x) + Math.cos(a) * d,
        b.left + 12,
        b.right - 12,
      );
      const ty = Phaser.Math.Clamp(
        (onSeed ? o.y + 10 : p.y + 10) + Math.sin(a) * d * 0.7,
        b.top + 10,
        b.bottom - 6,
      );
      f.time.delayedCall(i * 110, () => throwBomb(f, e.x + 38, e.y - 30, tx, ty));
    }
  });
}

function throwBomb(f: Faille, fromX: number, fromY: number, tx: number, ty: number): void {
  const scene = f.scene;
  f.telegraph({ x: tx, y: ty, r: GLUANT.bombRadius }, GLUANT.bombFlight, HOT);
  const bomb = lit(
    scene.add.sprite(fromX, fromY, "gluant-bomb").play("gluant-bomb").setDepth(9_500),
  );
  f.glowFor(bomb, HOT, 16, 0.5);
  lob(f, bomb, fromX, fromY, tx, ty, 70, GLUANT.bombFlight, () => {
    bomb.destroy();
    f.shake(120, 0.005);
    f.flash(tx, ty, HOT, 90, 1.6, 300);
    f.fx.drops.explode(10, tx, ty);
    f.fx.puffs.explode(4, tx, ty - 4);
    const r = GLUANT.bombRadius * 1.1;
    if (Phaser.Math.Distance.Between(tx, ty, f.player.x, f.player.y + 10) < r)
      f.hurtPlayer(1, { x: tx, y: ty });
    for (const c of f.companions())
      if (Phaser.Math.Distance.Between(tx, ty, c.x, c.y + 8) < r) c.hurt(1, f);
    // each bomb leaves a new puddle (that it can drink later)
    tarPuddle(f, tx, ty, 1.1, GLUANT.bombPuddleMs);
  });
}

/** A sticky tar puddle: kind "tar", so the Lanterne melts it and the Gluant drinks it. */
export function tarPuddle(f: Faille, x: number, y: number, scale: number, ms: number): GroundZone {
  const s = lit(
    f.scene.add
      .sprite(x, y, "goudron-puddle", PUDDLE_ACTIVE)
      .setDepth(1.9)
      .setScale(scale * 0.3)
      .play("goudron-puddle"),
  );
  f.scene.tweens.add({
    targets: s,
    scale,
    duration: 220,
    ease: "Back.easeOut",
  });
  f.scene.tweens.add({ targets: s, alpha: 0, delay: ms - 800, duration: 800 });
  return f.addZone({
    kind: "tar",
    x,
    y,
    rx: 19 * scale,
    ry: 8 * scale,
    slow: 0.5,
    until: f.time.now + ms,
    obj: s,
  });
}

/** Absorption: it gapes, the marsh's tar crawls back into its mouth, it heals. */
function absorb(f: Faille, e: Enemy): void {
  const now = f.time.now;
  e.vars.nextAbsorb = now + GLUANT.absorbEvery;
  e.vars.busyUntil = now + 1000 + GLUANT.gapeMs * 0.6;
  e.vars.gapeUntil = now + 1000 + GLUANT.gapeMs;
  e.play("grand-gluant-absorb");
  f.time.delayedCall(1000 + GLUANT.gapeMs, () => e.active && e.play("grand-gluant-move"));
  if (!e.vars.told) {
    e.vars.told = 1;
    f.banner("Le Grand Gluant aspire les flaques !\nTire dans sa bouche ouverte !", 2000);
  }
  // purple threads show what it is about to drink
  const g = f.scene.add.graphics().setDepth(2.6).setBlendMode(Phaser.BlendModes.ADD);
  const targets = drinkable(f, e);
  f.scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 1000,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      g.clear().lineStyle(1, 0x8f80ff, 0.4 + 0.4 * Math.abs(Math.sin(t * 12)));
      for (const z of targets)
        g.lineBetween(z.x, z.y, Phaser.Math.Linear(z.x, e.x, t), Phaser.Math.Linear(z.y, e.y, t));
    },
    onComplete: () => {
      g.destroy();
      if (!e.active) return;
      let heal = 0;
      for (const z of drinkable(f, e)) {
        heal += GLUANT.absorbHealPerZone;
        // a gob of tar slides into its mouth
        const gob = f.scene.add
          .image(z.x, z.y, "goudron-fx", MARSH_FX.tarDrop)
          .setScale(2)
          .setDepth(9_400);
        f.scene.tweens.add({
          targets: gob,
          x: e.x,
          y: e.y + 2,
          scale: 0.6,
          duration: 380 + Math.random() * 200,
          ease: "Quad.easeIn",
          onComplete: () => gob.destroy(),
        });
        f.removeZone(z);
      }
      heal = Math.min(heal, GLUANT.absorbHealMax);
      if (!heal) return;
      e.hp = Math.min(e.hpMax, e.hp + heal);
      f.flash(e.x, e.y, 0x8f80ff, 140, 1.8, 500);
      floatText(f, e.x, e.y - 50, `+${heal}`, 0x8f80ff);
    },
  });
}

/** One flooded patch of the tide (ellipse, like its warning). */
interface TidePatch {
  x: number;
  y: number;
}

/** Marée noire: tar floods a few patches in a ring around the player; the islets stay dry. */
function tide(f: Faille, e: Enemy, enraged: boolean): void {
  const scene = f.scene;
  const now = f.time.now;
  const [calm, angry] = GLUANT.tideEvery;
  e.vars.nextTide = now + (enraged ? angry! : calm!);
  e.vars.nextBomb = Math.max(e.vars.nextBomb ?? 0, now + 2600);
  e.vars.busyUntil = now + GLUANT.tideWarnMs + 500;
  e.play("grand-gluant-tide").chain("grand-gluant-move");
  const patches = pickTidePatches(f);
  const rx = GLUANT.tideRadius;
  const ry = rx * TIDE_SQUASH;
  const inPatch = (px: number, py: number) =>
    patches.some((t) => ((px - t.x) / rx) ** 2 + ((py - t.y) / ry) ** 2 < 1);
  f.banner("Marée noire !\nÉvite les flaques ou réfugie-toi sur un îlot !", 1600);
  // one warning per patch, exactly where it will flood
  for (const t of patches) f.telegraph({ x: t.x, y: t.y, r: rx }, GLUANT.tideWarnMs, 0x8f80ff);
  // the islets glow green: the safe ground
  const safe = scene.add.graphics().setDepth(2.6).setBlendMode(Phaser.BlendModes.ADD);
  const islets = f.zones.filter((z) => z.kind === "islet").filter((i) => inPatch(i.x, i.y));
  const drawSafe = (a: number) => {
    safe.clear();
    for (const i of islets) {
      safe.fillStyle(0xa6f57e, a * 0.25).fillEllipse(i.x, i.y, i.rx * 2.2, i.ry * 2.4);
      safe.lineStyle(1, 0xa6f57e, a).strokeEllipse(i.x, i.y, i.rx * 2.2, i.ry * 2.4);
    }
  };
  const pulse = scene.tweens.addCounter({
    from: 0.4,
    to: 1,
    duration: 300,
    yoyo: true,
    repeat: -1,
    onUpdate: (tw) => drawSafe(tw.getValue() ?? 1),
  });

  f.time.delayedCall(GLUANT.tideWarnMs, () => {
    f.shake(400, 0.01);
    f.screenFlash([0.3, 0.15, 0.45], 0.45, 600);
    const flood = floodVisual(f, patches);
    let nextHurt = 0;
    const tick = f.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        const p = f.player;
        const feetY = p.y + 10;
        if (!inPatch(p.x, feetY) || onIslet(f, p.x, feetY)) return;
        f.slowPlayer(0.45, 150);
        if (f.time.now > nextHurt) {
          nextHurt = f.time.now + GLUANT.tideHurtEvery;
          f.hurtPlayer(1);
          f.fx.drops.explode(4, p.x, feetY);
        }
      },
    });
    f.time.delayedCall(GLUANT.tideMs, () => {
      tick.remove();
      pulse.stop();
      safe.destroy();
      flood.recede();
      // the receding tide leaves fresh puddles behind
      for (const t of patches.slice(0, GLUANT.tideLeftovers))
        tarPuddle(f, t.x, t.y, 1, GLUANT.bombPuddleMs);
    });
  });
}

/** Random patch centres in a ring around the player: close enough to matter, far enough to dodge. */
function pickTidePatches(f: Faille): TidePatch[] {
  const b = f.arena.floor;
  const r = GLUANT.tideRadius;
  const p = f.player;
  const patches: TidePatch[] = [];
  for (let tries = 0; tries < 120 && patches.length < GLUANT.tidePatches; tries++) {
    const a = Math.random() * Math.PI * 2;
    // sqrt keeps the ring evenly filled instead of crowding its inner edge
    const d = Math.sqrt(Phaser.Math.FloatBetween(GLUANT.tideMinDist ** 2, GLUANT.tideMaxDist ** 2));
    const x = p.x + Math.cos(a) * d;
    const y = p.y + 10 + Math.sin(a) * d * TIDE_SQUASH;
    if (x < b.left + r * 0.5 || x > b.right - r * 0.5) continue;
    if (y < b.top + r * 0.4 || y > b.bottom - r * 0.4) continue;
    if (!f.arena.isOpen(x, y) || onIslet(f, x, y)) continue;
    if (patches.some((t) => Phaser.Math.Distance.Between(t.x, t.y, x, y) < r * 1.6)) continue;
    patches.push({ x, y });
  }
  return patches;
}

/** The black tide over each patch: shader blobs that swell, hold, then shrink away. */
function floodVisual(f: Faille, patches: TidePatch[]): { recede(): void } {
  const scene = f.scene;
  // a little bigger than the hurt ellipse, so the blob edge fades inside the warning
  const w = GLUANT.tideRadius * 2 * 1.1;
  const h = w * TIDE_SQUASH * 1.1;
  const parts: (Phaser.GameObjects.Shader | Phaser.GameObjects.Graphics)[] = [];
  patches.forEach((t, i) => {
    let o: Phaser.GameObjects.Shader | Phaser.GameObjects.Graphics;
    if (f.webgl) o = addTarPool(scene, t.x, t.y, w, h, i * 3.7);
    else
      o = scene.add
        .graphics({ x: t.x, y: t.y })
        .fillStyle(0x130c1f, 0.85)
        .fillEllipse(0, 0, w * 0.9, h * 0.9);
    o.setDepth(1.6).setScale(0.1);
    scene.tweens.add({
      targets: o,
      scale: 1,
      duration: 500,
      delay: i * 60,
      ease: "Quad.easeOut",
    });
    parts.push(o);
  });
  // waves of drops splashing over the flood
  const splash = f.time.addEvent({
    delay: 90,
    loop: true,
    callback: () => {
      const t = Phaser.Utils.Array.GetRandom(patches);
      if (!t) return;
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random());
      const x = t.x + Math.cos(a) * d * GLUANT.tideRadius;
      const y = t.y + Math.sin(a) * d * GLUANT.tideRadius * TIDE_SQUASH;
      if (!onIslet(f, x, y)) f.fx.drops.explode(1, x, y);
    },
  });
  return {
    recede() {
      splash.remove();
      for (const o of parts)
        scene.tweens.add({
          targets: o,
          scale: 0,
          duration: 700,
          ease: "Quad.easeIn",
          onComplete: () => o.destroy(),
        });
    },
  };
}

function floatText(f: Faille, x: number, y: number, text: string, color: number): void {
  const t = addLabel(f.scene, x, y, text, { color }).setOrigin(0.5).setDepth(10_000);
  f.scene.tweens.add({
    targets: t,
    y: y - 16,
    alpha: 0,
    duration: 900,
    onComplete: () => t.destroy(),
  });
}

export const PETROLE: Record<PetroleKind, EnemyDef> = {
  visqueux,
  cracheur,
  grosseFlaque,
  flaquette,
  grandGluant,
};

// -----------------------------------------------------------------------------
// Tar and mud
// -----------------------------------------------------------------------------

/** A sticky tar streak that slows Constantine, then dries. */
export function dropTrail(f: Faille, x: number, y: number, scale = 1): void {
  const t = lit(f.scene.add.image(x, y, "tar-trail").setDepth(1).setAlpha(0.9).setScale(scale));
  f.addZone({
    kind: "tar",
    x,
    y,
    rx: 14 * scale,
    ry: 7 * scale,
    slow: 0.55,
    until: f.time.now + TRAIL_MS,
    obj: t,
  });
  f.scene.tweens.add({
    targets: t,
    alpha: 0,
    delay: TRAIL_MS - 900,
    duration: 900,
  });
}

function releaseMud(f: Faille, e: Enemy): void {
  if (!e.active) return;
  const side = e.flipX ? -1 : 1;
  const p = f.player;
  lobMud(
    f,
    e.x + side * 10,
    e.y - 3,
    p.x + Phaser.Math.Between(-8, 8),
    p.y + 10 + Phaser.Math.Between(-6, 6),
    28,
  );
}

/** A purified Visqueux bursts into mud globs that splatter all around. */
function mudBurst(f: Faille, x: number, y: number): void {
  const b = f.scene.physics.world.bounds;
  const base = Math.random() * Math.PI * 2;
  for (let i = 0; i < 4; i++) {
    const a = base + (i / 4) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.4, 0.4);
    const r = Phaser.Math.Between(26, 48);
    const tx = Phaser.Math.Clamp(x + Math.cos(a) * r, b.left + 8, b.right - 8);
    const ty = Phaser.Math.Clamp(y + 12 + Math.sin(a) * r * 0.7, b.top + 8, b.bottom - 4);
    lobMud(f, x, y - 2, tx, ty, 18);
  }
}

/**
 * Throw `obj` in an arc from a hand at (fromX, fromY) to the ground at (toX, toY),
 * with a shadow running under it, then call `land`.
 */
function lob(
  f: Faille,
  obj: Phaser.GameObjects.Sprite,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  height: number,
  ms: number,
  land: () => void,
): void {
  const scene = f.scene;
  const groundY = fromY + 14;
  const shadow = scene.add.image(fromX, groundY, "blob-shadow").setScale(0.3, 0.2).setDepth(3);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: ms,
    onUpdate: (tween) => {
      const t = tween.getValue() ?? 0;
      const gx = Phaser.Math.Linear(fromX, toX, t);
      const gy = Phaser.Math.Linear(groundY, toY, t);
      const lift = Math.sin(Math.PI * t);
      obj.setPosition(gx, gy - Phaser.Math.Linear(14, 0, t) - lift * height);
      shadow.setPosition(gx, gy).setScale(0.3 * (1 - 0.4 * lift), 0.2 * (1 - 0.4 * lift));
    },
    onComplete: () => {
      shadow.destroy();
      land();
    },
  });
}

/** Lob a mud glob in an arc from a hand at (fromX, fromY) to the ground at (toX, toY). */
export function lobMud(
  f: Faille,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  height: number,
): void {
  const glob = lit(f.scene.add.sprite(fromX, fromY, "mud-glob").play("mud-glob").setDepth(9_500));
  const dist = Phaser.Math.Distance.Between(fromX, fromY + 14, toX, toY);
  lob(f, glob, fromX, fromY, toX, toY, height, 350 + dist * 2.2, () => {
    glob.destroy();
    splatMud(f, toX, toY);
  });
}

function splatMud(f: Faille, x: number, y: number): void {
  const scene = f.scene;
  const fx = scene.add
    .sprite(x, y - 4, "mud-splat")
    .setDepth(y + 4)
    .play("mud-splat");
  fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  f.fx.drops.explode(3, x, y);

  const puddle = lit(
    scene.add
      .image(x, y, "mud-puddle")
      .setDepth(1)
      .setScale(0.4)
      .setFlipX(Math.random() < 0.5),
  );
  f.addZone({
    kind: "mud",
    x,
    y,
    rx: 14,
    ry: 6,
    slow: 0.45,
    until: f.time.now + PUDDLE_MS,
    obj: puddle,
  });
  scene.tweens.add({
    targets: puddle,
    scale: 1,
    duration: 180,
    ease: "Back.easeOut",
  });
  scene.tweens.add({
    targets: puddle,
    alpha: 0,
    delay: PUDDLE_MS - 900,
    duration: 900,
  });

  // A direct hit leaves Constantine englué for a moment
  const p = f.player;
  if (Phaser.Math.Distance.Between(x, y, p.x, p.y + 10) < 14) {
    f.slowPlayer(0.35, MUD_STUCK_MS);
    f.setStatus("englue", "Englué");
    p.setTint(0xc99a6b);
    f.time.delayedCall(MUD_STUCK_MS, () => {
      p.clearTint();
      f.setStatus("englue", null);
    });
  }
}
