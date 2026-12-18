import Phaser from "phaser";
import { lit } from "../../fx/render";
import { UI_FONT } from "../../ui";
import type { Companion } from "../companion";
import type { Enemy, EnemyDef } from "../enemy";
import type { Faille, GroundZone } from "../types";
import { ring } from "./common";

// Huile, Port Rouillé: les Rouilleux, leaking machines of the harbour. They
// shell the defences with mortars, the Pinces rouillées snatch companions,
// le Remorqueur harpoons Constantine and la Chaudière Folle boils over.
// Also the family's oil: geysers, slippery slicks and stains on the screen.

export type HuileKind = "rouilleux" | "pince" | "remorqueur" | "chaudiere";

/** Frames of the rouille-fx sheet (scripts/sprites/rouille.mjs, rouilleFx). */
export const RFX = {
  oilDrop: 0,
  waterDrop: 1,
  foam: 2,
  steam: 3,
  spark: 4,
  pebble: 5,
  shell: 6,
  harpoon: 7,
  clamp: 8,
  bubble: 9,
  glint: 10,
  weed: 11,
  pulse: 12,
} as const;

/** Frames of the rouille-splat sheet: stains on the screen, drips, Ondine's wipe. */
const SPLAT = { stains: 4, drip: 4, wipe: 6 } as const;

/** The warning colour of oil attacks (geysers, mortars). */
export const OIL_WARN = 0xffa040;

// Rouilleux mortars: reach, time between shells, blast radius, aim scatter
const MORTAR = { range: 150, every: [4200, 6200], radius: 18, scatter: 16, warn: 1000 };
// Stains on the screen: life alone and with Ondine wiping, size, max at once
const STAIN = {
  life: 4000,
  ondineLife: 1500,
  scale: [0.9, 1.45],
  reduceScale: [0.6, 0.85],
  alpha: 0.82,
  reduceAlpha: 0.45,
  /** The blurred patch around a stain, relative to its size. */
  halo: 1.7,
  max: 6,
};
// Oil left on the floor: slip time while standing in it, slick lifetime
const OIL = { slipMs: 450, slickMs: 5200 };
// Pince rouillée: how long it holds a companion, its squeeze, the drag speed
const PINCE = { hold: 5000, squeeze: 1300, drag: 24, release: 2, sight: 160 };
// Remorqueur: harpoon reach and speed, reel strength, hook time, horn ring
const HARPOON = { every: 6500, reach: 230, speed: 320, pull: 125, hold: 3500, cutDmg: 4 };
const HORN = { every: 9500, shots: 10, speed: 85 };
// Chaudière Folle: time to full pressure, vent window, geysers, salvo
const BOILER = {
  pressureMs: 6500,
  ventMs: 4000,
  geyserEvery: 5500,
  salvoEvery: 3200,
  ringShots: 12,
  steam: { rx: 46, ry: 22 },
};
/** Bosses keep this far from the Graine-Lumière (concepts: they can't reach her). */
const BOSS_KEEP_OFF = 120;

// -----------------------------------------------------------------------------
// Oil on the screen: stains that blur the view under them, drip and fade
// -----------------------------------------------------------------------------

interface Stain {
  img: Phaser.GameObjects.Image;
  mask: Phaser.GameObjects.Image | null;
  born: number;
  until: number;
  wiped: boolean;
}

class OilScreen {
  private stains: Stain[] = [];
  private maskLayer: Phaser.GameObjects.Container | null = null;
  private blur: Phaser.Filters.ParallelFilters | null = null;

  constructor(private readonly f: Faille) {
    const scene = f.scene;
    // WebGL: a second copy of the view is blurred and only shows through the
    // stains' mask, so the world under a stain is smeared
    if (f.webgl && !f.reduceEffects) {
      this.maskLayer = scene.make.container({ x: 0, y: 0 }, false).setScrollFactor(0);
      const pf = scene.cameras.main.filters.external.addParallelFilters();
      pf.top.addBlur(2, 4, 4, 2, 0xd8c0a0, 8);
      pf.top.addMask(this.maskLayer);
      pf.blend.blendMode = Phaser.BlendModes.NORMAL;
      pf.blend.amount = 1;
      pf.setActive(false);
      this.blur = pf;
    }
  }

  get count(): number {
    return this.stains.length;
  }

