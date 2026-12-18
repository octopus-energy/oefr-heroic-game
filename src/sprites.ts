import Phaser from "phaser";
import type { AnimDef } from "./faille/types";
import { SHEETS } from "./sheets.gen";

// Spritesheets drawn by scripts/generate-sprites.mjs (`pnpm sprites`), sorted
// by type under public/assets/sprites/. Sheets with a normal map (<key>_n.png)
// are shaded in fake 3D by the Scene's lights.

export const TILE_SIZE = 32;

// Frame indexes in tiles.png (same order as TILES in scripts/sprites/tiles.mjs)
export const TILE = {
  // Faille Noire
  floor: 0,
  floorB: 1,
  floorC: 2,
  floorBig: 3,
  floorCrack: 4,
  floorTar: 5,
  floorLichen: 6,
  vent: 7,
  floorDrain: 8,
  // Sanctuaire
  grass: 9,
  grassB: 10,
  grassFlowers: 11,
} as const;

// Frame indexes in ground.png (groundFrames in scripts/sprites/village.mjs):
// per kind, 16 frames autotiled like WALL caps, then 4 inner-corner nubs.
export const GROUND = { path: 0, cobble: 20, soil: 40, nub: 16 } as const;

// Frame indexes in walls.png (see wallsSheet in the generator).
// Caps are autotiled: cap + mask, mask bits N=1 E=2 S=4 W=8 set when that
// neighbour is wall too. Nubs follow in NE, SE, SW, NW order.
// Face variants: 0-2 plain, 3 crack, 4 fossil, 5 tar.
export const WALL = {
  cap: 0,
  nub: 16,
  faceTop: 20,
  faceBottom: 26,
  faceSingle: 32, // 0-1 plain, 2 crack, 3 fossil
} as const;

// Frame indexes in doors.png (doorsSheet in scripts/sprites/tiles.mjs): the root
// gates, 4 growth frames each, across a doorway in a north/south wall (growH) or
// an east/west one (growV).
export const DOOR = { growH: 0, growV: 4, frames: 4 } as const;

// Frame indexes in village.png (see villageWallsSheet in the generator).
// Hedge caps are autotiled like WALL: hedge + mask, then the four nubs.
export const VILLAGE = {
  hedge: 0,
  nub: 16,
  cliff: 20, // 0-2 plain, 3 roots and flowers
  waterfall: 24,
} as const;

// Frame indexes in decor.png
export const DECOR = {
  sconce: 0,
  pipe: 1,
  chain: 2,
  grate: 3,
  cobweb: 4,
  crate: 5,
  drum: 6,
  ammoniteRock: 7,
  fishBones: 8,
  rubble: 9,
  mushroomsTeal: 10,
  mushroomsPink: 11,
  crystals: 12,
  brokenPipe: 13,
  tarPuddle: 14,
  candles: 15,
} as const;

// Frame indexes in house.png and tree.png
export const HOUSE = { coral: 0, data: 1, moss: 2 } as const;
export const TREE = { oak: 0, apple: 1, cherry: 2 } as const;

// Frame indexes in furniture.png (FURNITURE in scripts/sprites/village.mjs)
export const FURN = {
  barrel: 0,
  planterPink: 1,
  planterBlue: 2,
  crates: 3,
  hay: 4,
  mailbox: 5,
  scarecrow: 6,
  stump: 7,
  berryBush: 8,
  cabbage: 9,
  pumpkin: 10,
  sprouts: 11,
  sacks: 12,
  wateringCan: 13,
  flowerBush: 14,
  logs: 15,
} as const;

// Frame indexes in furniture-big.png (BIG_FURNITURE in the generator)
export const BIG = {
  well: 0,
  woodshed: 1,
  bench: 2,
  stallCoral: 3,
  stallData: 4,
  coop: 5,
  cart: 6,
} as const;

// Frame indexes in props.png
export const PROP = { barrel: 0, drill: 1, coal: 2, boulder: 3, bush: 4, seedCrate: 5 } as const;

// Frame indexes in plants.png
export const PLANT = {
  wheat: 0, // 3 frames
  tuft: 3, // 3 frames
  reeds: 6, // 2 frames
  flowerPink: 8,
  flowerYellow: 9,
  flowerWhite: 10,
  lilyPad: 11,
  lilyFlower: 12,
  sign: 13,
} as const;

// Frame indexes in rift-gate.png (riftGate in scripts/sprites/scenery.mjs)
export const RIFT = { open: 0, sealed: 1 } as const;

// Frame indexes in fx.png (particle textures)
export const FX = {
  dot: 0,
  spark: 1,
  dust: 2,
  smoke: 3,
  drop: 4,
  ripple: 5,
  leaf: 6,
  petal: 7,
  huskH: 8,
  huskV: 9,
  ember: 10,
  bubble: 11,
  twinkle: 12,
  gas: 13,
} as const;

