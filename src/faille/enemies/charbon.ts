import Phaser from "phaser";
import { GRISOU_KEEP, MINE_EVENTS, MINE_RAILS, type MineRail } from "../arenas/cendres";
import type { Enemy, EnemyDef } from "../enemy";
import type { Faille, GroundZone } from "../types";
import { fan } from "./common";

// Charbon, Mines de Cendres. Les Golems de Suie, slow and very tough, charge
// and spit a soot that blinds; les Escarbilles, live embers that set fires;
// Le Wagonnet Fou rushes along the rails; Le Mineur de Cendres rekindles the
// chimneys, rains embers and plunges the mine into darkness.

export type CharbonKind = "golem" | "escarbille" | "wagonnet" | "mineur";

const GOLEM = {
  /** Charge when Constantine is this close: 1 s wind-up on a red line, then a dash. */
  chargeRange: 120,
  chargeEvery: [4500, 6500],
  windUp: 1000,
  dashSpeed: 190,
  dashMs: 600,
  /** Spits a soot cloud at Constantine in this range. */
  spitRange: 170,
  spitEvery: [4200, 6200],
  /** All the Golems together spit at most this often, so the soot stays a threat, not a fog. */
  spitGap: 3500,
} as const;

const SOOT = {
  /** A soot cloud lingers on the floor this long; walking in it blinds. */
  cloudMs: 4200,
  rx: 30,
  ry: 20,
  /** Blind for this long (scenario: 2.5 s), shorter in the accessibility mode. */
  blindMs: 2500,
  /** Thickness of the veil around Constantine, normal and softened. */
  veil: { normal: 0.94, reduced: 0.55 },
} as const;

const FIRE = {
  /** The most fires burning at once (the oldest goes out). */
  max: 26,
  escarbilleEvery: [1000, 1400],
  escarbilleMs: 2600,
} as const;

const WAGON = {
  speed: 280,
  /** Below half life (bosses speed up by a third). */
  angrySpeed: 360,
  telegraph: 1000,
  rest: 2300,
  restAngry: 1500,
  /** Where its wheels touch the rail, from the sprite centre. */
  feet: 20,
} as const;

const MINEUR = {
  /** Keeps this far from Constantine, and never walks up to the Graine. */
  keep: 85,
  seedGap: 120,
  fanEvery: 2600,
  fanEveryDark: 1700,
  rainEvery: 11_000,
  rekindleEvery: 15_000,
  grisouEvery: 24_000,
  /** Coup de grisou once its life drops under this share, then every grisouEvery. */
  grisouHp: 0.75,
  grisouMs: 6500,
  grisouReduced: 4000,
  /** Embers of the Pluie d'escarbilles, and how many hatch as Escarbilles. */
  rainDrops: 7,
  rainHatch: 2,
} as const;

const EMBER_GLOW = 0xff7a2a;

// -----------------------------------------------------------------------------
// Fires on the floor (Escarbilles, ember rain)
// -----------------------------------------------------------------------------

let fires: GroundZone[] = [];
let fireScene: Phaser.Scene | null = null;

/** A patch of fire burning Constantine and the companions who step in. */
export function addFire(f: Faille, x: number, y: number, r: number, ms: number): void {
  if (fireScene !== f.scene) {
    fireScene = f.scene;
    fires = [];
  }
  fires = fires.filter((z) => f.zones.includes(z));
  while (fires.length >= FIRE.max) f.removeZone(fires.shift()!);
  const s = f.scene.add
    .sprite(x, y - 4, "cendres-fire")
    .setScale(r / 9)
    .setDepth(y + 4)
    .setBlendMode(Phaser.BlendModes.ADD)
    .play({ key: "cendres-fire", startFrame: Phaser.Math.Between(0, 3) });
  f.glowFor(s, EMBER_GLOW, r * 1.6, 0.35);
  f.scene.tweens.add({ targets: s, scale: { from: 0.2, to: r / 9 }, duration: 200 });
  f.scene.tweens.add({ targets: s, alpha: 0, delay: ms - 500, duration: 500 });
  fires.push(
    f.addZone({ kind: "fire", x, y, rx: r, ry: r * 0.65, burn: 1, until: f.time.now + ms, obj: s }),
  );
}

// -----------------------------------------------------------------------------
// Soot: clouds on the floor and the veil that blinds Constantine
// -----------------------------------------------------------------------------