  /** `n` stains thrown on the screen around (sx, sy), in screen pixels. */
  splat(n: number, sx?: number, sy?: number): void {
    const scene = this.f.scene;
    // read the size now: the canvas width changes with the window (Scale EXPAND)
    const { width, height } = scene.scale;
    const reduce = this.f.reduceEffects;
    const now = scene.time.now;
    const life = this.f.hasCompanion("ondine") ? STAIN.ondineLife : STAIN.life;
    for (let i = 0; i < n; i++) {
      if (this.stains.length >= STAIN.max) this.remove(this.stains[0]!);
      const x = Phaser.Math.Clamp(
        (sx ?? width / 2) + Phaser.Math.Between(-width * 0.3, width * 0.3),
        30,
        width - 30,
      );
      const y = Phaser.Math.Clamp(
        (sy ?? height / 2) + Phaser.Math.Between(-height * 0.3, height * 0.25),
        30,
        height - 40,
      );
      const [lo, hi] = reduce ? STAIN.reduceScale : STAIN.scale;
      const s = Phaser.Math.FloatBetween(lo!, hi!);
      const frame = Phaser.Math.Between(0, SPLAT.stains - 1);
      const img = scene.add
        .image(x, y, "rouille-splat", frame)
        .setScrollFactor(0)
        .setDepth(9_700)
        .setScale(s * 1.4)
        .setAngle(Phaser.Math.Between(-20, 20))
        .setFlipX(Math.random() < 0.5)
        .setAlpha(reduce ? STAIN.reduceAlpha : STAIN.alpha);
      scene.tweens.add({ targets: img, scale: s, duration: 140, ease: "Back.easeOut" });
      // the oil slowly runs down the glass
      scene.tweens.add({
        targets: img,
        y: y + 10,
        scaleY: s * 1.12,
        duration: life,
        ease: "Sine.easeIn",
      });
      let mask: Phaser.GameObjects.Image | null = null;
      if (this.maskLayer) {
        // the blurred patch is wider than the stain itself
        mask = scene.make
          .image({ x, y, key: "rouille-splat", frame }, false)
          .setScale(s * STAIN.halo)
          .setAngle(img.angle)
          .setFlipX(img.flipX);
        this.maskLayer.add(mask);
      }
      const stain: Stain = { img, mask, born: now, until: now + life, wiped: false };
      this.stains.push(stain);
      if (!reduce && Math.random() < 0.7)
        this.drip(x + Phaser.Math.Between(-10, 10) * s, y + 12 * s, life);
    }
    this.blur?.setActive(true);
    this.f.setStatus("huile", "Vision huileuse");
  }

  private drip(x: number, y: number, life: number): void {
    const scene = this.f.scene;
    const d = scene.add
      .image(x, y, "rouille-splat", SPLAT.drip + Phaser.Math.Between(0, 1))
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(9_701)
      .setScale(1, 0.2);
    scene.tweens.add({
      targets: d,
      scaleY: Phaser.Math.FloatBetween(0.9, 1.6),
      alpha: { from: 0.9, to: 0 },
      duration: life,
      ease: "Quad.easeIn",
      onComplete: () => d.destroy(),
    });
  }

  update(time: number): void {
    const ondine = this.f.hasCompanion("ondine");
    for (const s of this.stains.slice()) {
      // Ondine catches up with stains that were there before she joined
      if (ondine) s.until = Math.min(s.until, s.born + STAIN.ondineLife);
      const left = s.until - time;
      if (ondine && !s.wiped && left < 600) this.wipe(s);
      const fade = Phaser.Math.Clamp(left / 900, 0, 1);
      s.img.setAlpha((this.f.reduceEffects ? STAIN.reduceAlpha : STAIN.alpha) * fade);
      s.mask
        ?.setAlpha(fade)
        .setPosition(s.img.x, s.img.y)
        .setScale(s.img.scaleX * STAIN.halo, s.img.scaleY * STAIN.halo);
      if (left <= 0) this.remove(s);
    }
  }

  /** Ondine's foam sweeps the stain away. */
  private wipe(s: Stain): void {
    s.wiped = true;
    const scene = this.f.scene;
    const w = scene.add
      .image(s.img.x - 40, s.img.y, "rouille-splat", SPLAT.wipe)
      .setScrollFactor(0)
      .setDepth(9_702)
      .setScale(s.img.scaleX)
      .setAlpha(0);
    scene.tweens.add({
      targets: w,
      x: s.img.x + 40,
      alpha: { from: 1, to: 0 },
      duration: 520,
      ease: "Sine.easeInOut",
      onComplete: () => w.destroy(),
    });
  }

  private remove(s: Stain): void {
    const i = this.stains.indexOf(s);
    if (i >= 0) this.stains.splice(i, 1);
    this.f.scene.tweens.killTweensOf(s.img);
    s.img.destroy();
    s.mask?.destroy();
    if (!this.stains.length) {
      this.blur?.setActive(false);
      this.f.setStatus("huile", null);
    }
  }

  destroy(): void {
    for (const s of this.stains.slice()) this.remove(s);
    this.maskLayer?.destroy();
  }
}

// One per run of the scene (the Faille object is rebuilt on every create)
const screens = new WeakMap<Faille, OilScreen>();