export type PickupKind = "seve" | "eclat" | "rosee" | "rayon" | "brise";
const PICKUPS: PickupKind[] = ["seve", "eclat", "rosee", "rayon", "brise"];

export function loadSprites(scene: Phaser.Scene): void {
  scene.load.setPath("assets/sprites/");
  for (const [key, [type, frameWidth, frameHeight, normal]] of Object.entries(SHEETS)) {
    scene.load.spritesheet({
      key,
      url: `${type}/${key}.png`,
      normalMap: normal ? `${type}/${key}_n.png` : undefined,
      frameConfig: { frameWidth, frameHeight },
    });
  }
  scene.load.setPath();
}

const range = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, i) => start + i);

const ANIMS: AnimDef[] = [
  // Constantine: rows of 4 frames (see constantineSheet in the generator)
  ...(["down", "up", "side"] as const).flatMap((d, i): AnimDef[] => [
    [`idle-${d}`, "constantine", range(i * 4, i * 4 + 3), 4, -1],
    [`walk-${d}`, "constantine", range(12 + i * 4, 12 + i * 4 + 3), 10, -1],
    [`shoot-${d}`, "constantine", range(24 + i * 4, 24 + i * 4 + 3), 16, -1],
  ]),
  ["hurt", "constantine", [36, 37, 38, 37], 12, 0],
  // Fossil armies
  ["visqueux-move", "visqueux", range(0, 3), 6, -1],
  // scoop, wind-up, release (frame index 3 = sheet frame 6), recover
  ["visqueux-throw", "visqueux", range(4, 7), 10, 0],
  ["mud-glob", "mud-glob", [0, 1], 10, -1],
  ["mud-splat", "mud-splat", range(0, 3), 16, 0],
  ["mazoutor-move", "mazoutor", [0, 1], 2, -1],
  // Combat
  ["seed-spin", "projectiles", range(0, 3), 16, -1],
  ["oil-shot", "projectiles", [4, 5], 8, -1],
  ["soot", "projectiles", [6, 7], 4, 0],
  ["seed-impact", "seed-impact", range(0, 3), 20, 0],
  ["muzzle", "muzzle", range(0, 2), 24, 0],
  ["purify", "purify", range(0, 7), 12, 0],
  ...PICKUPS.map((k, i): AnimDef => [`pickup-${k}`, "pickups", range(i * 4, i * 4 + 3), 6, -1]),
  // Props and scenery
  ["light-seed-pulse", "light-seed", range(0, 3), 4, -1],
  ["banner-sway", "banner", [0, 1], 1.5, -1],
  ["sun-flower-sway", "sun-flower", [0, 1], 2, -1],
  ["windmill-spin", "windmill", range(0, 3), 8, -1],
  ["hen-walk", "hen", [0, 1], 8, -1],
  ["hen-peck", "hen", [2, 3, 2, 3, 0], 8, 0],
  ["wheat-sway", "plants", [0, 1, 2, 1].map((f) => PLANT.wheat + f), 3, -1],
  ["tuft-sway", "plants", [0, 1, 2, 1].map((f) => PLANT.tuft + f), 3, -1],
  ["reeds-sway", "plants", [PLANT.reeds, PLANT.reeds + 1], 2, -1],
  ["waterfall", "village", range(VILLAGE.waterfall, VILLAGE.waterfall + 2), 10, -1],
  ...(["pink", "yellow", "blue"] as const).map((c, i): AnimDef => [
    `butterfly-${c}`,
    "critters",
    [i * 2, i * 2 + 1],
    10,
    -1,
  ]),
  ["bird", "critters", [6, 7], 6, -1],
  ["rift-swirl", "rift-swirl", range(0, 3), 8, -1],
  // Root gates on a level's doors
  ["door-grow-h", "doors", range(DOOR.growH, DOOR.growH + DOOR.frames - 1), 12, 0],
  ["door-grow-v", "doors", range(DOOR.growV, DOOR.growV + DOOR.frames - 1), 12, 0],
  // FX
  ["flame", "flame", [0, 1, 2, 3, 2, 1], 12, -1],
];

/** The shared animations, plus those of the territories' own sheets. */
export function createAnimations(
  anims: Phaser.Animations.AnimationManager,
  extra: AnimDef[],
): void {
  for (const [key, texture, frames, frameRate, repeat] of [...ANIMS, ...extra]) {
    if (anims.exists(key)) continue;
    anims.create({
      key,
      frames: anims.generateFrameNumbers(texture, { frames }),
      frameRate,
      repeat,
    });
  }
}