interface Soot {
  scene: Phaser.Scene;
  until: number;
  /** No Golem spits before then. */
  nextSpit: number;
  veil: Phaser.GameObjects.Image[];
}
let soot: Soot | null = null;

function sootOf(f: Faille): Soot {
  if (soot?.scene === f.scene) return soot;
  const scene = f.scene;
  // a ring of thick soot around Constantine, thinner over him so he still sees himself
  const veil = Array.from({ length: 11 }, (_, i) =>
    scene.add
      .image(0, 0, "cendres-soot", i % 2)
      .setDepth(8_950)
      .setScale(i === 0 ? 1.8 : 3.4)
      .setVisible(false),
  );
  const s: Soot = { scene, until: 0, nextSpit: 0, veil };
  soot = s;
  const tick = () => {
    const now = f.time.now;
    const p = f.player;
    for (const z of f.zones) {
      if (z.kind !== "soot") continue;
      const dx = (p.x - z.x) / z.rx;
      const dy = (p.y + 10 - z.y) / z.ry;
      if (dx * dx + dy * dy < 1) blind(f, SOOT.blindMs);
    }
    const on = now < s.until;
    const fade = Phaser.Math.Clamp((s.until - now) / 400, 0, 1);
    const a = (f.reduceEffects ? SOOT.veil.reduced : SOOT.veil.normal) * fade;
    s.veil.forEach((img, i) => {
      img.setVisible(on);
      if (!on) return;
      if (i === 0) {
        img.setPosition(p.x, p.y).setAlpha(a * 0.45);
        return;
      }
      const ang = (i / 10) * Math.PI * 2 + now * 0.0004 * (i % 2 ? 1 : -1);
      const r = 74 + Math.sin(now * 0.003 + i) * 6;
      img
        .setPosition(p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r * 0.8)
        .setRotation(now * 0.0006 * (i % 3 ? 1 : -1))
        .setAlpha(a);
    });
    if (!on && s.until) {
      s.until = 0;
      f.setStatus("aveugle", null);
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
    if (soot === s) soot = null;
  });
  return s;
}

/** Soot in the eyes: a dark veil hides the arena around Constantine. */
function blind(f: Faille, ms: number): void {
  const s = sootOf(f);
  const d = f.reduceEffects ? ms * 0.6 : ms;
  s.until = Math.max(s.until, f.time.now + d);
  f.setStatus("aveugle", "Aveuglé");
}

/** The Souffle-Vent blows the soot away within `r` of (x, y), and out of Constantine's eyes. */
export function clearSoot(f: Faille, x: number, y: number, r: number): void {
  for (const z of f.zones.slice())
    if (z.kind === "soot" && Phaser.Math.Distance.Between(z.x, z.y, x, y) < r + z.rx) {
      f.fx.puffs.explode(4, z.x, z.y);
      f.removeZone(z);
    }
  const s = sootOf(f);
  if (s.until > f.time.now && Phaser.Math.Distance.Between(f.player.x, f.player.y, x, y) < r)
    s.until = f.time.now + 1;
}

function sootCloud(f: Faille, x: number, y: number): void {
  sootOf(f);
  const c = f.scene.add
    .sprite(x, y - 6, "cendres-soot")
    .setDepth(y + 40)
    .setScale(0.6)
    .setAlpha(0.9)
    .play("cendres-soot");
  f.scene.tweens.add({ targets: c, scale: 1.5, duration: 260, ease: "Back.easeOut" });
  f.scene.tweens.add({ targets: c, alpha: 0, delay: SOOT.cloudMs - 700, duration: 700 });
  f.fx.puffs.explode(6, x, y);
  f.addZone({
    kind: "soot",
    x,
    y,
    rx: SOOT.rx,
    ry: SOOT.ry,
    until: f.time.now + SOOT.cloudMs,
    obj: c,
  });
}