function oilScreen(f: Faille): OilScreen {
  let s = screens.get(f);
  if (!s) {
    const screen = new OilScreen(f);
    slipStatusUntil = 0;
    screens.set(f, screen);
    f.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => screen.destroy());
    s = screen;
  }
  return s;
}

/** Throw `n` oil stains on the screen, around a world point when given. */
export function splatScreen(f: Faille, n: number, at?: { x: number; y: number }): void {
  const cam = f.scene.cameras.main;
  oilScreen(f).splat(n, at ? at.x - cam.scrollX : undefined, at ? at.y - cam.scrollY : undefined);
}

/** Until when the "Ça glisse !" status shows. */
let slipStatusUntil = 0;

/** Each frame: stains fade (and Ondine wipes them); oil on the floor makes Constantine slide. */
export function updateOil(f: Faille, time: number): void {
  oilScreen(f).update(time);
  const p = f.player;
  for (const z of f.zones) {
    if (z.kind !== "oil") continue;
    const dx = (p.x - z.x) / z.rx;
    const dy = (p.y + 10 - z.y) / z.ry;
    if (dx * dx + dy * dy < 1) {
      f.slipPlayer(OIL.slipMs);
      if (!slipStatusUntil) f.setStatus("glisse", "Ça glisse !");
      slipStatusUntil = time + OIL.slipMs;
    }
  }
  if (slipStatusUntil && time > slipStatusUntil) {
    slipStatusUntil = 0;
    f.setStatus("glisse", null);
  }
}

/** A slippery oil slick on the floor (kind "oil"). */
export function oilSlick(f: Faille, x: number, y: number, size: number, ms = OIL.slickMs): void {
  const img = lit(
    f.scene.add
      .image(x, y, "rouille-slick")
      .setDepth(1.4)
      .setScale((size / 24) * 0.4)
      .setFlipX(Math.random() < 0.5),
  );
  f.scene.tweens.add({ targets: img, scale: size / 24, duration: 200, ease: "Back.easeOut" });
  f.scene.tweens.add({ targets: img, alpha: 0, delay: ms - 900, duration: 900 });
  f.addZone({
    kind: "oil",
    x,
    y,
    rx: size * 0.85,
    ry: size * 0.4,
    until: f.time.now + ms,
    obj: img,
  });
}

/**
 * An oil geyser: the ground bubbles for `warn` ms (marked), then a column of
 * oil bursts out, stains the screen of a Constantine standing close and leaves
 * a slick.
 */
export function oilGeyser(f: Faille, x: number, y: number, r = 24, warn = 1000): void {
  const scene = f.scene;
  f.telegraph({ x, y, r }, warn, OIL_WARN);
  const bulge = scene.add
    .sprite(x, y + 4, "rouille-geyser", 0)
    .setOrigin(0.5, 1)
    .setDepth(y);
  const bubbles = scene.time.addEvent({
    delay: 120,
    repeat: Math.floor(warn / 120) - 1,
    callback: () => f.fx.drops.explode(1, x + Phaser.Math.Between(-r / 2, r / 2), y),
  });
  scene.time.delayedCall(warn, () => {
    bubbles.remove();
    bulge.play("rouille-geyser");
    bulge.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => bulge.destroy());
    f.fx.drops.explode(10, x, y - 20);
    f.fx.puffs.explode(3, x, y - 6);
    f.flash(x, y - 10, 0xff9a40, 90, 1.2, 300);
    f.shake(90, 0.003);
    oilSlick(f, x, y, r);
    const p = f.player;
    const d = Phaser.Math.Distance.Between(x, y, p.x, p.y + 10);
    if (d < r) {
      splatScreen(f, 1 + Math.round(f.trapLevel * 2), { x, y });
      f.slipPlayer(1400);
    } else if (d < r * 2.2 && Math.random() < 0.5) splatScreen(f, 1, { x, y });
  });
}

// -----------------------------------------------------------------------------
// Shared helpers
// -----------------------------------------------------------------------------

/** Where the foot of the Graine-Lumière is. */
const seedFoot = (f: Faille) => f.arena.seedPos;

/** Bosses stop short of the Graine; true when this one must stay put. */
function keepOff(e: Enemy, f: Faille): boolean {
  const s = seedFoot(f);
  return Phaser.Math.Distance.Between(e.x, e.y + e.displayHeight / 2, s.x, s.y) < BOSS_KEEP_OFF;
}

/** A shell lobbed in an arc from (x0, y0) to the ground at (x1, y1) in `ms`. */
function lob(
  f: Faille,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ms: number,
  height: number,
  onLand: () => void,
): void {
  const scene = f.scene;
  const shell = scene.add.image(x0, y0, "rouille-fx", RFX.shell).setDepth(9_500);
  const shadow = scene.add
    .image(x0, y0 + 12, "blob-shadow")
    .setScale(0.25, 0.18)
    .setDepth(3);
  f.glowFor(shell as unknown as Phaser.GameObjects.Sprite, OIL_WARN, 12, 0.5);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: ms,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      const gx = Phaser.Math.Linear(x0, x1, t);
      const gy = Phaser.Math.Linear(y0 + 12, y1, t);
      shell.setPosition(gx, gy - 12 * (1 - t) - Math.sin(Math.PI * t) * height);
      shadow.setPosition(gx, gy);
    },
    onComplete: () => {
      shell.destroy();
      shadow.destroy();
      onLand();
    },
  });
}

