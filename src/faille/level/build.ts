import Phaser from "phaser";
import { isWebGL, lit } from "../../fx/render";
import { TILE_SIZE as T } from "../../sprites";
import { buildRoom } from "../arenas/room";
import type { GroundZone } from "../types";
import { Doors } from "./doors";
import { generateLevel, type LevelRequest, type TileRect } from "./generate";
import type { DressContext, Level, LevelRoom, LevelTerritoryDef, RoomDressing } from "./types";

// Turns a generated plan into the game objects of one run: every room and
// corridor drawn at once by buildRoom, the territory's set pieces and dressing
// room by room, the root gates on the doors. Only the rooms around Constantine
// are awake (lights on, dressing updated), to stay within the scene's lights.

const DRESS = {
  /** Floor tiles kept free in front of a door, so dressing never blocks the way in. */
  doorClearance: 2,
  /** Depth of the set pieces' overlay tiles: on the floor, under decals and shadows. */
  overlayDepth: 1.7,
} as const;

const toPixels = (t: TileRect): Phaser.Geom.Rectangle =>
  new Phaser.Geom.Rectangle(t.c * T, t.r * T, t.w * T, t.h * T);

/**
 * Builds the level of `req` for this run's `seed`. The run flow sets `current`
 * as Constantine enters a room and calls `wake`; until then every room's lights
 * are off and `floor` is the Entrée's.
 */
export function buildLevel(
  scene: Phaser.Scene,
  def: LevelTerritoryDef,
  req: LevelRequest,
  seed: string,
): Level {
  const webgl = isWebGL(scene);
  const { plan, rng: rnd } = generateLevel(
    req,
    seed,
    (s) => new Phaser.Math.RandomDataGenerator([s]),
  );
  const map = buildRoom(scene, {
    map: plan.map,
    rnd,
    floorSheet: def.floorSheet,
    floorFrames: def.floorFrames,
    wallSheet: def.wallSheet,
  });
  scene.cameras.main.setBackgroundColor(def.voidColor);
  def.sky?.(scene, map.width, map.height, webgl);

  // set-piece characters drawn over the floor (planks, stones...)
  const overlay = def.overlay;
  if (overlay)
    for (let r = 0; r < map.rows; r++)
      for (let c = 0; c < map.cols; c++) {
        const frame = overlay[map.cell(c, r)];
        if (frame === undefined) continue;
        lit(
          scene.add
            .image(c * T, r * T, def.floorSheet, frame)
            .setOrigin(0)
            .setDepth(DRESS.overlayDepth),
        );
      }

  const rooms: LevelRoom[] = plan.rooms.map((planned) => {
    const area = toPixels(planned.floor);
    return Object.assign(planned, {
      area,
      center: new Phaser.Math.Vector2(area.centerX, area.centerY),
      visited: false,
    });
  });

  const pieces = new Map(def.pieces.map((p) => [p.id, p]));
  const zones: GroundZone[] = [];
  const dressings = rooms.map((room): RoomDressing[] => {
    // the stamps of its set pieces, and the floor in front of its doors, stay free
    const kept = [
      ...room.pieces.map(({ id, c, r }) => {
        const stamp = pieces.get(id)?.stamp ?? [];
        const w = Math.max(0, ...stamp.map((line) => line.length));
        return toPixels({ c, r, w, h: stamp.length });
      }),
      ...room.doors.map(({ c, r }) =>
        toPixels({
          c: c - DRESS.doorClearance,
          r: r - DRESS.doorClearance,
          w: 1 + 2 * DRESS.doorClearance,
          h: 1 + 2 * DRESS.doorClearance,
        }),
      ),
    ];
    const ctx: DressContext = {
      rnd: new Phaser.Math.RandomDataGenerator([`${seed}/${room.id}`]),
      webgl,
      addSolid: (x, y, w, h) => map.addSolid(x, y, w, h),
      isOpen: (x, y) =>
        room.area.contains(x, y) && !kept.some((k) => k.contains(x, y)) && map.isOpen(x, y),
    };
    const out = room.pieces.map(({ id, c, r }) => {
      const piece = pieces.get(id);
      if (!piece) throw new Error(`Set piece "${id}" is placed but the territory doesn't build it`);
      return piece.build(scene, { x: c * T, y: r * T }, ctx);
    });
    out.push(def.dress(scene, room, ctx));
    return out;
  });
  for (const list of dressings)
    for (const d of list) {
      zones.push(...(d.zones ?? []));
      for (const light of d.lights ?? []) light.setVisible(false);
    }

  const lightsOf = dressings.map((list) => list.flatMap((d) => d.lights ?? []));
  let awake: RoomDressing[] = [];
  const seedRoom = rooms.find((r) => r.role === "coeur") ?? rooms[rooms.length - 1]!;
  const dais = seedRoom.pieces.find(({ id }) => pieces.get(id)?.anchor === "center");
  const seedPos = dais
    ? (() => {
        const stamp = pieces.get(dais.id)!.stamp;
        const w = Math.max(...stamp.map((line) => line.length));
        return { x: (dais.c + w / 2) * T, y: (dais.r + stamp.length / 2) * T };
      })()
    : { x: seedRoom.center.x, y: seedRoom.center.y };

  return {
    solids: map.solids,
    width: map.width,
    height: map.height,
    zones,
    rooms,
    doors: new Doors(
      scene,
      rooms.flatMap((r) => r.doors),
    ),
    current: rooms[0]!,
    get floor() {
      return this.current.area;
    },
    seedPos,
    // Swimmers cross harbour basins, but land spawns must stay on the quay.
    isOpen: (x, y) => map.isOpen(x, y) && map.cell(Math.floor(x / T), Math.floor(y / T)) !== "~",
    roomAt: (x, y) => rooms.find((r) => r.area.contains(x, y)) ?? null,
    wake(room) {
      const near = new Set([room.id, ...room.doors.map((d) => d.to)]);
      lightsOf.forEach((lights, id) => {
        for (const light of lights) light.setVisible(near.has(id));
      });
      dressings.forEach((list, id) => {
        for (const d of list) d.wake?.(near.has(id));
      });
      awake = dressings.filter((_, id) => near.has(id)).flat();
    },
    update(time, delta) {
      for (const d of awake) d.update?.(time, delta);
    },
  };
}