/** A ball of soot lobbed from a Golem's mouth to the floor. */
function spitSoot(f: Faille, e: Enemy): void {
  if (!e.active) return;
  const p = f.player;
  const fromX = e.x + (e.flipX ? -8 : 8);
  const fromY = e.y - 10;
  const toX = p.x + Phaser.Math.Between(-10, 10);
  const toY = p.y + 10 + Phaser.Math.Between(-6, 6);
  const ball = f.scene.add.image(fromX, fromY, "cendres-soot").setScale(0.35).setDepth(9_400);
  f.scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 650,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      ball
        .setPosition(
          Phaser.Math.Linear(fromX, toX, t),
          Phaser.Math.Linear(fromY, toY, t) - Math.sin(Math.PI * t) * 30,
        )
        .setRotation(t * 4);
    },
    onComplete: () => {
      ball.destroy();
      sootCloud(f, toX, toY);
    },
  });
}

// -----------------------------------------------------------------------------
// Golem de Suie
// -----------------------------------------------------------------------------

const golem: EnemyDef = {
  name: "Golem de Suie",
  fiche: "Les Golems de Suie : lents et très résistants. Ils chargent, et leur fumée aveugle.",
  texture: "golem",
  anim: "golem-move",
  hp: 9,
  speed: 20,
  target: "seed",
  body: [22, 14, 9, 22],
  shadow: [26, 16],
  sap: 3,
  eclat: 0.3,
  knock: 60,
  setup(e, f) {
    f.glowFor(e, EMBER_GLOW, 34, 0.45);
    const now = f.time.now;
    e.vars.nextCharge = now + Phaser.Math.Between(2500, 4000);
    e.vars.nextSpit = now + Phaser.Math.Between(1500, 3500);
    e.on(
      Phaser.Animations.Events.ANIMATION_UPDATE,
      (anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) => {
        if (anim.key === "golem-spit" && frame.index === 2) spitSoot(f, e);
      },
    );
  },
  update(e, f, time) {
    const p = f.player;
    const mode = e.vars.mode ?? 0;
    if (mode === 1) {
      // winding up, then the dash along the line it showed
      e.setVelocity(0, 0);
      if (time < (e.vars.until ?? 0)) return true;
      e.vars.mode = 2;
      e.vars.until = time + GOLEM.dashMs;
      e.play("golem-dash");
      f.fx.dust.explode(6, e.x, e.y + 16);
    }
    if (mode === 1 || mode === 2) {
      if (time > (e.vars.until ?? 0)) {
        e.vars.mode = 0;
        e.play("golem-move");
        return false;
      }
      e.setVelocity((e.vars.dx ?? 0) * GOLEM.dashSpeed, (e.vars.dy ?? 0) * GOLEM.dashSpeed);
      if (time > e.nextAction) {
        e.nextAction = time + 90;
        f.fx.dust.explode(2, e.x, e.y + 16);
      }
      return true;
    }
    if (mode === 3) {
      e.setVelocity(0, 0);
      if (time < (e.vars.until ?? 0)) return true;
      e.vars.mode = 0;
    }
    const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
    if (d < GOLEM.chargeRange && time > (e.vars.nextCharge ?? 0)) {
      const dir = new Phaser.Math.Vector2(p.x - e.x, p.y - e.y).normalize();
      e.vars.mode = 1;
      e.vars.until = time + GOLEM.windUp;
      e.vars.dx = dir.x;
      e.vars.dy = dir.y;
      e.vars.nextCharge = time + Phaser.Math.Between(...GOLEM.chargeEvery);
      const reach = (GOLEM.dashSpeed * GOLEM.dashMs) / 1000;
      f.telegraph(
        { x: e.x, y: e.y + 14, x2: e.x + dir.x * reach, y2: e.y + 14 + dir.y * reach, w: 18 },
        GOLEM.windUp,
      );
      e.setFlipX(dir.x < 0);
      e.play("golem-charge");
      e.setVelocity(0, 0);
      return true;
    }
    const s = sootOf(f);
    if (
      d < GOLEM.spitRange &&
      time > (e.vars.nextSpit ?? 0) &&
      time > s.nextSpit &&
      time > s.until
    ) {
      e.vars.nextSpit = time + Phaser.Math.Between(...GOLEM.spitEvery);
      s.nextSpit = time + GOLEM.spitGap;
      e.vars.mode = 3;
      e.vars.until = time + 500;
      e.setFlipX(p.x < e.x);
      e.play("golem-spit").chain("golem-move");
      e.setVelocity(0, 0);
      return true;
    }
    if (time > e.nextAction) {
      e.nextAction = time + 1300;
      f.fx.puffs.explode(1, e.x + (e.flipX ? -8 : 8), e.y - 16);
    }
    return false;
  },
  onTouchPlayer(e, f) {
    // the dash hits harder (concepts: x1.5)
    f.hurtPlayer(e.vars.mode === 2 ? 2 : 1, e);
    return true;
  },
  onPurify(e, f) {
    f.fx.puffs.explode(10, e.x, e.y);
  },
};

