import Phaser from "phaser";
import { FX } from "../../sprites";
import { GRISOU_KEEP } from "../arenas/cendres";
import type { Faille, ToolDef } from "../types";

// Lanterne Solaire (arm 4): a ray of sunlight from Constantine's lantern for
// 1.2 s, following his aim. It burns the monsters it touches (twice as hard
// the Visqueux), melts the tar and the mud on the floor, and lights up the
// darkness of the Coup de grisou.

const BEAM = {
  ms: 1200,
  length: 210,
  /** Half width of the ray, for hits. */
  half: 11,
  /** One burn every tick, double on the Visqueux. */
  tick: 150,
  damage: 1,
  vsVisqueux: 2,
} as const;

/** Ground zones the sun melts away. */
const MELTS = new Set(["tar", "mud"]);

interface Beam {
  until: number;
  nextTick: number;
  gfx: Phaser.GameObjects.Graphics;
  sparkles: Phaser.GameObjects.Particles.ParticleEmitter;
  steam: Phaser.GameObjects.Particles.ParticleEmitter;
  light: Phaser.GameObjects.Light | null;
  glow: Phaser.GameObjects.PointLight | null;
}

let beam: Beam | null = null;

function stopBeam(f: Faille): void {
  if (!beam) return;
  beam.until = 0;
  beam.gfx.clear();
  beam.sparkles.stop();
  if (beam.light) {
    GRISOU_KEEP.delete(beam.light);
    f.scene.lights.removeLight(beam.light);
    beam.light = null;
  }
  beam.glow?.setVisible(false);
}

export const LANTERNE: ToolDef = {
  id: "lanterne",
  name: "Lanterne Solaire",
  cooldown: 10_000,
  start(f) {
    const scene = f.scene;
    beam = {
      until: 0,
      nextTick: 0,
      gfx: scene.add.graphics().setDepth(9_350).setBlendMode(Phaser.BlendModes.ADD),
      sparkles: scene.add
        .particles(0, 0, "fx", {
          frame: [FX.twinkle, FX.dot],
          emitting: false,
          frequency: 20,
          lifespan: { min: 250, max: 550 },
          speed: { min: 10, max: 50 },
          scale: { start: 0.5, end: 0 },
          color: [0xffffff, 0xfff4b0, 0xffd23f],
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(9_360),
      steam: scene.add
        .particles(0, 0, "fx", {
          frame: FX.smoke,
          emitting: false,
          lifespan: 900,
          speedY: { min: -30, max: -12 },
          speedX: { min: -10, max: 10 },
          scale: { start: 0.5, end: 1.6 },
          alpha: { start: 0.5, end: 0 },
          tint: 0xe8e0d0,
        })
        .setDepth(9_300),
      light: null,
      glow: f.webgl
        ? scene.add.pointlight(0, 0, 0xfff0a0, 26, 0.5, 0.08).setDepth(9_340).setVisible(false)
        : null,
    };
  },
  use(f) {
    if (!beam) return false;
    const now = f.time.now;
    beam.until = now + BEAM.ms;
    beam.nextTick = now;
    if (f.webgl && !beam.light) {
      beam.light = f.scene.lights.addConeLight(0, 0, BEAM.length + 40, 0xfff0a0, 2.4, 0, 0.25, 0.6);
      GRISOU_KEEP.add(beam.light);
    }
    beam.glow?.setVisible(true);
    f.flash(f.player.x, f.player.y, 0xfff0a0, 120, 1.8, 300);
    return true;
  },
  update(f, time) {
    const b = beam;
    if (!b || !b.until) return;
    if (time > b.until) return stopBeam(f);
    const p = f.player;
    const ox = p.x;
    const oy = p.y + 2;
    const aim = f.aimPoint();
    const dir = new Phaser.Math.Vector2(aim.x - ox, aim.y - oy);
    if (dir.lengthSq() < 1) dir.set(1, 0);
    dir.normalize();
    const x0 = ox + dir.x * 10;
    const y0 = oy + dir.y * 10;
    const x1 = ox + dir.x * BEAM.length;
    const y1 = oy + dir.y * BEAM.length;
    const fade = Math.min(1, (b.until - time) / 200, (time - (b.until - BEAM.ms)) / 120);
    const flick = 0.85 + 0.15 * Math.sin(time * 0.05);

    // the ray: a wide soft halo, a bright core, sun motes along it
    const g = b.gfx.clear();
    g.lineStyle(26, 0xffb040, 0.12 * fade).lineBetween(x0, y0, x1, y1);
    g.lineStyle(14, 0xffd23f, 0.3 * fade * flick).lineBetween(x0, y0, x1, y1);
    g.lineStyle(6, 0xfff4b0, 0.7 * fade).lineBetween(x0, y0, x1, y1);
    g.lineStyle(2, 0xffffff, 0.9 * fade).lineBetween(x0, y0, x1, y1);
    g.fillStyle(0xfff4b0, 0.8 * fade).fillCircle(x0, y0, 7 * flick);
    g.fillStyle(0xffd23f, 0.35 * fade).fillCircle(x1, y1, 12 * flick);
    const t = Math.random();
    b.sparkles.emitParticleAt(Phaser.Math.Linear(x0, x1, t), Phaser.Math.Linear(y0, y1, t), 1);
    b.light?.setPosition(ox, oy).setConeRotation(dir.angle());
    b.glow?.setPosition(x0, y0);

    // what lies in the ray: perpendicular distance, and how far along it
    const inRay = (x: number, y: number, pad: number) => {
      const dx = x - ox;
      const dy = y - oy;
      const along = dx * dir.x + dy * dir.y;
      const across = Math.abs(dx * dir.y - dy * dir.x);
      return along > 0 && along < BEAM.length + pad && across < BEAM.half + pad;
    };
    for (const z of f.zones.slice())
      if (MELTS.has(z.kind) && inRay(z.x, z.y, Math.min(z.rx, z.ry))) {
        b.steam.explode(5, z.x, z.y);
        b.sparkles.explode(4, z.x, z.y);
        f.removeZone(z);
      }
    if (time < b.nextTick) return;
    b.nextTick = time + BEAM.tick;
    for (const e of f.enemies())
      if (inRay(e.x, e.y, e.width * 0.3)) {
        f.hitEnemy(e, e.kind === "visqueux" ? BEAM.vsVisqueux : BEAM.damage);
        b.sparkles.explode(2, e.x, e.y);
      }
  },
};
