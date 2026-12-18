import Phaser from "phaser";

type Caster = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

interface Entry {
  target: Caster;
  img: Phaser.GameObjects.Image;
  oy: number;
  sx: number;
  sy: number;
}

/**
 * Soft blob shadows under moving actors. Each frame they follow their caster
 * and lean away from the main light, so the scene reads as 3D.
 */
export class Shadows {
  private entries: Entry[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth = 3,
  ) {}

  /** `width` in pixels, `oy` from the caster's origin to its feet. */
  add(target: Caster, width: number, oy: number): Phaser.GameObjects.Image {
    const sx = width / 32;
    const sy = sx * 0.75;
    const img = this.scene.add
      .image(target.x, target.y + oy, "blob-shadow")
      .setScale(sx, sy)
      .setDepth(this.depth);
    this.entries.push({ target, img, oy, sx, sy });
    return img;
  }

  /** `light`: position of the dominant light; shadows stretch away from it. */
  update(light?: { x: number; y: number }): void {
    this.entries = this.entries.filter((e) => {
      const t = e.target;
      if (t.isDestroyed || !t.scene) {
        e.img.destroy();
        return false;
      }
      e.img.setVisible(t.visible && t.active);
      let x = t.x;
      let y = t.y + e.oy;
      let stretch = 1;
      if (light) {
        const dx = x - light.x;
        const dy = y - light.y;
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 220);
        x += (dx / d) * 3 * k;
        y += (dy / d) * 1.5 * k;
        stretch = 1 + 0.25 * k;
      }
      e.img
        .setPosition(x, y)
        .setScale(e.sx * stretch, e.sy)
        .setAlpha(t.alpha);
      return true;
    });
  }
}