// -----------------------------------------------------------------------------
// Escarbille
// -----------------------------------------------------------------------------

const escarbille: EnemyDef = {
  name: "Escarbille",
  fiche: "Les Escarbilles : des braises vivantes. Elles allument des incendies sur leur passage.",
  texture: "escarbille",
  anim: "escarbille-move",
  hp: 2,
  speed: 58,
  target: "seed",
  body: [10, 8, 7, 14],
  shadow: [12, 9],
  sap: 1,
  knock: 170,
  setup(e, f) {
    f.glowFor(e, EMBER_GLOW, 20, 0.5);
    e.vars.nextFire = f.time.now + Phaser.Math.Between(...FIRE.escarbilleEvery);
    e.vars.wobble = Math.random() * 10;
  },
  update(e, f, time) {
    // it hops in a zigzag, leaving fires behind
    e.speedScale *= 0.75 + 0.5 * Math.abs(Math.sin(time * 0.012 + (e.vars.wobble ?? 0)));
    if (time > (e.vars.nextFire ?? 0)) {
      e.vars.nextFire =
        time + Phaser.Math.Between(...FIRE.escarbilleEvery) * (e.reinforced ? 0.8 : 1);
      e.play("escarbille-spark").chain("escarbille-move");
      addFire(f, e.x, e.y + 9, 12, FIRE.escarbilleMs);
    }
    return false;
  },
  onPurify(e, f) {
    f.fx.sparks.explode(6, e.x, e.y);
  },
};

// -----------------------------------------------------------------------------
// Le Wagonnet Fou (mini-boss)
// -----------------------------------------------------------------------------

/** The rails it rides: the mine's, or two straight lines across any other room. */
function railsFor(f: Faille): MineRail[] {
  if (f.territory.id === "cendres") return MINE_RAILS;
  const b = f.arena.floor;
  return [b.top + 50, b.bottom - 40].map((y) => ({
    ax: b.left + 20,
    ay: y,
    bx: b.right - 20,
    by: y,
    horizontal: true,
  }));
}

function wagonRun(e: Enemy, f: Faille, time: number): void {
  const rails = railsFor(f);
  const p = f.player;
  const dist = (r: MineRail) => (r.horizontal ? Math.abs(p.y + 10 - r.ay) : Math.abs(p.x - r.ax));
  let nearest = rails[0]!;
  for (const r of rails) if (dist(r) < dist(nearest)) nearest = r;
  const rail = Math.random() < 0.7 ? nearest : Phaser.Utils.Array.GetRandom(rails);
  // it starts from the far end, so it rushes at Constantine and past him
  const fromA =
    Phaser.Math.Distance.Between(p.x, p.y, rail.ax, rail.ay) >
    Phaser.Math.Distance.Between(p.x, p.y, rail.bx, rail.by);
  const [sx, sy, ex, ey] = fromA
    ? [rail.ax, rail.ay, rail.bx, rail.by]
    : [rail.bx, rail.by, rail.ax, rail.ay];
  e.vars.ex = ex;
  e.vars.ey = ey;
  const dir = new Phaser.Math.Vector2(ex - sx, ey - sy).normalize();
  e.vars.dx = dir.x;
  e.vars.dy = dir.y;
  e.vars.phase = 1;
  e.vars.until = time + WAGON.telegraph;
  e.setPosition(sx, sy - WAGON.feet);
  (e.body as Phaser.Physics.Arcade.Body).reset(sx, sy - WAGON.feet);
  e.setAlpha(0).setVelocity(0, 0);
  f.scene.tweens.add({ targets: e, alpha: 1, duration: 220 });
  f.fx.puffs.explode(8, sx, sy - 6);
  e.invulnerable = false;
  const travel = (Phaser.Math.Distance.Between(sx, sy, ex, ey) / wagonSpeed(e)) * 1000;
  f.telegraph({ x: sx, y: sy, x2: ex, y2: ey, w: 30 }, WAGON.telegraph, 0xff7a2a);
  f.bus.emit(MINE_EVENTS.RAIL, rail, WAGON.telegraph + travel);
  wagonLook(e);
  e.play("wagonnet-idle");
}