/** Everything caught in a blast at (x, y): Constantine, companions, defences, the Graine. */
function blast(f: Faille, x: number, y: number, r: number, dmg = 1): void {
  const p = f.player;
  if (Phaser.Math.Distance.Between(x, y, p.x, p.y + 10) < r + 4) f.hurtPlayer(dmg, { x, y });
  for (const c of f.companions())
    if (Phaser.Math.Distance.Between(x, y, c.x, c.y + 8) < r + 4) c.hurt(dmg, f);
  for (const d of f.defences())
    if (Phaser.Math.Distance.Between(x, y, d.x, d.y) < r + 8) d.hurt(dmg);
  const s = seedFoot(f);
  if (Phaser.Math.Distance.Between(x, y, s.x, s.y) < r + 12) f.damageSeed(dmg);
}

// -----------------------------------------------------------------------------
// Rouilleux
// -----------------------------------------------------------------------------

/** The nearest defence, else the Graine: what a Rouilleux shells. */
function mortarTarget(e: Enemy, f: Faille): { x: number; y: number } {
  const ds = f.defences();
  if (!ds.length) return seedFoot(f);
  return ds.reduce((a, b) =>
    Phaser.Math.Distance.BetweenPoints(a, e) < Phaser.Math.Distance.BetweenPoints(b, e) ? a : b,
  );
}

function fireMortar(e: Enemy, f: Faille, t: { x: number; y: number }): void {
  const a = Math.random() * Math.PI * 2;
  const d = Math.random() * MORTAR.scatter;
  const x = t.x + Math.cos(a) * d;
  const y = t.y + Math.sin(a) * d * 0.7;
  f.telegraph({ x, y, r: MORTAR.radius }, MORTAR.warn, OIL_WARN);
  e.setFlipX(t.x < e.x);
  e.play("rouilleux-fire").chain("rouilleux-move");
  // the shell leaves the tube on the boom frame
  f.time.delayedCall(140, () => {
    if (!e.active) return;
    const side = e.flipX ? 1 : -1;
    f.flash(e.x + side * 10, e.y - 14, 0xffc060, 50, 1.2, 120);
    lob(f, e.x + side * 10, e.y - 14, x, y, MORTAR.warn - 140, 70, () => {
      f.fx.puffs.explode(5, x, y - 4);
      f.fx.drops.explode(5, x, y);
      f.flash(x, y, 0xff8a30, 80, 1.6, 260);
      f.shake(60, 0.002);
      blast(f, x, y, MORTAR.radius);
      if (Math.random() < 0.35) oilSlick(f, x, y, 16, 2500);
    });
  });
}

const rouilleux: EnemyDef = {
  name: "Rouilleux",
  fiche:
    "Les Rouilleux : des machines qui suintent. Ils visent les défenses en priorité, au mortier : écarte-toi du rond orange !",
  texture: "rouilleux",
  anim: "rouilleux-move",
  hp: 4,
  speed: 30,
  target: "defence",
  body: [16, 10, 8, 20],
  shadow: [22, 13],
  sap: 2,
  eclat: 0.3,
  contact: 0,
  setup(e, f) {
    e.nextAction = f.time.now + Phaser.Math.Between(1200, 2600);
    f.glowFor(e, 0xff3e68, 14, 0.35);
  },
  // drives into range of its target, then lobs mortar shells at it
  update(e, f, time) {
    if (time < (e.vars.firingUntil ?? 0)) {
      e.setVelocity(0, 0);
      return true;
    }
    const t = mortarTarget(e, f);
    if (Phaser.Math.Distance.BetweenPoints(e, t) > MORTAR.range) return false;
    e.setVelocity(0, 0);
    if (time > e.nextAction) {
      const [lo, hi] = MORTAR.every;
      e.nextAction = time + Phaser.Math.Between(lo!, hi!);
      e.vars.firingUntil = time + 450;
      fireMortar(e, f, t);
    }
    return true;
  },
  onHit(e, f) {
    f.fx.drops.explode(2, e.x, e.y);
  },
  onPurify(e, f) {
    oilSlick(f, e.x, e.y + 12, 14, 2500);
  },
};

// -----------------------------------------------------------------------------
// Pince rouillée
// -----------------------------------------------------------------------------

/** Which companion each Pince holds. */
const held = new Map<Enemy, Companion>();

