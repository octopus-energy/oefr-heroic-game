// Procedural pixel-art generator for "Constantine et le Sanctuaire Vivant".
// Every sprite is drawn in code (scripts/sprites/*.mjs, one module per asset
// type) and written as PNG spritesheets to public/assets/sprites/<type>/.
//
// Usage: pnpm sprites  (node scripts/generate-sprites.mjs, then oxfmt)
//   Also writes src/sheets.gen.ts (the sheet table the game loads) and
//   resources/sprites-preview.png (a 3x contact sheet for review).
//   `--zoom <sheet> <file>` also writes one sheet at 8x, for close review.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { constantineSheet } from "./sprites/characters.mjs";
import {
  crosshair,
  muzzle,
  oilShot,
  pickup,
  purify,
  seedImpact,
  seedShot,
  sootPuff,
} from "./sprites/combat.mjs";
import { hex, Img, sheet } from "./sprites/core.mjs";
import { mazoutor, mudGlob, mudPuddle, mudSplat, tarTrail, visqueux } from "./sprites/enemies.mjs";
import { fonts } from "./sprites/font.mjs";
import { blobShadow, flame, fxFrame, gradient } from "./sprites/fx.mjs";
import { normalSheet } from "./sprites/normals.mjs";
import { banner, dais, decor, lantern, lightSeed, prop } from "./sprites/props.mjs";
import {
  critter,
  fieldBed,
  plant,
  pondRim,
  riftGate,
  riftSwirl,
  sunFlower,
} from "./sprites/scenery.mjs";
import {
  BIG_FURNITURE,
  bigFurniture,
  fence,
  FURNITURE,
  furniture,
  groundFrames,
  hen,
  house,
  motherTree,
  tree,
  windmill,
} from "./sprites/village.mjs";
import { doorsSheet, tile, TILES, villageWallsSheet, wallsSheet } from "./sprites/tiles.mjs";
import { arrosoirIcon, lanceIcon } from "./sprites/tools.mjs";
import { SHEETS as BRUMES } from "./sprites/brumes.mjs";
import { SHEETS as CENDRES } from "./sprites/cendres.mjs";
import { SHEETS as GOUDRON } from "./sprites/goudron.mjs";
import { SHEETS as ROUILLE } from "./sprites/rouille.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/assets/sprites");
const SHEETS_TS = join(ROOT, "src/sheets.gen.ts");
const FONTS_TS = join(ROOT, "src/fonts.gen.ts");
const FONTS = fonts();

const range = (n) => [...Array(n).keys()];
const frames = (n, draw, cols = n) => sheet(range(n).map(draw), cols);