const wagonSpeed = (e: Enemy) =>
  (e.hp < e.hpMax / 2 ? WAGON.angrySpeed : WAGON.speed) * (e.reinforced ? 1.1 : 1);

function wagonLook(e: Enemy): void {
  const dx = e.vars.dx ?? 1;
  const dy = e.vars.dy ?? 0;
  if (Math.abs(dy) > 0.5) {
    e.setFlipX(false).play(dy > 0 ? "wagonnet-front" : "wagonnet-back", true);
  } else e.setFlipX(dx < 0);
}

const wagonnet: EnemyDef = {
  name: "Le Wagonnet Fou",
  fiche: "Le Wagonnet Fou fonce sur les rails. Ils s'allument juste avant son passage !",
  texture: "wagonnet",
  anim: "wagonnet-idle",
  rank: "mini",
  hp: 28,
  speed: 0,
  target: "seed",
  body: [34, 14, 7, 30],
  shadow: [40, 20],
  light: [0xffb050, 90, 1.2],
  sap: 6,
  eclat: 3,
  knock: 0,
  bite: 0,
  contact: 1,
  setup(e, f) {
    (e.body as Phaser.Physics.Arcade.Body).setImmovable(true);
    e.setPushable(false);
    e.vars.phase = 0;
    e.vars.until = f.time.now + 1200;
  },
  update(e, f, time) {
    const phase = e.vars.phase ?? 0;
    if (phase === 0) {
      // resting at the end of a run: steaming, spitting embers, open to seeds
      e.setVelocity(0, 0);
      if (time > e.nextAction && time < (e.vars.until ?? 0) - 600) {
        e.nextAction = time + 1400;
        const p = f.player;
        fan(f, e, p.x, p.y, e.reinforced ? 5 : 3, 0.7, 90);
      }
      if (time > (e.vars.until ?? 0)) {
        // it dives into the tunnel and comes out at the start of another rail
        e.vars.phase = 3;
        e.invulnerable = true;
        f.fx.puffs.explode(10, e.x, e.y + 10);
        f.scene.tweens.add({
          targets: e,
          alpha: 0,
          duration: 260,
          onComplete: () => e.active && wagonRun(e, f, f.time.now),
        });
      }
      return true;
    }
    if (phase === 3) {
      e.setVelocity(0, 0);
      return true;
    }
    if (phase === 1) {
      // the rail lights up; the cart rumbles at its end
      e.setVelocity(0, 0);
      e.x += Math.sin(time * 0.08) * 0.4;
      if (time < (e.vars.until ?? 0)) return true;
      e.vars.phase = 2;
      if (Math.abs(e.vars.dy ?? 0) < 0.5) e.play("wagonnet-roll");
      f.shake(200, 0.004);
    }
    // charging
    const speed = wagonSpeed(e);
    e.setVelocity((e.vars.dx ?? 0) * speed, (e.vars.dy ?? 0) * speed);
    if (time > e.nextAction) {
      e.nextAction = time + 60;
      f.fx.sparks.explode(2, e.x - (e.vars.dx ?? 0) * 14, e.y + WAGON.feet);
    }
    // monsters in the way are thrown aside
    for (const o of f.enemies()) {
      if (o === e || o.def.rank || Phaser.Math.Distance.BetweenPoints(o, e) > 28) continue;
      const side = new Phaser.Math.Vector2(-(e.vars.dy ?? 0), e.vars.dx ?? 0);
      if (side.dot(new Phaser.Math.Vector2(o.x - e.x, o.y - e.y)) < 0) side.negate();
      o.knock.copy(side.scale(260));
      o.knockUntil = time + 200;
    }
    const left =
      (e.vars.ex! - e.x) * (e.vars.dx ?? 0) + (e.vars.ey! - (e.y + WAGON.feet)) * (e.vars.dy ?? 0);
    const blocked = (e.body as Phaser.Physics.Arcade.Body).blocked;
    if (left <= 4 || blocked.left || blocked.right || blocked.up || blocked.down) {
      e.vars.phase = 0;
      e.vars.until = time + (e.hp < e.hpMax / 2 ? WAGON.restAngry : WAGON.rest);
      e.nextAction = time + 300;
      e.setVelocity(0, 0);
      e.setFlipX((e.vars.dx ?? 0) < 0);
      e.play("wagonnet-idle");
      f.fx.sparks.explode(10, e.x, e.y + WAGON.feet);
      f.shake(120, 0.003);
    }
    return true;
  },
  onTouchPlayer(e, f) {
    f.hurtPlayer(e.vars.phase === 2 ? 2 : 1, e);
    return true;
  },
  onPurify(e, f) {
    f.fx.puffs.explode(14, e.x, e.y);
  },
};