function release(e: Enemy, f: Faille): void {
  const c = held.get(e);
  if (!c) return;
  held.delete(e);
  if (c.active) {
    (c.body as Phaser.Physics.Arcade.Body).moves = true;
    c.clearTint();
    f.fx.sparks.explode(6, c.x, c.y);
  }
  if (e.active) e.play("pince-move");
}

const pince: EnemyDef = {
  name: "Pince rouillée",
  fiche:
    "Les Pinces rouillées attrapent les compagnons et les traînent au loin. Tire sur la pince pour le libérer !",
  texture: "pince",
  anim: "pince-move",
  hp: 4,
  speed: 44,
  target: "player",
  body: [18, 10, 7, 18],
  shadow: [22, 11],
  sap: 2,
  eclat: 0.2,
  setup(e) {
    e.once(Phaser.GameObjects.Events.DESTROY, () => held.delete(e));
  },
  update(e, f, time) {
    const c = held.get(e);
    if (c) {
      // dragging its catch away towards the nearest side of the quay
      if (!c.active || c.out || time > (e.vars.holdUntil ?? 0)) {
        release(e, f);
        return false;
      }
      const b = f.arena.floor;
      const side = e.x < b.centerX ? -1 : 1;
      e.setVelocity(side * PINCE.drag, 0).setFlipX(side < 0);
      c.setPosition(e.x + (e.flipX ? -16 : 16), e.y - 2);
      c.setTint(0xffb0a0);
      if (time > e.nextAction) {
        e.nextAction = time + PINCE.squeeze;
        c.hurt(1, f);
        f.fx.sparks.explode(3, c.x, c.y);
      }
      e.play("pince-grab", true);
      return true;
    }
    // hunts the nearest free companion
    let prey: Companion | null = null;
    let best: number = PINCE.sight;
    const taken = new Set(held.values());
    for (const k of f.companions()) {
      if (k.out || taken.has(k)) continue;
      const d = Phaser.Math.Distance.BetweenPoints(e, k);
      if (d < best) {
        best = d;
        prey = k;
      }
    }
    if (!prey) return false;
    if (best < 16) {
      held.set(e, prey);
      (prey.body as Phaser.Physics.Arcade.Body).moves = false;
      e.vars.holdUntil = time + PINCE.hold;
      e.vars.grabHp = e.hp;
      e.nextAction = time + 400;
      e.play("pince-snap").chain("pince-grab");
      f.banner(`${prey.def.name.split(",")[0]} est attrapé !`, 1000);
      return true;
    }
    const to = new Phaser.Math.Vector2(prey.x - e.x, prey.y - e.y).normalize();
    const speed = e.def.speed * e.speedScale * 1.15;
    if (time < e.knockUntil) to.copy(e.knock);
    else to.scale(speed);
    e.setVelocity(to.x, to.y).setFlipX(to.x < 0);
    return true;
  },
  onHit(e, f) {
    f.fx.sparks.explode(2, e.x, e.y);
    // hit hard enough, the claw springs open
    if (held.has(e) && (e.vars.grabHp ?? 0) - e.hp >= PINCE.release) release(e, f);
  },
  onPurify(e, f) {
    release(e, f);
  },
};

// -----------------------------------------------------------------------------
// Le Remorqueur (mini-boss)
// -----------------------------------------------------------------------------

interface Tow {
  phase: "walk" | "aim" | "fly" | "hooked" | "reel";
  until: number;
  dir: Phaser.Math.Vector2;
  head: Phaser.Math.Vector2;
  harpoon: Phaser.GameObjects.Image;
  cable: Phaser.GameObjects.Graphics;
  hookHp: number;
}
const tows = new Map<Enemy, Tow>();

/** The winch on the bow, where the cable starts. */
const winch = (e: Enemy) => new Phaser.Math.Vector2(e.x + (e.flipX ? -24 : 24), e.y - 6);

function cutCable(e: Enemy, f: Faille, tow: Tow, by: string | null): void {
  const p = f.player;
  const w = winch(e);
  // sparks along the snapped cable
  for (let k = 1; k < 5; k++)
    f.fx.sparks.explode(
      2,
      Phaser.Math.Linear(w.x, p.x, k / 5),
      Phaser.Math.Linear(w.y, p.y, k / 5),
    );
  if (by) f.banner(`${by} coupe le câble !`, 1100);
  tow.phase = "reel";
  tow.until = f.time.now + 500;
  f.setStatus("harpon", null);
}

