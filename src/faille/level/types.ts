import type Phaser from "phaser";
import type { AnimDef, Arena, Faille, GroundZone, Trap } from "../types";
import type { Doors } from "./doors";
import type { FamilyPlan } from "./encounters";
import type { PlannedRoom, SetPieceSpec } from "./generate";

// The contract of a territory played as generated rooms and corridors (RoomRun),
// and the level built from it. Adding a territory means filling a
// LevelTerritoryDef: its sheets, how it dresses a room, its set pieces, its
// monster family, its trap and the cage of its captive.

export interface LevelTerritoryDef {
  kind: "level";
  /** Ambient light colour of the rooms. */
  ambient: number;
  /** Camera colour grade, as in addCameraFx. */
  camera?: { bloom?: number; vignette?: number };
  /** Background behind the void between rooms. */
  voidColor: number;
  /** Animations of the territory's sheets, registered at boot. */
  anims: AnimDef[];
  floorSheet: string;
  floorFrames: [frame: number, weight: number][];
  /** A sheet laid out like `walls` (see WALL). */
  wallSheet: string;
  /** Overlay tiles of `floorSheet` for set-piece characters ('=' planks...). */
  overlay?: Record<string, number>;
  /** Drawn once over the whole map, rooms and corridors alike (a fog that must not seam at room edges). */
  sky?(scene: Phaser.Scene, width: number, height: number, webgl: boolean): void;
  /** Scatters props, pools, decals and lights on one room's free floor (seeded). */
  dress(scene: Phaser.Scene, room: LevelRoom, ctx: DressContext): RoomDressing;
  pieces: SetPiece[];
  family: FamilyPlan;
  createTrap?(f: Faille): Trap;
  prison: PrisonHook;
}

export interface SetPiece extends SetPieceSpec {
  /** Builds the piece stamped with its top-left corner at `at` (pixels). */
  build(scene: Phaser.Scene, at: { x: number; y: number }, ctx: DressContext): RoomDressing;
}

/** What dressing a room can use. Each room gets its own seeded `rnd`. */
export interface DressContext {
  rnd: Phaser.Math.RandomDataGenerator;
  webgl: boolean;
  /** Block a solid prop footprint centred at (x, y). */
  addSolid(x: number, y: number, w: number, h: number): void;
  /** Free floor of this room: inside its floor, off walls, solid props, set pieces and the way in front of its doors. */
  isOpen(x: number, y: number): boolean;
}

/** What a room's dressing hands back: zones on its floor, its real lights (only lit while the room is awake), a per-frame update. */
export interface RoomDressing {
  zones?: GroundZone[];
  lights?: Phaser.GameObjects.Light[];
  update?(time: number, delta: number): void;
  /** The room wakes (true) or sleeps (false): emitters and glows only run around Constantine. */
  wake?(on: boolean): void;
}

export interface PrisonHook {
  /** The cage holding the captive at (x, y): `free()` plays its opening, `destroy()` removes it. */
  build(scene: Phaser.Scene, x: number, y: number): { free(): void; destroy(): void };
}

export interface LevelRoom extends PlannedRoom {
  /** Floor in pixels. */
  area: Phaser.Geom.Rectangle;
  center: Phaser.Math.Vector2;
  visited: boolean;
  cleared: boolean;
}

export interface Level extends Arena {
  rooms: LevelRoom[];
  doors: Doors;
  /**
   * The room the run is in, set by the run flow as Constantine enters a room
   * (the Entrée until then). `floor` is its `area`: companions and spawns keep
   * to the current room.
   */
  current: LevelRoom;
  /** The room whose floor holds (x, y), or null in a corridor. */
  roomAt(x: number, y: number): LevelRoom | null;
  /** Lights and dressing updates of this room and its neighbours on; every other room off. */
  wake(room: LevelRoom): void;
  /** Where the Graine stands in the Cœur: on its centred set piece (the dais), else the floor's centre. */
  seedPos: { x: number; y: number };
}