// -----------------------------------------------------------------------------
// Le Mineur de Cendres (champion)
// -----------------------------------------------------------------------------

/** Embers fall from the roof where the floor glows, and light fires; some hatch as Escarbilles. */
function emberRain(f: Faille, e: Enemy): void {
  const p = f.player;
  const s = f.lightSeed;
  const b = f.arena.floor;
  const spots: [number, number][] = [[p.x, p.y + 10]];
  for (let i = 1; i < MINEUR.rainDrops; i++) {
    const near = i % 2 ? p : s;
    spots.push([
      Phaser.Math.Clamp(near.x + Phaser.Math.Between(-90, 90), b.left + 12, b.right - 12),
      Phaser.Math.Clamp(near.y + 20 + Phaser.Math.Between(-60, 60), b.top + 12, b.bottom - 8),
    ]);
  }
  spots.forEach(([x, y], i) => {
    f.telegraph({ x, y, r: 16 }, 1000, 0xff7a2a);
    const ember = f.scene.add
      .sprite(x, y - 220, "cendres-ember")
      .play("cendres-ember")
      .setScale(1.5)
      .setDepth(9_400)
      .setBlendMode(Phaser.BlendModes.ADD);
    f.glowFor(ember, EMBER_GLOW, 18, 0.5);
    f.scene.tweens.add({
      targets: ember,
      y,
      duration: 1000,
      ease: "Quad.easeIn",
      onComplete: () => {
        ember.destroy();
        f.fx.sparks.explode(5, x, y);
        addFire(f, x, y, 15, 3600);
        if (Phaser.Math.Distance.Between(x, y, p.x, p.y + 10) < 18) f.hurtPlayer(1, { x, y });
        if (i > 0 && i <= MINEUR.rainHatch && e.active && f.enemies().length < 30)
          f.addEnemy("escarbille", x, y - 8, { rise: true });
      },
    });
  });
}