function drawCable(e: Enemy, f: Faille, tow: Tow): void {
  const g = tow.cable.clear();
  if (tow.phase === "walk" || tow.phase === "aim") {
    tow.harpoon.setVisible(false);
    return;
  }
  const w = winch(e);
  const end =
    tow.phase === "hooked" ? new Phaser.Math.Vector2(f.player.x, f.player.y - 2) : tow.head;
  // a taut cable when hooked, sagging otherwise
  const sag = tow.phase === "hooked" ? 2 : 10;
  const mid = new Phaser.Math.Vector2((w.x + end.x) / 2, (w.y + end.y) / 2 + sag);
  const curve = new Phaser.Curves.QuadraticBezier(w, mid, end);
  g.lineStyle(3, 0x100030, 1);
  curve.draw(g, 16);
  g.lineStyle(1, 0x9a96b0, 1);
  curve.draw(g, 16);
  tow.harpoon
    .setVisible(true)
    .setPosition(end.x, end.y)
    .setRotation(Math.atan2(end.y - w.y, end.x - w.x))
    .setDepth(end.y + 20);
  g.setDepth(Math.max(e.depth, end.y + 18));
}

/** Distance from point p to the segment a-b. */
function segDist(
  p: { x: number; y: number },
  a: Phaser.Math.Vector2,
  b: Phaser.Math.Vector2,
): number {
  const ab = b.clone().subtract(a);
  const t = Phaser.Math.Clamp(
    ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.lengthSq() || 1),
    0,
    1,
  );
  return Phaser.Math.Distance.Between(p.x, p.y, a.x + ab.x * t, a.y + ab.y * t);
}

const remorqueur: EnemyDef = {
  name: "Le Remorqueur",
  fiche:
    "Le Remorqueur harponne Constantine et le tire vers lui. Un compagnon peut couper le câble !",
  texture: "remorqueur",
  anim: "remorqueur-move",
  rank: "mini",
  hp: 24,
  speed: 24,
  target: "seed",
  body: [40, 14, 12, 46],
  shadow: [50, 27],
  sap: 6,
  eclat: 3,
  knock: 0,
  bite: 2,
  setup(e, f) {
    const tow: Tow = {
      phase: "walk",
      until: 0,
      dir: new Phaser.Math.Vector2(),
      head: new Phaser.Math.Vector2(),
      harpoon: f.scene.add.image(e.x, e.y, "rouille-fx", RFX.harpoon).setVisible(false),
      cable: f.scene.add.graphics(),
      hookHp: 0,
    };
    tows.set(e, tow);
    e.nextAction = f.time.now + 2500;
    e.vars.nextHorn = f.time.now + 5000;
    e.once(Phaser.GameObjects.Events.DESTROY, () => {
      tow.harpoon.destroy();
      tow.cable.destroy();
      tows.delete(e);
      f.setStatus("harpon", null);
    });
  },
  update(e, f, time, delta) {
    const tow = tows.get(e);
    if (!tow) return false;
    const p = f.player;
    const result = (() => {
      switch (tow.phase) {
        case "aim":
          e.setVelocity(0, 0);
          if (time < tow.until) return true;
          tow.phase = "fly";
          tow.head.copy(winch(e));
          e.play("remorqueur-fire");
          f.flash(tow.head.x, tow.head.y, 0xffe0a0, 60, 1.4, 150);
          f.shake(80, 0.003);
          return true;
        case "fly": {
          e.setVelocity(0, 0);
          tow.head.add(tow.dir.clone().scale((HARPOON.speed * delta) / 1000));
          if (Phaser.Math.Distance.Between(tow.head.x, tow.head.y, p.x, p.y + 2) < 13) {
            tow.phase = "hooked";
            tow.until = time + HARPOON.hold;
            tow.hookHp = e.hp;
            f.hurtPlayer(1, tow.head);
            f.setStatus("harpon", "Harponné !");
            f.banner("Harponné !", 900);
          } else if (Phaser.Math.Distance.BetweenPoints(tow.head, winch(e)) > HARPOON.reach) {
            tow.phase = "reel";
            tow.until = time + 400;
          }
          return true;
        }
        case "hooked": {
          e.setVelocity(0, 0);
          e.play("remorqueur-aim", true);
          const w = winch(e);
          const pull = new Phaser.Math.Vector2(w.x - p.x, w.y - p.y);
          const d = pull.length();
          pull.normalize().scale(HARPOON.pull);
          f.pushPlayer(pull.x, pull.y);
          // a companion crossing the cable (away from Constantine) cuts it
          const near = new Phaser.Math.Vector2(p.x, p.y).add(pull.clone().normalize().scale(24));
          const cutter = f.companions().find((c) => !c.out && segDist(c, w, near) < 12);
          if (cutter) cutCable(e, f, tow, cutter.def.name.split(",")[0]!);
          else if (tow.hookHp - e.hp >= HARPOON.cutDmg) cutCable(e, f, tow, "Constantine");
          else if (d < 34) {
            f.hurtPlayer(1, e);
            cutCable(e, f, tow, null);
          } else if (time > tow.until) cutCable(e, f, tow, null);
          return true;
        }
        case "reel":
          e.setVelocity(0, 0);
          tow.head.lerp(winch(e), 0.25);
          if (time > tow.until) {
            tow.phase = "walk";
            e.play("remorqueur-move");
          }
          return true;
        default: {
          if (time > e.nextAction && Phaser.Math.Distance.BetweenPoints(e, p) < HARPOON.reach) {
            // aim at Constantine: a red line marks the harpoon's path for a second
            e.nextAction = time + HARPOON.every;
            e.setFlipX(p.x < e.x);
            const w = winch(e);
            tow.dir.set(p.x - w.x, p.y - w.y).normalize();
            tow.phase = "aim";
            tow.until = time + 1000;
            f.telegraph(
              {
                x: w.x,
                y: w.y,
                x2: w.x + tow.dir.x * HARPOON.reach,
                y2: w.y + tow.dir.y * HARPOON.reach,
                w: 10,
              },
              1000,
              0xff3e68,
            );
            e.play("remorqueur-aim");
            return true;
          }
          if (time > (e.vars.nextHorn ?? 0)) {
            // the foghorn: a ring of oil around it, after a warning
            e.vars.nextHorn = time + HORN.every;
            e.vars.hornAt = time + 1000;
            f.telegraph({ x: e.x, y: e.y + 26, r: 48 }, 1000, 0xff3e68);
            e.play("remorqueur-horn");
          }
          if (e.vars.hornAt && time > e.vars.hornAt) {
            e.vars.hornAt = 0;
            ring(f, e.x, e.y, HORN.shots, HORN.speed, time * 0.001);
            f.shake(220, 0.006);
            f.fx.puffs.explode(8, e.x - 18, e.y - 30);
            e.play("remorqueur-move");
          }
          if (e.vars.hornAt) {
            e.setVelocity(0, 0);
            return true;
          }
          if (keepOff(e, f)) {
            e.setVelocity(0, 0);
            return true;
          }
          return false;
        }
      }
    })();
    drawCable(e, f, tow);
    return result;
  },
  onHit(e, f) {
    f.fx.sparks.explode(3, e.x, e.y);
  },
};

