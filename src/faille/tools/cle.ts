import Phaser from "phaser";
import { lit } from "../../fx/render";
import type { Enemy } from "../enemy";
import type { AnimDef, Defence, Faille, ToolDef } from "../types";

// Clé des Fées (arm 2): the fairy key opens the ground and an ivy turret grows
// out of it, spitting thorns at the nearest enemy. It is a Defence: the
// Rouilleux go for it, and enemy shots hurt it. It wilts when its time is up
// or its life runs out.

// Frame indexes in cle-turret.png (scripts/sprites/brumes.mjs)
const FRAME = { grow: 0, idle: 4, shoot: 6, wilt: 7 } as const;

export const CLE_ANIMS: AnimDef[] = [
  ["cle-grow", "cle-turret", [0, 1, 2, 3], 8, 0],
  ["cle-idle", "cle-turret", [4, 5], 2, -1],
  ["cle-wilt", "cle-turret", [7, 8, 9], 5, 0],
  ["cle-thorn", "cle-thorn", [0, 1], 12, -1],
];

/** Turret: life (hits), lifetime, fire rate, range, thorn speed and damage, how far it is planted. */
const TURRET = {
  hp: 6,
  lifeMs: 19_000,
  every: 600,
  range: 130,
  thornSpeed: 240,
  thornMs: 700,
  damage: 1,
  reach: 120,
  max: 1,
};

interface Turret extends Defence {
  sprite: Phaser.GameObjects.Sprite;
  roots: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  hp: number;
  until: number;
  nextShot: number;
  dying: boolean;
}

interface Thorn {
  img: Phaser.GameObjects.Sprite;
  v: Phaser.Math.Vector2;
  until: number;
}

let turrets: Turret[] = [];
let thorns: Thorn[] = [];

function wilt(f: Faille, t: Turret): void {
  if (t.dying) return;
  t.dying = true;
  t.sprite.play("cle-wilt");
  f.fx.leaves.explode(8, t.sprite.x, t.sprite.y - 16);
  f.scene.tweens.add({
    targets: [t.sprite, t.roots, t.shadow],
    alpha: 0,
    delay: 700,
    duration: 500,
    onComplete: () => {
      t.sprite.destroy();
      t.roots.destroy();
      t.shadow.destroy();
    },
  });
  turrets = turrets.filter((o) => o !== t);
}

function plant(f: Faille, x: number, y: number): void {
  const scene = f.scene;
  const roots = lit(scene.add.image(x, y, "cle-roots").setDepth(1.6).setScale(0.3).setAlpha(0.9));
  scene.tweens.add({ targets: roots, scale: 1, duration: 400, ease: "Back.easeOut" });
  const shadow = scene.add.image(x, y, "blob-shadow").setScale(0.6, 0.4).setDepth(3);
  const sprite = lit(scene.add.sprite(x, y, "cle-turret", FRAME.grow).setOrigin(0.5, 44 / 48));
  sprite.setDepth(y).play("cle-grow").chain("cle-idle");
  f.glowFor(sprite, 0x4fd16b, 18, 0.25);
  const t: Turret = {
    sprite,
    roots,
    shadow,
    x,
    // enemy shots and the Rouilleux aim at its trunk, not its roots
    y: y - 14,
    hp: TURRET.hp,
    until: f.time.now + TURRET.lifeMs,
    nextShot: f.time.now + 500,
    dying: false,
    get alive() {
      return !this.dying;
    },
    hurt(dmg) {
      if (this.dying) return;
      this.hp -= dmg;
      sprite.setTint(0xff3e68);
      f.time.delayedCall(90, () => sprite.active && sprite.clearTint());
      f.fx.leaves.explode(3, x, y - 16);
      if (this.hp <= 0) wilt(f, this);
    },
  };
  turrets.push(t);
  f.addDefence(t);
  f.fx.leaves.explode(12, x, y - 6);
  f.fx.dust.explode(6, x, y);
  f.flash(x, y - 10, 0xa6f57e, 110, 1.6, 500);
}

function shoot(f: Faille, t: Turret, target: Enemy): void {
  const x = t.sprite.x;
  const y = t.sprite.y - 30;
  const v = new Phaser.Math.Vector2(target.x - x, target.y - y).normalize();
  t.sprite.anims.stop();
  t.sprite.setFrame(FRAME.shoot).setFlipX(v.x < 0);
  f.time.delayedCall(140, () => t.sprite.active && !t.dying && t.sprite.play("cle-idle"));
  let thorn = thorns.find((o) => !o.img.active);
  if (!thorn) {
    thorn = {
      img: f.scene.add.sprite(x, y, "cle-thorn"),
      v: new Phaser.Math.Vector2(),
      until: 0,
    };
    thorns.push(thorn);
  }
  thorn.img.setActive(true).setVisible(true).setPosition(x, y).setRotation(v.angle());
  thorn.img.play("cle-thorn").setDepth(9_400);
  thorn.v.copy(v).scale(TURRET.thornSpeed);
  thorn.until = f.time.now + TURRET.thornMs;
}

export const CLE: ToolDef = {
  id: "cle",
  name: "Clé des Fées",
  cooldown: 14_000,
  start() {
    turrets = [];
    thorns = [];
  },
  use(f, point) {
    const p = f.player;
    // planted under the cursor, within reach; else at Constantine's feet
    const to = new Phaser.Math.Vector2(point.x - p.x, point.y - p.y);
    if (to.length() > TURRET.reach) to.setLength(TURRET.reach);
    let x = p.x + to.x;
    let y = p.y + 10 + to.y;
    if (!f.arena.isOpen(x, y)) {
      x = p.x;
      y = p.y + 12;
    }
    while (turrets.length >= TURRET.max) wilt(f, turrets[0]!);
    plant(f, x, y);
    return true;
  },
  update(f, time, delta) {
    // wilt() swaps the array, so this loop keeps its own copy
    for (const t of turrets) {
      if (time > t.until) {
        wilt(f, t);
        continue;
      }
      if (time < t.nextShot) continue;
      let best: Enemy | null = null;
      let bestD = TURRET.range;
      for (const e of f.enemies()) {
        const d = Phaser.Math.Distance.Between(e.x, e.y, t.x, t.y);
        if (d < bestD && !e.invulnerable) {
          best = e;
          bestD = d;
        }
      }
      if (best) {
        t.nextShot = time + TURRET.every;
        shoot(f, t, best);
      }
      // the last seconds: it starts to droop
      if (t.until - time < 2000) t.sprite.setAlpha(0.7 + 0.3 * Math.abs(Math.sin(time * 0.01)));
    }
    const dt = delta / 1000;
    for (const th of thorns) {
      if (!th.img.active) continue;
      th.img.x += th.v.x * dt;
      th.img.y += th.v.y * dt;
      const hit = f
        .enemies()
        .find((e) => Phaser.Math.Distance.Between(e.x, e.y, th.img.x, th.img.y) < 10);
      const done = time > th.until || !f.arena.isOpen(th.img.x, th.img.y + 8);
      if (hit) f.hitEnemy(hit, TURRET.damage, th.v.clone().normalize());
      if (hit || done) {
        f.fx.sparks.explode(3, th.img.x, th.img.y);
        th.img.setActive(false).setVisible(false);
      }
    }
  },
};