const mineur: EnemyDef = {
  name: "Le Mineur de Cendres",
  fiche:
    "Le Mineur de Cendres rallume les cheminées, fait pleuvoir les braises et éteint les lampes.",
  texture: "mineur",
  anim: "mineur-walk",
  rank: "champion",
  hp: 80,
  speed: 26,
  target: "player",
  body: [30, 14, 17, 47],
  shadow: [46, 28],
  sap: 12,
  eclat: 5,
  knock: 0,
  bite: 2,
  contact: 1,
  setup(e, f) {
    const now = f.time.now;
    e.vars.nextRain = now + 6000;
    e.vars.nextRekindle = now + 9000;
    e.vars.nextGrisou = 0;
    e.nextAction = now + 2000;
    f.glowFor(e, EMBER_GLOW, 40, 0.25);
    if (f.webgl) {
      // the headlamp: a cone of light where it looks, and the only light in the grisou
      const lamp = f.scene.lights.addConeLight(e.x, e.y, 210, 0xfff0b8, 1.2, 0, 0.5, 1);
      GRISOU_KEEP.add(lamp);
      e.setData("lamp", lamp);
      e.once(Phaser.GameObjects.Events.DESTROY, () => {
        GRISOU_KEEP.delete(lamp);
        f.scene.lights.removeLight(lamp);
      });
    }
  },
  update(e, f, time) {
    const p = f.player;
    const dark = time < (e.vars.darkUntil ?? 0);
    const lamp = e.getData("lamp") as Phaser.GameObjects.Light | undefined;
    if (lamp) {
      const a = Phaser.Math.Angle.Between(e.x, e.y - 26, p.x, p.y);
      lamp.setPosition(e.x, e.y - 26).setConeRotation(a);
      lamp.setRadius(dark ? 300 : 210).setIntensity(dark ? 2.6 : 1.2);
    }
    if (time < (e.vars.busyUntil ?? 0)) {
      e.setVelocity(0, 0);
      return true;
    }
    if (time > e.nextAction) {
      const angry = e.hp < e.hpMax * MINEUR.grisouHp;
      if (angry && time > (e.vars.nextGrisou ?? 0)) {
        // Coup de grisou: the lamps sputter one second, then the mine goes dark
        const ms = f.reduceEffects ? MINEUR.grisouReduced : MINEUR.grisouMs;
        e.vars.nextGrisou = time + MINEUR.grisouEvery;
        e.vars.darkUntil = time + 1000 + ms;
        e.vars.busyUntil = time + 1100;
        e.nextAction = time + 1600;
        e.play("mineur-roar").chain("mineur-walk");
        f.banner("Coup de grisou !", 1400);
        f.shake(500, 0.004);
        f.bus.emit(MINE_EVENTS.GRISOU, 1000, ms);
      } else if (time > (e.vars.nextRekindle ?? 0)) {
        e.vars.nextRekindle = time + MINEUR.rekindleEvery;
        e.vars.busyUntil = time + 1000;
        e.nextAction = time + 1800;
        e.play("mineur-roar").chain("mineur-walk");
        f.banner("Rallumage !", 1200);
        f.bus.emit(MINE_EVENTS.REKINDLE);
      } else if (time > (e.vars.nextRain ?? 0)) {
        e.vars.nextRain = time + MINEUR.rainEvery;
        e.vars.busyUntil = time + 900;
        e.nextAction = time + 2000;
        e.play("mineur-swing").chain("mineur-walk");
        f.time.delayedCall(450, () => {
          if (!e.active) return;
          f.shake(250, 0.006);
          f.fx.sparks.explode(12, e.x + (e.flipX ? -24 : 24), e.y + 20);
          f.banner("Pluie d'escarbilles !", 1100);
          emberRain(f, e);
        });
      } else {
        // a fan of five embers at Constantine, after a wind-up
        e.vars.busyUntil = time + 750;
        e.nextAction = time + (dark ? MINEUR.fanEveryDark : MINEUR.fanEvery);
        e.setFlipX(p.x < e.x);
        e.play("mineur-swing").chain("mineur-walk");
        const tx = p.x;
        const ty = p.y;
        f.telegraph({ x: e.x, y: e.y + 10, x2: tx, y2: ty + 10, w: 10 }, 500, 0xff7a2a);
        f.time.delayedCall(500, () => {
          if (!e.active) return;
          const base = Math.atan2(ty - e.y, tx - e.x);
          for (let i = 0; i < 5; i++) {
            const a = base + (i / 4 - 0.5) * 0.9;
            f.shoot({
              x: e.x + Math.cos(base) * 20,
              y: e.y,
              dir: new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)),
              speed: 100,
              texture: "cendres-ember",
              anim: "cendres-ember",
              glow: EMBER_GLOW,
              radius: 4,
            });
          }
        });
      }
      return true;
    }
    // stalk Constantine at a distance, away from the Graine
    const to = new Phaser.Math.Vector2(p.x - e.x, p.y - e.y);
    const d = to.length() || 1;
    to.scale(1 / d);
    if (d < MINEUR.keep) to.negate();
    const s = f.lightSeed;
    const ds = Phaser.Math.Distance.Between(e.x, e.y, s.x, s.y);
    if (ds < MINEUR.seedGap)
      to.add(new Phaser.Math.Vector2(e.x - s.x, e.y - s.y).normalize().scale(1.5)).normalize();
    const near = Math.abs(d - MINEUR.keep) < 12 && ds >= MINEUR.seedGap;
    const speed = near ? 0 : e.def.speed * e.speedScale * (e.hp < e.hpMax / 2 ? 1.35 : 1);
    e.setVelocity(to.x * speed, to.y * speed);
    e.setFlipX(p.x < e.x);
    if (e.anims.currentAnim?.key === "mineur-walk" || !e.anims.isPlaying)
      e.play("mineur-walk", true);
    return true;
  },
  onPurify(e, f) {
    // the lamps come back as he is purified
    f.bus.emit(MINE_EVENTS.LIGHTS);
    f.fx.puffs.explode(20, e.x, e.y);
  },
};

export const CHARBON: Record<CharbonKind, EnemyDef> = { golem, escarbille, wagonnet, mineur };