// -----------------------------------------------------------------------------
// La Chaudière Folle (champion)
// -----------------------------------------------------------------------------

interface Boiler {
  steam: GroundZone;
  gauge: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  puffs: Phaser.GameObjects.Particles.ParticleEmitter;
}
const boilers = new Map<Enemy, Boiler>();

/** The pressure dial over the boiler: it fills, then the valve opens. */
function drawGauge(e: Enemy, b: Boiler, time: number): void {
  const pressure = e.vars.pressure ?? 0;
  const venting = !e.invulnerable;
  const x = e.x;
  const y = e.y - e.displayHeight / 2 - 10;
  const g = b.gauge.clear().setDepth(9_550);
  g.fillStyle(0x100030, 0.85).fillCircle(x, y, 9);
  g.lineStyle(2, 0x3a3450, 1).strokeCircle(x, y, 9);
  const a0 = Math.PI * 0.75;
  const span = Math.PI * 1.5;
  // the red zone at the top of the scale
  g.lineStyle(2, 0xff3e68, 1);
  g.beginPath();
  g.arc(x, y, 6, a0 + span * 0.8, a0 + span, false);
  g.strokePath();
  g.lineStyle(2, venting ? 0x4fd16b : 0xffd23f, 1);
  g.beginPath();
  g.arc(x, y, 6, a0, a0 + span * Math.min(pressure, 0.8), false);
  g.strokePath();
  const a = a0 + span * pressure + (pressure > 0.85 ? Math.sin(time * 0.06) * 0.08 : 0);
  g.lineStyle(1, 0xf0ffff, 1).lineBetween(x, y, x + Math.cos(a) * 7, y + Math.sin(a) * 7);
  b.label
    .setPosition(x, y - 12)
    .setVisible(venting)
    .setAlpha(0.6 + 0.4 * Math.abs(Math.sin(time * 0.01)));
}

