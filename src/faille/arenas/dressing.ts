import type Phaser from "phaser";
import { lit } from "../../fx/render";
import { TILE_SIZE as T } from "../../sprites";
import type { DressContext, LevelRoom, SetPiece } from "../level/types";

/** Spaced sites along the perimeter, away from doors and the centre used for gifts and captives. */
export function edgeSites(room: LevelRoom, ctx: DressContext) {
  const { w, h } = room.floor;
  const sites: { x: number; y: number }[] = [];
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      if (r !== 0 && r !== h - 1 && c !== 0 && c !== w - 1) continue;
      if ((r + c) % 2) continue;
      const x = room.area.left + (c + 0.5) * T;
      const y = room.area.top + (r + 0.5) * T;
      if (ctx.isOpen(x, y)) sites.push({ x, y });
    }
  return ctx.rnd.shuffle(sites);
}

export function dais(sheet = "dais"): SetPiece {
  return {
    id: "dais",
    stamp: ["....", "....", "...."],
    roles: ["coeur"],
    required: ["coeur"],
    anchor: "center",
    build(scene, at) {
      lit(
        scene.add
          .image(at.x + 2 * T, at.y + 1.5 * T + 2, sheet)
          .setOrigin(0.5, 0.62)
          .setDepth(2),
      );
      return {};
    },
  };
}

export function edgeProp(scene: Phaser.Scene, x: number, y: number, sheet: string, frame: number) {
  return lit(scene.add.image(x, y, sheet, frame).setOrigin(0.5, 0.85).setDepth(y));
}
