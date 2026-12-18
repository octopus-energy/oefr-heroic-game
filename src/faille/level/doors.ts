import Phaser from "phaser";
import { lit } from "../../fx/render";
import { TILE_SIZE as T } from "../../sprites";
import { type Box, escapeGate, groupDoors } from "./gates";
import type { DoorCell } from "./generate";
import type { LevelRoom } from "./types";

// Root gates: while a room's fight lasts, Mère Nature grows roots across every
// doorway of the room, then pulls them back once it is cleared. One gate per
// corridor end, so a 3-wide doorway (3 door cells) closes as one wall.

const GATE = {
  /** How far an actor caught in a closing doorway is pushed into the room, at least (px). */
  push: 20,
  /** Gap left between the pushed body and the gate, so the collider doesn't catch it. */
  clearance: 2,
  /** Draw depth above the y of the doorway's bottom edge, like a wall block. */
  depth: 2,
} as const;

interface Gate {
  side: DoorCell["side"];
  /** The doorway in pixels: what turns solid. */
  box: Box;
  sprites: Phaser.GameObjects.Sprite[];
  /** The collider while closed. */
  zone: Phaser.GameObjects.Zone | null;
}

const cellKey = (c: number, r: number): string => `${c},${r}`;

export class Doors {
  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  private readonly scene: Phaser.Scene;
  /** Gate of each door cell. */
  private readonly byCell = new Map<string, Gate>();

  constructor(scene: Phaser.Scene, cells: DoorCell[]) {
    this.scene = scene;
    this.solids = scene.physics.add.staticGroup();
    for (const run of groupDoors(cells)) {
      const gate = this.makeGate(run);
      for (const { c, r } of run) this.byCell.set(cellKey(c, r), gate);
    }
  }

  /** Root gates grow across every door of the room: solid, animated. */
  close(room: LevelRoom, actors: Phaser.Physics.Arcade.Sprite[]): void {
    for (const gate of this.gatesOf(room)) {
      if (gate.zone) continue;
      // never close on top of someone: whoever stands in the doorway goes into the room
      for (const actor of actors) {
        const body = actor.body as Phaser.Physics.Arcade.Body | null;
        if (!body || !actor.active) continue;
        const box = { x: body.x, y: body.y, w: body.width, h: body.height };
        const move = escapeGate(gate.side, gate.box, box, GATE.push, GATE.clearance);
        if (move) body.reset(actor.x + move[0], actor.y + move[1]);
      }
      const { x, y, w, h } = gate.box;
      gate.zone = this.scene.add.zone(x + w / 2, y + h / 2, w, h);
      this.solids.add(gate.zone);
      const anim = gate.side === "n" || gate.side === "s" ? "door-grow-h" : "door-grow-v";
      for (const s of gate.sprites) s.setVisible(true).play(anim);
    }
  }

  open(room: LevelRoom): void {
    for (const gate of this.gatesOf(room)) {
      if (!gate.zone) continue;
      this.solids.remove(gate.zone, true, true);
      gate.zone = null;
      for (const s of gate.sprites) {
        const anim = s.anims.currentAnim;
        if (!anim) continue;
        s.playReverse(anim.key);
        s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
          // closed again while the roots were pulling back: keep them
          if (!gate.zone) s.setVisible(false);
        });
      }
    }
  }

  private gatesOf(room: LevelRoom): Gate[] {
    const gates = new Set<Gate>();
    for (const { c, r } of room.doors) {
      const gate = this.byCell.get(cellKey(c, r));
      if (gate) gates.add(gate);
    }
    return [...gates];
  }

  private makeGate(cells: DoorCell[]): Gate {
    const cs = cells.map((d) => d.c);
    const rs = cells.map((d) => d.r);
    const c0 = Math.min(...cs);
    const r0 = Math.min(...rs);
    const box = {
      x: c0 * T,
      y: r0 * T,
      w: (Math.max(...cs) - c0 + 1) * T,
      h: (Math.max(...rs) - r0 + 1) * T,
    };
    // feet on each cell's bottom edge: the roots stand in the wall line
    const sprites = cells.map((d) =>
      lit(
        this.scene.add
          .sprite(d.c * T + T / 2, (d.r + 1) * T, "doors")
          .setOrigin(0.5, 1)
          .setDepth((d.r + 1) * T + GATE.depth)
          .setVisible(false),
      ),
    );
    return { side: cells[0]!.side, box, sprites, zone: null };
  }
}