const chaudiere: EnemyDef = {
  name: "La Chaudière Folle",
  fiche:
    "La Chaudière Folle : sa pression monte. Elle n'est vulnérable que quand sa soupape s'ouvre. Pas de corps à corps : sa vapeur brûle !",
  texture: "chaudiere",
  anim: "chaudiere-move",
  rank: "champion",
  hp: 50,
  speed: 16,
  target: "seed",
  body: [44, 16, 18, 60],
  shadow: [58, 35],
  light: [0xff7a2a, 110, 1.1],
  sap: 12,
  eclat: 5,
  knock: 0,
  bite: 2,
  setup(e, f) {
    const scene = f.scene;
    e.invulnerable = true;
    e.vars.pressure = 0;
    e.vars.nextGeyser = f.time.now + 3000;
    e.vars.nextSalvo = f.time.now + 2000;
    // a burning cloud of steam around her feet: no fighting at close range
    const puffs = scene.add
      .particles(e.x, e.y, "rouille-fx", {
        frame: RFX.steam,
        frequency: 70,
        lifespan: { min: 600, max: 1100 },
        speedY: { min: -26, max: -10 },
        scale: { start: 0.6, end: 1.8 },
        alpha: { start: 0.45, end: 0 },
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Ellipse(0, 0, BOILER.steam.rx * 2, BOILER.steam.ry * 2),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      })
      .setDepth(e.y + 60);
    const steam = f.addZone({
      kind: "steam",
      x: e.x,
      y: e.y + 34,
      rx: BOILER.steam.rx,
      ry: BOILER.steam.ry,
      burn: 1,
    });
    const b: Boiler = {
      steam,
      puffs,
      gauge: scene.add.graphics(),
      label: scene.add
        .text(e.x, e.y, "SOUPAPE !", { ...UI_FONT, fontSize: "8px", color: "#A6F57E" })
        .setOrigin(0.5, 1)
        .setDepth(9_560),
    };
    boilers.set(e, b);
    e.once(Phaser.GameObjects.Events.DESTROY, () => {
      f.removeZone(steam);
      b.gauge.destroy();
      b.label.destroy();
      b.puffs.destroy();
      boilers.delete(e);
    });
  },
  update(e, f, time, delta) {
    const b = boilers.get(e);
    if (!b) return false;
    b.steam.x = e.x;
    b.steam.y = e.y + 34;
    b.puffs.setPosition(e.x, e.y + 30).setDepth(e.y + 60);
    drawGauge(e, b, time);
    const ventUntil = e.vars.ventUntil ?? 0;
    const p = f.player;

    if (!e.invulnerable) {
      // venting: the valve is open and the core shows, until the pressure is gone
      e.vars.pressure = Math.max(0, (ventUntil - time) / BOILER.ventMs);
      e.setVelocity(0, 0);
      if (time > ventUntil) {
        e.invulnerable = true;
        e.vars.pressure = 0;
        e.play("chaudiere-move");
      }
      return true;
    }

    // pressure builds faster once she is half purified
    const rate = e.hp < e.hpMax / 2 ? 1.35 : 1;
    e.vars.pressure = Math.min(1, (e.vars.pressure ?? 0) + (delta * rate) / BOILER.pressureMs);
    if (e.vars.pressure >= 0.85 && !e.vars.warned) {
      e.vars.warned = 1;
      f.telegraph({ x: e.x, y: e.y + 34, r: 70 }, 1000 / rate, 0xff3e68);
    }
    if (e.vars.pressure >= 1) {
      // surpression: a ring of boiling oil, and the valve blows open
      e.vars.warned = 0;
      e.invulnerable = false;
      e.vars.ventUntil = time + BOILER.ventMs;
      ring(f, e.x, e.y + 10, BOILER.ringShots, 80, time * 0.002);
      f.shake(300, 0.008);
      f.flash(e.x, e.y - 30, 0xfff0c0, 160, 2.2, 600);
      f.fx.puffs.explode(14, e.x, e.y - 36);
      e.play("chaudiere-vent");
      if (!e.vars.vented) f.banner("La soupape s'ouvre : vise la Chaudière !", 1600);
      e.vars.vented = 1;
      return true;
    }

    if (time > (e.vars.nextGeyser ?? 0)) {
      // geysers of oil burst under Constantine and around him
      e.vars.nextGeyser = time + BOILER.geyserEvery;
      e.play("chaudiere-stomp").chain("chaudiere-move");
      f.shake(160, 0.005);
      const spots = [
        [p.x, p.y + 10],
        [p.x + Phaser.Math.Between(-60, -30), p.y + 10 + Phaser.Math.Between(-30, 30)],
        [p.x + Phaser.Math.Between(30, 60), p.y + 10 + Phaser.Math.Between(-30, 30)],
      ];
      for (const [x, y] of spots) if (f.arena.isOpen(x!, y!)) oilGeyser(f, x!, y!, 22);
    }
    if (time > (e.vars.nextSalvo ?? 0)) {
      // a salvo of three boiling drops at the Graine
      e.vars.nextSalvo = time + BOILER.salvoEvery;
      const s = seedFoot(f);
      const base = Math.atan2(s.y - 10 - e.y, s.x - e.x);
      for (let k = -1; k <= 1; k++)
        f.shoot({
          x: e.x,
          y: e.y,
          dir: new Phaser.Math.Vector2(Math.cos(base + k * 0.18), Math.sin(base + k * 0.18)),
          speed: 95,
          glow: 0xff7a2a,
        });
    }
    if (keepOff(e, f)) {
      e.setVelocity(0, 0);
      return true;
    }
    return false;
  },
  onHit(e, f) {
    f.fx.drops.explode(3, e.x, e.y);
  },
};

export const HUILE: Record<HuileKind, EnemyDef> = { rouilleux, pince, remorqueur, chaudiere };
