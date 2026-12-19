import Phaser from "phaser";
import { companionHit } from "./hit";
import type { CompanionId } from "../../territories";
import type { CompanionDef } from "../companion";

// Stand-in companion until its territory gives it its real look and powers:
// pecks at the nearest enemy, and its special hits everything around it.
export function placeholderCompanion(id: CompanionId, name: string, color: number): CompanionDef {
  return {
    id,
    name,
    texture: id,
    idle: `${id}-idle`,
    run: `${id}-run`,
    body: [12, 8, 6, 14],
    shadow: [16, 9],
    light: [color, 50, 0.5],
    speed: 105,
    range: 24,
    every: 700,
    attack(c, f, target) {
      companionHit(
        f,
        target,
        1,
        new Phaser.Math.Vector2(target.x - c.x, target.y - c.y).normalize(),
      );
      f.fx.sparks.explode(3, target.x, target.y);
    },
    cooldown: 12_000,
    special(c, f) {
      f.flash(c.x, c.y, color, 120, 2, 400);
      for (const e of f.enemies())
        if (Phaser.Math.Distance.BetweenPoints(e, c) < 50) companionHit(f, e, 2);
    },
  };
}