// type folder -> sheet key -> { img, frame: [w, h], normal? }
// `normal`: also write <key>_n.png ("sprite" dome, flat "tile", or a cut-out ground
// "overlay") for Phaser lighting
const SHEETS = {
  characters: {
    constantine: { img: constantineSheet(), frame: [32, 32], normal: "sprite" },
  },
  enemies: {
    // row 0: move, row 1: throw
    visqueux: {
      img: sheet([...range(4).map((f) => visqueux(f)), ...range(4).map((k) => visqueux(k, k))], 4),
      frame: [32, 32],
      normal: "sprite",
    },
    mazoutor: { img: frames(2, mazoutor), frame: [64, 64], normal: "sprite" },
    "mud-glob": { img: frames(2, mudGlob), frame: [16, 16] },
    "mud-splat": { img: frames(4, mudSplat), frame: [32, 32] },
    "mud-puddle": { img: mudPuddle(), frame: [32, 16], normal: "sprite" },
    "tar-trail": { img: tarTrail(), frame: [32, 16], normal: "sprite" },
  },
  combat: {
    projectiles: {
      img: sheet(
        [...range(4).map(seedShot), ...range(2).map(oilShot), ...range(2).map(sootPuff)],
        4,
      ),
      frame: [16, 16],
    },
    "seed-impact": { img: frames(4, seedImpact), frame: [16, 16] },
    muzzle: { img: frames(3, muzzle), frame: [16, 16] },
    // desktop mouse cursor in the Faille Noire, drawn by the HUD
    crosshair: { img: frames(2, crosshair), frame: [16, 16] },
    purify: { img: frames(8, purify, 4), frame: [32, 32] },
    pickups: {
      img: sheet(
        ["seve", "eclat", "rosee", "rayon", "brise"].flatMap((k) =>
          range(4).map((f) => pickup(k, f)),
        ),
        4,
      ),
      frame: [16, 16],
    },
  },
  tiles: {
    tiles: { img: sheet(TILES.map(tile), 8), frame: [32, 32], normal: "tile" },
    walls: { img: wallsSheet(), frame: [32, 32], normal: "sprite" },
    // root gates closing a level's doors during a fight
    doors: { img: doorsSheet(), frame: [32, 64], normal: "sprite" },
    village: { img: villageWallsSheet(), frame: [32, 32], normal: "sprite" },
    // paths, cobbles and tilled soil, autotiled over the grass
    ground: { img: sheet(groundFrames(), 20), frame: [32, 32], normal: "overlay" },
  },
  props: {
    props: { img: frames(6, prop), frame: [32, 32], normal: "sprite" },
    decor: { img: frames(16, decor, 8), frame: [32, 32], normal: "sprite" },
    banner: { img: frames(2, banner), frame: [32, 48], normal: "sprite" },
    dais: { img: dais(), frame: [96, 64], normal: "sprite" },
    "light-seed": { img: frames(4, lightSeed), frame: [32, 48], normal: "sprite" },
    lantern: { img: lantern(), frame: [16, 48], normal: "sprite" },
  },
  scenery: {
    "mother-tree": { img: frames(2, motherTree), frame: [128, 176], normal: "sprite" },
    "sun-flower": { img: frames(2, sunFlower), frame: [32, 48], normal: "sprite" },
    windmill: { img: frames(4, windmill), frame: [96, 176], normal: "sprite" },
    house: { img: frames(3, house), frame: [112, 128], normal: "sprite" },
    tree: { img: frames(3, tree), frame: [80, 112], normal: "sprite" },
    fence: { img: frames(16, fence, 8), frame: [32, 48], normal: "sprite" },
    furniture: { img: sheet(FURNITURE.map(furniture), 8), frame: [32, 48], normal: "sprite" },
    "furniture-big": {
      img: sheet(BIG_FURNITURE.map(bigFurniture), 7),
      frame: [64, 80],
      normal: "sprite",
    },
    hen: { img: frames(4, hen), frame: [16, 16], normal: "sprite" },
    "pond-rim": { img: pondRim(), frame: [192, 128], normal: "sprite" },
    "field-bed": { img: fieldBed(), frame: [192, 128], normal: "sprite" },
    plants: { img: frames(14, plant, 8), frame: [16, 32], normal: "sprite" },
    critters: { img: frames(8, critter), frame: [8, 8] },
    "rift-gate": { img: frames(2, riftGate), frame: [64, 80], normal: "sprite" },
    "rift-swirl": { img: frames(4, riftSwirl), frame: [32, 48] },
  },
  fx: {
    fx: { img: frames(14, fxFrame, 8), frame: [16, 16] },
    flame: { img: frames(4, flame), frame: [16, 16] },
    "blob-shadow": { img: blobShadow(), frame: [32, 16] },
    gradient: { img: gradient(), frame: [8, 32] },
  },
  // pixel fonts for every label (glyph metrics in src/fonts.gen.ts)
  fonts: Object.fromEntries(
    Object.entries(FONTS).map(([key, { img, cell }]) => [key, { img, frame: cell }]),
  ),
  tools: {
    "tool-lance": { img: lanceIcon(), frame: [16, 16] },
    "tool-arrosoir": { img: arrosoirIcon(), frame: [16, 16] },
  },
};

// Each territory of the Faille Noire draws its own sheets (scripts/sprites/<id>.mjs)
for (const territory of [GOUDRON, BRUMES, CENDRES, ROUILLE]) {
  for (const [type, group] of Object.entries(territory)) {
    for (const key of Object.keys(group))
      if (Object.values(SHEETS).some((g) => key in g)) throw new Error(`duplicate sheet ${key}`);
    SHEETS[type] = { ...SHEETS[type], ...group };
  }
}

// Start from an empty folder, so sheets that were removed don't linger
rmSync(OUT, { recursive: true, force: true });
const all = [];
for (const [type, group] of Object.entries(SHEETS)) {
  mkdirSync(join(OUT, type), { recursive: true });
  for (const [key, { img, frame, normal }] of Object.entries(group)) {
    writeFileSync(join(OUT, type, `${key}.png`), img.png());
    if (normal) {
      const src = img.frames ? img : Object.assign(img, { frames: [img], cols: 1 });
      writeFileSync(join(OUT, type, `${key}_n.png`), normalSheet(src, normal).png());
    }
    all.push({ type, key, img, frame, normal: Boolean(normal) });
  }
}

const rows = all.map(
  ({ type, key, frame: [w, h], normal }) =>
    `  ${/^\w+$/.test(key) ? key : `"${key}"`}: ["${type}", ${w}, ${h}, ${normal}],`,
);
writeFileSync(
  SHEETS_TS,
  `// Generated by scripts/generate-sprites.mjs (\`pnpm sprites\`): do not edit.
// key: [folder in public/assets/sprites, frameWidth, frameHeight, hasNormalMap]
export const SHEETS = {
${rows.join("\n")}
} as const;

export type SheetKey = keyof typeof SHEETS;
`,
);

const fontRows = Object.entries(FONTS).map(
  ([key, { cell, glyphs, lineHeight, fold }]) =>
    `  "${key}": { cell: [${cell}], lineHeight: ${lineHeight}, fold: ${fold}, glyphs: ${JSON.stringify(glyphs.map(([c]) => c).join(""))}, widths: [${glyphs.map(([, w]) => w)}] },`,
);
writeFileSync(
  FONTS_TS,
  `// Generated by scripts/generate-sprites.mjs (\`pnpm sprites\`): do not edit.
// key: cell size in the sheet, line height, whether lowercase folds onto capitals, the
// glyphs in frame order and each glyph's width (without its 1 px outline)
export const FONTS = {
${fontRows.join("\n")}
} as const;

export type FontKey = keyof typeof FONTS;
`,
);

// Contact sheet for review, on the Coral base background
const S = 3;
const pad = 8;
const maxW = 900;
let x = pad;
let y = pad;
let rowH = 0;
const placed = [];
for (const { img } of all) {
  const w = img.w * S;
  const h = img.h * S;
  if (x + w > maxW * S) {
    x = pad;
    y += rowH + pad;
    rowH = 0;
  }
  placed.push([img, x, y]);
  x += w + pad;
  rowH = Math.max(rowH, h);
}
const preview = new Img(maxW * S, y + rowH + pad).rect(
  0,
  0,
  maxW * S,
  y + rowH + pad,
  hex("#2A1F4D"),
);
for (const [img, px, py] of placed) preview.blit(img, px, py, { scale: S });
writeFileSync(join(ROOT, "resources/sprites-preview.png"), preview.png());

const zi = process.argv.indexOf("--zoom");
if (zi > 0) {
  const src = all.find((s) => s.key === process.argv[zi + 1]).img;
  const z = new Img(src.w * 8, src.h * 8).rect(0, 0, src.w * 8, src.h * 8, hex("#2A1F4D"));
  writeFileSync(process.argv[zi + 2], z.blit(src, 0, 0, { scale: 8 }).png());
}

console.log(`wrote ${all.length} sheets to ${OUT}`);
