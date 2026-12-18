// Marais de Goudron (Pétrole): the arena, its trap, the Pétrole family's new
// monsters and bosses, Sol, le Chien Soleil, and the Arrosoir's rain cloud.
//
// Exports SHEETS: type folder -> sheet key -> { img, frame, normal? }, merged
// into the generator's table. Keys must be unique across all territories:
// prefix arena-specific sheets with the territory id.
//
// Frame orders here are mirrored by typed constants at the top of
// src/faille/arenas/goudron.ts and src/faille/enemies/petrole.ts.

import { ammonite } from "./tiles.mjs";
import { Img, P, hex, rng, sheet, withAlpha } from "./core.mjs";

// Marsh colours: smoky peat, dead reeds, rotten wood
const M = {
  peat: hex("#2A2232"),
  peatB: hex("#30273A"),
  peatLight: hex("#3E3349"),
  peatDark: hex("#1B1522"),
  clay: hex("#4A3A4E"),
  clayLight: hex("#5E4C5E"),
  moss: hex("#3F5238"),
  mossLight: hex("#62764A"),
  mossDark: hex("#2A3828"),
  reed: hex("#8C7B50"),
  reedLight: hex("#B3A066"),
  reedDark: hex("#5E5236"),
  plank: hex("#5E4632"),
  plankB: hex("#674D37"),
  plankLight: hex("#86654A"),
  plankDark: hex("#3A2A20"),
  bark: hex("#3A3038"),
  barkLight: hex("#55485A"),
  barkDark: hex("#221B24"),
  bone: hex("#CFC6B0"),
  boneDark: hex("#8E8670"),
  // the Cracheur's throat and the rims of the Pétrole shots
  glow: hex("#FF9A3C"),
  glowLight: hex("#FFD27A"),
};

const range = (n) => [...Array(n).keys()];
const SHEEN = [P.primary, P.data, P.teal, P.sun];

// A thin rainbow streak of oil, the Marais' signature
function sheen(g, x, y, len, mode = "clip", k = 0) {
  for (let i = 0; i < len; i++) g.set(x + i, y, SHEEN[(i + k) % SHEEN.length], mode);
}

// Glossy tar: a rainbow streak and a white highlight
function tarGloss(g, x, y, len, k = 0) {
  sheen(g, x, y, len, "clip", k);
  g.set(x + 1, y - 1, P.white, "clip");
}

// Wet highlight along the upper-left of a tar dome, so it reads on dark ground
function glossArc(g, cx, cy, rx, ry) {
  for (let a = 3.5; a < 4.9; a += 0.04) {
    const x = cx + Math.cos(a) * rx * 0.78;
    const y = cy + Math.sin(a) * ry * 0.78;
    g.set(x, y, a > 3.9 && a < 4.5 ? P.lilac : P.rimLight, "clip");
  }
  g.set(cx + Math.cos(4.2) * rx * 0.6, cy + Math.sin(4.2) * ry * 0.6, P.white, "clip");
}

function tuft(g, x, y, c = M.reed, light = M.reedLight) {
  g.line(x, y, x - 2, y - 3, c);
  g.line(x, y, x, y - 4, light);
  g.line(x, y, x + 2, y - 3, c);
}

// --- Floor -----------------------------------------------------------------

// Draw at (x, y) and its wrapped copies so the tile repeats seamlessly
function wrapDisc(g, x, y, r, c) {
  for (const ox of [-32, 0, 32]) for (const oy of [-32, 0, 32]) g.disc(x + ox, y + oy, r, c);
}

function peat(seed, base = M.peat) {
  const g = new Img(32, 32).rect(0, 0, 32, 32, base);
  const r = rng(seed);
  for (let i = 0; i < 14; i++)
    wrapDisc(g, r() * 32, r() * 32, 1.5 + r() * 3, r() < 0.5 ? M.peatB : M.peatDark);
  for (let i = 0; i < 6; i++) wrapDisc(g, r() * 32, r() * 32, 1 + r() * 1.5, M.peatLight);
  for (let i = 0; i < 30; i++) g.set(r() * 32, r() * 32, r() < 0.5 ? M.peatDark : M.clay);
  return { g, r };
}

function planks(g, r, vertical, broken) {
  for (let k = 0; k < 4; k++) {
    const o = k * 8;
    const R = (a, b, w, h, c) => (vertical ? g.rect(b, a, h, w, c) : g.rect(a, b, w, h, c));
    if (broken && k === 2) {
      R(0, o + 1, 32, 6, P.tar);
      sheen(g, 12, o + 3, 6, "clip", k);
      R(0, o + 1, 9, 6, M.plank);
      R(0, o + 1, 9, 1, M.plankLight);
      R(0, o, 32, 1, P.ink);
      continue;
    }
    R(0, o + 1, 32, 6, r() < 0.5 ? M.plank : M.plankB);
    R(0, o + 1, 32, 1, M.plankLight);
    R(0, o + 6, 32, 1, M.plankDark);
    R(0, o, 32, 1, P.ink);
    for (let i = 0; i < 5; i++) R(r() * 32, o + 2 + r() * 4, 1, 1, M.plankDark);
    if (r() < 0.5) R(r() * 24, o + 3, 6, 1, M.plankDark); // grain
    R(4, o + 4, 1, 1, P.steelDark); // nails
    R(27, o + 4, 1, 1, P.steelDark);
  }
}

export function floorTile(name) {
  let { g, r } = peat(name.length * 131 + 7);
  switch (name) {
    case "peat":
      break;
    case "peat-b":
      ({ g, r } = peat(23, M.peatB));
      break;
    case "peat-grass":
      for (let i = 0; i < 5; i++) tuft(g, 3 + r() * 26, 6 + r() * 24);
      break;
    case "mud-cracked":
      // dried tar crust split by dark cracks
      for (let i = 0; i < 26; i++) g.set(r() * 32, r() * 32, M.clay);
      for (const [x0, y0, x1, y1] of [
        [0, 9, 13, 11],
        [13, 11, 20, 4],
        [20, 4, 32, 7],
        [13, 11, 16, 23],
        [16, 23, 0, 26],
        [16, 23, 27, 20],
        [27, 20, 32, 25],
        [27, 20, 25, 7],
        [6, 26, 6, 32],
        [20, 0, 20, 4],
      ])
        g.line(x0, y0, x1, y1, M.peatDark);
      break;
    case "moss":
      for (let i = 0; i < 9; i++) wrapDisc(g, r() * 32, r() * 32, 2 + r() * 3, M.mossDark);
      for (let i = 0; i < 8; i++) wrapDisc(g, r() * 32, r() * 32, 1 + r() * 2, M.moss);
      for (let i = 0; i < 12; i++) g.set(r() * 32, r() * 32, M.mossLight);
      break;
    case "tar-stain":
      g.ellipse(15, 17, 10, 6, P.tar);
      g.disc(24, 12, 3, P.tar);
      g.disc(7, 22, 2.5, P.tar);
      g.ellipse(15, 16, 8, 4, P.tarDark);
      sheen(g, 10, 15, 8);
      g.set(23, 11, P.teal);
      break;
    case "roots":
      for (let i = 0; i < 3; i++) {
        let x = r() * 32;
        let y = r() * 32;
        for (let k = 0; k < 18; k++) {
          g.set(x, y, M.barkLight);
          g.set(x, y + 1, M.barkDark);
          x = (x + 1) % 32;
          y = (y + (r() < 0.5 ? 0 : r() < 0.5 ? 1 : -1) + 32) % 32;
        }
      }
      break;
    case "bones":
      // a drowned fish skeleton surfacing from the peat
      g.line(8, 17, 22, 15, M.bone);
      for (let x = 10; x < 21; x += 3) {
        g.line(x, 16, x - 1, 12, M.boneDark);
        g.line(x, 17, x - 1, 20, M.boneDark);
      }
      g.disc(24, 15, 2.2, M.bone);
      g.set(24, 14, P.ink);
      g.line(5, 15, 8, 17, M.boneDark);
      g.line(5, 19, 8, 17, M.boneDark);
      break;
    case "plank-h":
      planks(g, r, false, false);
      break;
    case "plank-v":
      planks(g, r, true, false);
      break;
    case "plank-h-broken":
      planks(g, r, false, true);
      break;
    case "stones":
      // stepping stones in a film of black water
      g.rect(0, 0, 32, 32, P.tarDark);
      for (let i = 0; i < 10; i++) g.set(r() * 32, r() * 32, P.tar);
      sheen(g, 3, 28, 5, "normal", 1);
      sheen(g, 22, 3, 4, "normal", 2);
      for (const [x, y, rx, ry] of [
        [9, 10, 6, 4.5],
        [22, 20, 6.5, 5],
        [8, 25, 4, 3],
      ]) {
        g.ellipse(x, y + 1.2, rx, ry, M.peatDark);
        g.ellipse(x, y, rx - 0.4, ry - 0.6, P.rock);
        g.ellipse(x - 1, y - 1, rx - 2.5, ry - 2.5, P.rockLight);
        g.disc(x + rx * 0.4, y + 0.5, 1.2, M.moss);
      }
      break;
    case "drain":
      // a rusty culvert oozing tar
      g.disc(16, 16, 10, M.peatDark);
      g.disc(16, 16, 9, P.rustDark);
      g.disc(16, 16, 7.5, P.tarDark);
      for (let x = 10; x <= 22; x += 3) g.rect(x, 9, 1, 15, P.rust, "clip");
      g.ring(16, 16, 9, 1, P.rust);
      g.set(11, 9, P.rustLight);
      g.ellipse(20, 23, 4, 2, P.tar);
      sheen(g, 18, 23, 4);
      break;
    default:
      throw new Error(`unknown marsh tile ${name}`);
  }
  return g;
}

// Frame order of goudron-floor.png (MARSH_TILE in src/faille/arenas/goudron.ts)
export const FLOOR_TILES = [
  "peat",
  "peat-b",
  "peat-grass",
  "mud-cracked",
  "moss",
  "tar-stain",
  "roots",
  "bones",
  "plank-h",
  "plank-v",
  "plank-h-broken",
  "stones",
  "drain",
];

// --- Walls: peat banks under dead-grass tops (frame layout of WALL) ---------

function grassClump(g, r, x, y, rr) {
  g.disc(x, y + 0.8, rr, M.mossDark);
  g.disc(x, y, rr - 0.4, M.moss);
  g.set(x - 1, y - rr + 1, M.mossLight);
  if (r() < 0.4) tuft(g, x, y, M.reedDark, M.reed);
}

function bankCap(mask) {
  const g = new Img(32, 32);
  const r = rng(mask * 97 + 3);
  g.rect(0, 0, 32, 32, M.peatDark);
  for (let i = 0; i < 16; i++) g.disc(r() * 32, r() * 32, 1 + r() * 2.2, M.peat);
  for (let i = 0; i < 7; i++) tuft(g, 2 + r() * 28, 5 + r() * 25, M.reedDark, M.reed);
  for (let i = 0; i < 4; i++) g.disc(r() * 32, r() * 32, 1.2, P.tarDark);
  const xs = [4, 12, 20, 28];
  if (!(mask & 1)) for (const x of xs) grassClump(g, r, x, 3, 3.6);
  if (!(mask & 8)) for (const y of xs) grassClump(g, r, 3, y, 3.4);
  if (!(mask & 2)) for (const y of xs) grassClump(g, r, 29, y, 3.4);
  if (!(mask & 4)) for (const x of xs) grassClump(g, r, x, 28.5, 3.6);
  g.nmode = "tile";
  return g;
}

function bankNub(k) {
  const g = new Img(32, 32);
  const [x, y] = [
    [29, 3],
    [29, 29],
    [3, 29],
    [3, 3],
  ][k];
  grassClump(g, rng(k + 9), x, y, 3.4);
  return g;
}

// level 0: upper half of a 2-tile bank, 1: lower half; single: a 1-tile face
function bankFace({ level = 0, single = false, seed, deco = null }) {
  const g = new Img(32, 32);
  const r = rng(seed);
  // wavy strata of peat and clay
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const band = Math.floor((y + level * 32 + Math.sin(x * 0.3 + seed) * 1.5 + 2) / 6);
      g.set(x, y, [M.clay, M.peatB, M.peatLight, M.peat, M.clayLight][band % 5]);
    }
  }
  for (let i = 0; i < 40; i++) g.set(r() * 32, r() * 32, r() < 0.5 ? M.peatDark : M.clayLight);
  for (let i = 0; i < 3; i++) {
    const x = 3 + r() * 26;
    const y = 4 + r() * 22;
    g.ellipse(x, y, 2.5 + r() * 1.5, 1.8, P.rockDark);
    g.set(x - 1, y - 1, P.rock);
  }
  // hanging roots
  for (let i = 0; i < 2; i++) {
    let x = 2 + r() * 28;
    const len = 10 + r() * 14;
    for (let y = 0; y < len; y++) {
      x += r() < 0.25 ? (r() < 0.5 ? -1 : 1) : 0;
      g.set(x, y, M.barkDark);
    }
  }
  if (deco === "crack") {
    // a seam of oil glinting in the bank
    g.line(4, 6, 14, 14, P.tarDark);
    g.line(14, 14, 27, 18, P.tarDark);
    sheen(g, 8, 10, 4, "normal");
    sheen(g, 18, 16, 4, "normal", 2);
  } else if (deco === "fossil") {
    ammonite(g, 16, 15, 6);
  } else if (deco === "tar") {
    const x = 6 + Math.floor(r() * 18);
    g.rect(x, 0, 3, 32, P.tar);
    g.rect(x - 1, 12, 5, 4, P.tar);
    g.rect(x, 0, 1, 32, P.tarLight);
    g.ellipse(x + 1, 30, 3, 2, P.tar);
    g.set(x + 1, 13, P.teal);
    g.set(x + 1, 25, P.primary);
  }
  for (let y = 0; y < 32; y++) {
    const t = single ? y / 32 : (level * 32 + y) / 64;
    g.mul(0, y, 32, 1, 1.12 - t * 0.5);
  }
  if (level === 0 || single) {
    // grass fringe hanging over the lip of the bank
    for (let x = 0; x < 32; x++) {
      const h = 2 + Math.floor(Math.sin(x * 1.1 + seed) * 1.3 + r() * 2.2);
      g.rect(x, 0, 1, h, x % 3 ? M.mossDark : M.moss);
      if (r() < 0.2) g.rect(x, h, 1, 2, M.reedDark);
    }
  }
  if (level === 1 || single) {
    // black water lapping at the foot of the bank
    g.rect(0, 28, 32, 4, P.tarDark);
    g.rect(0, 28, 32, 1, P.tar);
    sheen(g, 3 + Math.floor(r() * 20), 29, 5, "normal", seed);
  }
  g.nmode = "face";
  return g;
}

const FACE_VARIANTS = [null, null, null, "crack", "fossil", "tar"];

function wallsSheet() {
  const frames = [];
  for (let m = 0; m < 16; m++) frames.push(bankCap(m));
  for (let k = 0; k < 4; k++) frames.push(bankNub(k));
  FACE_VARIANTS.forEach((deco, i) => frames.push(bankFace({ level: 0, seed: 40 + i, deco })));
  FACE_VARIANTS.forEach((deco, i) => frames.push(bankFace({ level: 1, seed: 60 + i, deco })));
  [null, null, "crack", "fossil"].forEach((deco, i) =>
    frames.push(bankFace({ single: true, seed: 80 + i, deco })),
  );
  return sheet(frames, 8);
}

// --- Props (32x32): MARSH_PROP in src/faille/arenas/goudron.ts -----------------

function reeds(g, k, cattail) {
  const stems = [
    [9, 28, -2],
    [13, 29, 0],
    [17, 28, 1],
    [21, 29, 2],
    [24, 28, 3],
  ];
  g.ellipse(16, 29, 10, 2, P.tarDark);
  for (const [x, y, lean] of stems) {
    const top = 6 + ((x * 7) % 6);
    const tx = x + lean + k * (lean >= 0 ? 1 : -1);
    g.line(x, y, tx, top, M.reedDark);
    g.line(x + 1, y, tx + 1, top + 2, M.reed);
    if (cattail && x % 2) {
      g.rect(tx, top - 4, 2, 5, M.plankDark);
      g.set(tx, top - 4, M.plankLight);
      g.set(tx + 1, top - 6, M.reedDark);
    } else g.set(tx + 1, top, M.reedLight);
  }
  g.line(13, 20, 8 - k, 15, M.reed); // a broken leaf
}

export function marshProp(i) {
  const g = new Img(32, 32);
  const r = rng(i * 31 + 1);
  switch (i) {
    case 0:
    case 1:
      reeds(g, i, false);
      break;
    case 2:
    case 3:
      reeds(g, i - 2, true);
      break;
    case 4: // rotten stump with a shelf fungus
      g.ellipse(16, 27, 10, 3, M.barkDark);
      g.rect(9, 12, 14, 15, M.bark);
      g.rect(7, 22, 3, 5, M.bark);
      g.rect(22, 21, 4, 6, M.bark);
      g.shade(M.bark, M.barkLight, M.barkDark, 1);
      g.ellipse(16, 12, 7, 2.5, M.plankLight);
      g.ring(16, 12, 4, 1, M.plank);
      g.line(12, 15, 12, 25, M.barkDark);
      g.line(18, 16, 19, 25, M.barkDark);
      g.ellipse(22, 17, 4, 1.6, hex("#C9A15A"));
      g.set(20, 16, hex("#E8C77A"));
      break;
    case 5: // mossy boulder streaked with tar
      g.ellipse(16, 20, 11, 8, P.rock);
      g.shade(P.rock, P.rockLight, P.rockDark, 2);
      g.ellipse(13, 14, 6, 2.5, M.moss, "clip");
      g.set(11, 13, M.mossLight);
      g.rect(19, 15, 2, 10, P.tar, "clip");
      sheen(g, 19, 22, 2);
      break;
    case 6: // oil drum sinking in the bog, leaking
      g.ellipse(16, 25, 12, 3.5, P.tar);
      g.rect(9, 9, 14, 15, P.rust);
      g.shade(P.rust, P.rustLight, P.rustDark, 1);
      g.rect(9, 13, 14, 1, P.rustDark);
      g.rect(9, 19, 14, 1, P.rustDark);
      g.ellipse(16, 9, 7, 2, P.rustDark);
      g.ellipse(16, 9, 5, 1.2, P.tar);
      g.rect(12, 15, 8, 3, P.ink);
      g.rect(13, 16, 6, 1, P.sun); // Mazoutor's stencil
      g.rect(21, 10, 2, 10, P.tar);
      sheen(g, 6, 26, 7);
      break;
    case 7: // rusty pipe coming out of the ground, leaking tar
      g.ellipse(6, 23, 4, 2, P.tarDark);
      g.ellipse(26, 26, 5, 2.4, P.tar);
      g.rect(4, 14, 18, 7, P.steelDark);
      g.rect(4, 14, 18, 2, P.steel);
      g.rect(20, 11, 6, 13, P.steel);
      g.rect(20, 11, 6, 1, P.steelLight);
      g.rect(9, 13, 2, 9, P.rust);
      g.rect(15, 15, 3, 3, P.rustDark);
      g.rect(25, 20, 2, 6, P.tar);
      break;
    case 8: // valve standpipe, red wheel
      g.ellipse(16.5, 27, 7, 2.2, P.tar);
      g.rect(14, 8, 5, 19, P.steel);
      g.shade(P.steel, P.steelLight, P.steelDark, 1);
      g.ring(16.5, 9, 4.5, 1.2, P.error);
      g.line(12, 9, 21, 9, P.error);
      g.line(16.5, 5, 16.5, 13, P.error);
      g.rect(13, 18, 7, 2, P.rust);
      g.rect(18, 20, 1, 6, P.tar);
      break;
    case 9: // skull of some marsh beast, flat on the ground
      g.ellipse(14, 20, 6, 4, M.bone);
      g.rect(18, 19, 7, 3, M.bone);
      g.shade(M.bone, null, M.boneDark, 1);
      g.disc(12, 19, 1.4, P.ink);
      g.disc(16, 19, 1.2, P.ink);
      g.line(19, 22, 24, 22, M.boneDark);
      g.line(7, 16, 4, 12, M.boneDark);
      g.line(9, 15, 8, 11, M.boneDark);
      break;
    case 10: // withered lily pads on a slick of tar
      g.ellipse(16, 20, 13, 6, P.tarDark);
      sheen(g, 6, 18, 6, "clip", 1);
      for (const [x, y, rr] of [
        [10, 20, 4],
        [21, 18, 3.4],
        [17, 23, 2.6],
      ]) {
        g.ellipse(x, y, rr, rr * 0.55, M.reedDark);
        g.ellipse(x - 0.4, y - 0.3, rr - 0.8, rr * 0.4, M.reed);
        g.line(x, y, x + rr, y, M.reedDark);
      }
      break;
    case 11: // sickly marsh mushrooms, glowing faintly green
      g.ellipse(16, 28, 8, 2, M.mossDark);
      for (const [x, h] of [
        [11, 9],
        [16, 13],
        [21, 7],
      ]) {
        g.rect(x, 27 - h, 2, h, M.boneDark);
        g.ellipse(x + 1, 27 - h, 4, 2.4, hex("#8FCF5A"));
        g.ellipse(x + 0.5, 26 - h, 2.2, 1, hex("#D4F58A"));
      }
      break;
    case 12: // tipped jerrycan
      g.ellipse(23, 26, 6, 2, P.tar);
      g.rect(8, 16, 15, 9, P.error);
      g.shade(P.error, hex("#FF8AA2"), hex("#A82848"), 1);
      g.rect(20, 13, 3, 3, P.steelDark);
      g.line(10, 18, 18, 23, hex("#A82848"));
      sheen(g, 20, 26, 5);
      break;
    case 13: // Mazoutor's claim sign, crooked
      g.thick(16, 27, 15, 13, 1, M.plankDark);
      g.rect(6, 7, 20, 9, M.plank);
      g.shade(M.plank, M.plankLight, M.plankDark, 1);
      g.rect(9, 9, 11, 1, P.tar);
      g.rect(9, 12, 8, 1, P.tar);
      g.rect(20, 10, 4, 3, P.sun); // the crown sigil
      g.set(20, 9, P.sun);
      g.set(23, 9, P.sun);
      g.rect(6, 15, 3, 3, P.tar);
      break;
    case 14: // marsh lantern on a post (its glow comes from the arena code)
      g.ellipse(16, 28, 6, 2, P.tarDark);
      g.rect(15, 10, 3, 18, M.plankDark);
      g.rect(15, 10, 1, 18, M.plank);
      g.rect(15, 7, 9, 2, M.plankDark);
      g.rect(21, 9, 1, 3, P.steelDark);
      g.rect(19, 12, 5, 7, P.steelDark);
      g.rect(20, 13, 3, 5, M.glowLight);
      g.set(21, 15, P.white);
      break;
    default: // 15: root tangle, flat
      for (let k = 0; k < 4; k++) {
        let x = 4 + r() * 8;
        let y = 14 + r() * 10;
        for (let s = 0; s < 18; s++) {
          g.disc(x, y, 1, M.bark);
          g.set(x, y - 1, M.barkLight);
          x += 1;
          y += r() < 0.5 ? (r() < 0.5 ? 1 : -1) : 0;
        }
      }
      break;
  }
  if (i !== 15 && i !== 10) g.outline(P.ink);
  return g;
}

// --- Drowned trees (64x80), with a baked shadow ------------------------------

export function deadTree(v) {
  const g = new Img(64, 80);
  const r = rng(v * 17 + 5);
  const base = 32;
  const lean = [-3, 4, 1][v];
  g.thick(base, 74, base + lean, 30, 4.5, M.bark);
  g.thick(base - 7, 75, base - 2, 64, 2.4, M.bark); // roots
  g.thick(base + 8, 75, base + 3, 63, 2.4, M.bark);
  // bare twisted branches
  const branch = (x, y, a, len, w) => {
    let cx = x;
    let cy = y;
    for (let s = 0; s < len; s++) {
      a += (r() - 0.5) * 0.5;
      const nx = cx + Math.cos(a) * 3;
      const ny = cy + Math.sin(a) * 3;
      g.thick(cx, cy, nx, ny, Math.max(0.6, w * (1 - s / len)), M.bark);
      cx = nx;
      cy = ny;
      if (s === Math.floor(len / 2) && w > 1.2)
        branch(cx, cy, a + (r() < 0.5 ? 0.9 : -0.9), len / 2, w * 0.6);
    }
  };
  branch(base + lean, 34, -Math.PI / 2 - 0.7, 8, 2.6);
  branch(base + lean, 38, -Math.PI / 2 + 0.8, 8, 2.4);
  branch(base + lean * 0.6, 50, v === 1 ? -0.3 : Math.PI + 0.3, 6, 2);
  g.shade(M.bark, M.barkLight, M.barkDark, 1);
  g.line(base - 1, 70, base + lean * 0.5, 44, M.barkDark);
  g.ellipse(base + lean * 0.4 + 1, 52, 2, 3, P.ink); // a hollow
  g.rect(base - 8, 67, 18, 2, P.tar, "clip"); // where the bog rose
  sheen(g, base - 5, 68, 5, "clip", v);
  for (let k = 0; k < 8; k++) {
    // hanging moss
    const x = 14 + r() * 36;
    const y = 16 + r() * 24;
    if (g.alpha(Math.round(x), Math.round(y)) === 0) continue;
    g.line(x, y + 1, x, y + 4 + r() * 5, M.moss);
  }
  g.outline(P.ink);
  g.ellipse(base + 2, 75, 18, 4, withAlpha(P.ink, 120), "under");
  g.ellipse(base + 1, 75, 12, 3, P.tar, "under");
  return g;
}

// --- The sunken pumpjack (96x96, 4 frames: the head nods, oil spurts) ---------

export function pumpjack(k) {
  const g = new Img(96, 96);
  g.ellipse(48, 84, 38, 8, P.tar);
  g.ellipse(46, 83, 30, 5, P.tarDark);
  // A-frame
  g.thick(30, 82, 46, 34, 2, P.steelDark);
  g.thick(62, 82, 46, 34, 2, P.steelDark);
  g.thick(36, 66, 56, 66, 1.4, P.rustDark);
  // the beam rocks around its pivot (46, 32)
  const a = [-0.2, -0.07, 0.2, 0.07][k];
  const at = (d) => [46 + Math.cos(a) * d, 32 + Math.sin(a) * d];
  const [hx, hy] = at(-32);
  const [tx, ty] = at(26);
  g.line(hx - 4, hy + 12, hx - 4, 78, P.steelLight); // polished rod into the well
  g.thick(hx, hy, tx, ty, 3, P.rust);
  g.thick(hx, hy - 2, hx - 4, hy + 10, 4.5, P.rust); // horse head
  g.disc(tx + 4, ty + 8, 8, P.steelDark); // counterweight
  g.disc(tx + 4, ty + 8, 5, P.steel);
  g.line(tx + 4, ty + 8, 74, 72, P.steelDark);
  g.shade(P.rust, P.rustLight, P.rustDark, 1);
  g.disc(46, 32, 2.5, P.steelLight);
  // well head
  g.rect(hx - 9, 74, 10, 8, P.steelDark);
  g.rect(hx - 10, 72, 12, 3, P.steel);
  // motor box with a red warning lamp
  g.rect(66, 64, 18, 16, P.steelDark);
  g.rect(66, 64, 18, 2, P.steel);
  g.rect(69, 69, 12, 1, P.rustDark);
  g.rect(69, 73, 12, 1, P.rustDark);
  g.disc(80, 61, 2, k % 2 ? P.error : hex("#8A2040"));
  g.rect(26, 79, 60, 2, P.tar, "clip"); // sunk half in the bog
  g.outline(P.ink);
  if (k >= 2) {
    // oil spurting out of the well with the stroke
    const y0 = 68 - (k === 2 ? 4 : 0);
    g.disc(hx - 4, y0, 2, P.tar);
    g.disc(hx - 8, y0 + 3, 1.4, P.tar);
    g.set(hx - 4, y0 - 1, P.teal);
  }
  sheen(g, 30, 84, 10, "clip", k);
  g.ellipse(50, 86, 42, 8, withAlpha(P.ink, 110), "under");
  return g;
}

// --- Islands: raised hummocks (96x64 flat decals) ------------------------------

export function island(v) {
  const g = new Img(96, 64);
  const r = rng(v * 13 + 2);
  // wet muddy bank around a grassy top
  g.ellipse(48, 34, 44, 23, M.peat);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    g.disc(48 + Math.cos(a) * 40, 34 + Math.sin(a) * 19, 4 + r() * 3, M.peat);
  }
  g.ellipse(48, 31, 39, 18, M.clayLight);
  g.ellipse(48, 30, 37, 16, M.moss);
  for (let k = 0; k < 50; k++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    g.disc(
      48 + Math.cos(a) * d * 33,
      30 + Math.sin(a) * d * 13,
      1 + r() * 2,
      r() < 0.5 ? M.mossDark : M.mossLight,
    );
  }
  for (let k = 0; k < 10; k++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    tuft(g, 48 + Math.cos(a) * d * 30, 32 + Math.sin(a) * d * 11);
  }
  // the dark wet foot of the bank
  for (let x = 0; x < 96; x++)
    for (let y = 36; y < 64; y++) if (g.is(x, y, M.peat)) g.set(x, y, M.peatDark);
  // the only flowers of the marsh: hope grows on the islets
  g.set(38, 27, P.sun);
  g.set(37, 27, P.sunLight);
  g.set(61, 32, P.white);
  g.set(55, 24, P.primary);
  if (v) {
    // a flat stone at the heart of the islet
    g.ellipse(50, 30, 9, 4.5, P.rockDark);
    g.ellipse(50, 29, 8, 3.6, P.rock);
    g.ellipse(48, 28, 4, 1.4, P.rockLight);
  }
  g.outline(P.ink);
  return g;
}

// --- Particles (16x16): MARSH_FX in src/faille/arenas/goudron.ts -----------------

export function marshFx(i) {
  const g = new Img(16, 16);
  const soft = (r, c, a = 255) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const t = Math.hypot(x + 0.5 - 8, y + 0.5 - 8) / r;
        if (t < 1) g.set(x, y, withAlpha(c, a * (1 - t) * (1 - t)));
      }
  };
  switch (i) {
    case 0: // will-o'-wisp: pale green core in a soft halo
      soft(7, hex("#9FF2C0"), 200);
      g.disc(8, 8, 1.6, P.white);
      break;
    case 1: // oily bubble, rainbow rim
      g.ring(8, 8, 3, 1, P.tarLight);
      g.set(6, 6, P.primary);
      g.set(7, 5, P.data);
      g.set(9, 5, P.teal);
      g.set(10, 6, P.sun);
      g.set(7, 7, P.white);
      break;
    case 2: // Sol's sniff mark: a golden paw print
      g.ellipse(8, 10, 2.6, 2, P.sun);
      for (const [x, y] of [
        [4.5, 6.5],
        [7, 4.5],
        [9.5, 4.5],
        [12, 6.5],
      ])
        g.disc(x, y, 1.1, P.sunLight);
      g.set(8, 10, P.sunLight);
      break;
    case 3: // sun spark: Sol's light trail, the shafts of light
      soft(5, P.sunLight, 230);
      g.rect(7, 5, 2, 6, P.white);
      g.rect(5, 7, 6, 2, P.white);
      break;
    case 4: // reed fluff drifting on the wind
      g.set(8, 8, M.reedLight);
      g.set(7, 7, withAlpha(P.white, 180));
      g.set(9, 7, withAlpha(P.white, 180));
      g.set(8, 6, withAlpha(P.white, 140));
      break;
    case 5: // tar droplet with a hot rim (bombs and shots bursting)
      g.disc(8, 8, 2.6, M.glow);
      g.disc(8, 8, 1.9, P.tar);
      g.set(7, 7, P.tarLight);
      break;
    default: // 6: rain drop for the Arrosoir
      g.rect(7, 3, 2, 8, withAlpha(P.waterLight, 230));
      g.set(7, 3, P.white);
      g.rect(8, 10, 1, 1, P.water);
      break;
  }
  return g;
}

// --- Trap: the oil puddle that wells up (48x24) ---------------------------------
// 0-2 welling up (bubbles, then a spreading slick), 3-4 active and glossy

export function trapPuddle(k) {
  const g = new Img(48, 24);
  const r = rng(77);
  if (k < 3) {
    const s = 0.35 + k * 0.3;
    g.ellipse(24, 12, 18 * s, 7 * s, withAlpha(P.tar, 150 + k * 40));
    for (let i = 0; i < 3 + k * 2; i++) {
      const x = 24 + (r() - 0.5) * 30 * s;
      const y = 12 + (r() - 0.5) * 10 * s;
      g.ring(x, y, 1.6 + r(), 0.8, P.tarLight);
      g.set(x - 0.5, y - 1, i % 2 ? P.teal : P.primary);
    }
    return g;
  }
  g.ellipse(24, 12, 20, 8, P.tarDark);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    g.disc(24 + Math.cos(a) * 17, 12 + Math.sin(a) * 6, 2.5 + r() * 1.5, P.tarDark);
  }
  g.ellipse(23, 11, 16, 6, P.tar);
  g.ellipse(20, 9, 8, 2, P.tarLight);
  // the rainbow film drifts between the two frames
  const o = k === 3 ? 0 : 3;
  sheen(g, 12 + o, 10, 10, "clip", k);
  sheen(g, 22 - o, 14, 9, "clip", k + 2);
  g.ring(31 - o, 12, 1.6, 0.8, P.tarLight);
  g.set(14, 8, P.white);
  g.outline(P.ink);
  return g;
}

// =============================================================================
// Monsters (frame orders: the *_F tables in src/faille/enemies/petrole.ts)
// =============================================================================

// Cracheur de goudron (32x32): a squat tar chimney with a funnel snout.
// 0-3 hop, 4-5 inhale (body swells, throat glows), 6 spit, 7 recoil.
export function cracheur(i) {
  const g = new Img(32, 32);
  const hop = i < 4 ? [0, -2, -3, -1][i] : 0;
  const swell = i === 4 ? 1 : i === 5 ? 2 : i === 6 ? -1 : 0;
  const recoil = i === 7 ? -1 : 0;
  const by = 22 + hop;
  g.ellipse(16, 27, 10 + hop * 0.6, 3, P.tar); // its puddle stays on the ground
  if (hop < 0) {
    g.rect(11, by + 3, 2, 3 - hop, P.tar);
    g.rect(19, by + 3, 2, 3 - hop, P.tar);
  }
  g.ellipse(16, by - 2, 8 + swell, 7 + swell * 0.5, P.tar);
  g.rect(12 - swell * 0.5, by - 12, 8 + swell, 9, P.tar);
  // funnel snout pointing up and forward (faces right, flipped for left)
  g.thick(20, by - 9, 25 + recoil, by - 14, 2.6, P.tar);
  g.ellipse(26 + recoil, by - 15, 3, 3.2, P.tar);
  g.shade(P.tar, P.tarLight, P.tarDark, 1);
  glossArc(g, 16, by - 6, 8, 9);
  tarGloss(g, 11, by - 10, 4, i);
  g.ring(26 + recoil, by - 15, 3.2, 1, P.rust); // a rusty funnel for a mouth
  g.set(24 + recoil, by - 17, P.rustLight);
  // throat: dark, glowing orange while it gathers the shot
  const hot = i >= 4 && i <= 6;
  g.disc(26 + recoil, by - 15, 1.8, hot ? M.glow : P.tarDark);
  if (i === 5 || i === 6) g.set(26 + recoil, by - 15, M.glowLight);
  // one big angry eye, one squinting; rusty rivets
  const ey = by - 6;
  g.ellipse(14, ey, 2.4, 2.6, P.white);
  g.rect(15, ey, 1, 2, P.error);
  g.line(11, ey - 4, 16, ey - 2, P.tarDark);
  g.line(18, ey, 20, ey, P.white);
  g.set(19, ey + 1, P.error);
  g.set(12, by + 1, P.rust);
  g.set(20, by + 1, P.rust);
  g.rect(24 + recoil, by - 12, 1, 3 + (i % 2), P.tar); // drool
  g.outline(P.ink);
  if (i === 6) {
    // muzzle burst
    g.disc(29, by - 17, 2, M.glowLight);
    g.set(30, by - 20, M.glow);
    g.set(31, by - 16, M.glow);
  }
  if (i === 4 || i === 5) {
    // sucking air in
    g.set(30, by - 19 + i - 4, withAlpha(P.white, 170));
    g.set(30, by - 13, withAlpha(P.white, 120));
  }
  return g;
}

// Tar shot: a dark glob with a bright orange rim, 2 frames
export function tarShot(k) {
  const g = new Img(16, 16);
  g.disc(8, 8, 4.2, M.glow);
  g.disc(8, 8, 3.4, k ? M.glowLight : M.glow);
  g.disc(8, 8, 2.6, P.tarDark);
  g.disc(7.5, 7.5, 1.8, P.tar);
  g.set(7, 7, P.teal);
  g.set(k ? 4 : 12, k ? 11 : 4, withAlpha(M.glow, 180));
  return g;
}

// La Grosse Flaque (64x48): a huge lazy puddle with a face.
// 0-3 ooze, 4-5 hit wobble, 6-7 split into three lobes.
export function grosseFlaque(i) {
  const g = new Img(64, 48);
  const w = i < 4 ? [0, 1.5, 0, -1.5][i] : i === 4 ? 3 : i === 5 ? -2 : 0;
  const split = i >= 6 ? i - 5 : 0;
  const cy = 32;
  if (split) {
    const d = 6 + split * 5;
    for (const [x, y] of [
      [32 - d, cy + 4],
      [32 + d, cy + 4],
      [32, cy - 4 - split * 2],
    ])
      g.ellipse(x, y, 12 - split, 8 - split * 0.5, P.tar);
    g.ellipse(32, cy + 1, 12 - split * 3, 6, P.tar);
  } else {
    g.ellipse(32, cy + 6, 28 + w, 9 - w * 0.4, P.tar);
    g.ellipse(32, cy - 3 + w * 0.3, 21 - w * 0.6, 13 - w * 0.5, P.tar);
    for (const x of [8, 15, 48, 54])
      g.rect(x + (x > 32 ? w : -w), cy + 12, 2, 2 + ((x + i) % 3), P.tar);
  }
  g.shade(P.tar, P.tarLight, P.tarDark, 2);
  if (!split) glossArc(g, 32, cy - 3 + w * 0.3, 21, 13);
  g.ring(22, cy - 10 + w, 2, 0.9, P.tarLight); // bubbles on its back
  g.ring(43, cy - 8, 1.5, 0.8, P.tarLight);
  tarGloss(g, 18, cy - 9, 7, i);
  tarGloss(g, 38, cy + 5, 6, i + 1);
  if (!split) {
    // half-lidded eyes, a wide wobbly grin
    const ey = cy - 4 + w * 0.3;
    const hurt = i === 4 || i === 5;
    for (const x of [24, 40]) {
      g.ellipse(x, ey, 3.6, 3.2, P.white);
      g.rect(x - 3, ey - 3, 7, 2, P.tarDark);
      g.rect(x - (x < 32 ? 0 : 1), ey, 2, 2, P.error);
      if (hurt) g.rect(x - 3, ey - 1, 7, 2, P.tarDark);
    }
    g.ellipse(32, ey + 8, 7, 2 + (i % 2), P.tarDark);
    g.rect(28, ey + 7, 2, 2, P.white);
    g.rect(34, ey + 7, 2, 2, P.white);
  } else {
    // each lobe gets a startled pair of eyes
    const d = 6 + split * 5;
    for (const [x, y] of [
      [32 - d, cy + 2],
      [32 + d, cy + 2],
      [32, cy - 6 - split * 2],
    ]) {
      g.rect(x - 3, y, 2, 2, P.white);
      g.rect(x + 1, y, 2, 2, P.white);
    }
  }
  g.outline(P.ink);
  return g;
}

// Flaquette (32x24): a third of the Grosse Flaque, hurrying back to the others
export function flaquette(i) {
  const g = new Img(32, 24);
  const w = [0, 1, 0, -1][i];
  g.ellipse(16, 17, 11 + w, 4.5 - w * 0.4, P.tar);
  g.ellipse(16, 13 - w * 0.4, 7 - w * 0.5, 5.5, P.tar);
  g.rect(6 - w, 18, 2, 2 + (i % 2), P.tar);
  g.shade(P.tar, P.tarLight, P.tarDark, 1);
  glossArc(g, 16, 13, 7, 5.5);
  tarGloss(g, 12, 10, 4, i);
  g.ellipse(13, 13, 1.8, 2, P.white);
  g.ellipse(19, 13, 1.8, 2, P.white);
  g.set(14, 13, P.error);
  g.set(20, 13, P.error);
  g.ellipse(16, 17, 1.6, 1, P.tarDark); // a worried "o"
  g.outline(P.ink);
  return g;
}

// Le Grand Gluant (96x96): a mountain of tar with the sun trapped inside.
// 0-3 ooze, 4-6 bomb (wind-up, throw, recover), 7-8 absorb (gaping, inhaling),
// 9-10 Marée noire (rearing up, slamming down), 11 hurt.
export function grandGluant(i) {
  const g = new Img(96, 96);
  const bob = i < 4 ? [0, 1, 0, -1][i] : 0;
  const rear = i === 9 ? -6 : i === 10 ? 3 : i === 4 ? -2 : 0;
  const cy = 60 + bob;
  // the sticky skirt
  g.ellipse(48, 82, i === 10 ? 46 : 42, i === 10 ? 12 : 10, P.tar);
  for (const x of [10, 20, 32, 62, 74, 85]) g.rect(x, 86, 3, 3 + ((x + i) % 4), P.tar);
  // body mound and head
  g.ellipse(48, cy + 6, 36, 21 - rear * 0.5, P.tar);
  g.ellipse(48, cy - 14 + rear, 26, 22, P.tar);
  // drippy crown
  for (const [x, h] of [
    [32, 8],
    [40, 12],
    [48, 15],
    [56, 11],
    [64, 7],
  ])
    g.thick(x, cy - 32 + rear, x + (i === 8 ? (48 - x) * 0.2 : 0), cy - 32 + rear - h, 2.4, P.tar);
  // arms: the throwing arm on the right, both up to call the tide
  if (i === 4) g.thick(76, cy, 86, cy - 28, 5, P.tar);
  else if (i === 5) g.thick(76, cy - 2, 92, cy - 12, 4.5, P.tar);
  else if (i === 9) {
    g.thick(22, cy - 2, 8, cy - 34, 5, P.tar);
    g.thick(74, cy - 2, 88, cy - 34, 5, P.tar);
  } else if (i === 10) {
    g.thick(18, cy + 4, 4, cy + 20, 5.5, P.tar);
    g.thick(78, cy + 4, 92, cy + 20, 5.5, P.tar);
  } else {
    g.thick(16, cy, 9, cy + 14 + bob, 5, P.tar);
    g.thick(80, cy, 87, cy + 14 - bob, 5, P.tar);
  }
  // a rusty pipe stuck in its back
  g.thick(66, cy - 28 + rear, 74, cy - 44 + rear, 2.6, P.rust);
  g.rect(71, cy - 48 + rear, 7, 4, P.rustDark);
  g.shade(P.rust, P.rustLight, P.rustDark, 1);
  g.shade(P.tar, P.tarLight, P.tarDark, 2);
  // oily rainbow skin, wet highlights, and the sun glowing through cracks
  glossArc(g, 48, cy - 14 + rear, 26, 22);
  glossArc(g, 48, cy + 6, 36, 21);
  for (const [x0, y0, x1, y1] of [
    [30, cy + 8, 36, cy + 16],
    [36, cy + 16, 34, cy + 22],
    [62, cy + 6, 66, cy + 14],
  ]) {
    g.line(x0, y0, x1, y1, P.sunDark, "clip");
    g.set(x1, y1, P.sun, "clip");
  }
  tarGloss(g, 30, cy - 26 + rear, 9, i);
  tarGloss(g, 22, cy + 4, 7, i + 1);
  tarGloss(g, 58, cy + 12, 8, i + 2);
  g.ring(70, cy - 2, 2.5, 1, P.tarLight);
  g.ring(26, cy - 10 + rear, 1.8, 0.8, P.tarLight);
  // eyes: golden, the sun trapped inside (it will become Sol)
  const ey = cy - 16 + rear;
  for (const [x, s] of [
    [38, -1],
    [58, 1],
  ]) {
    if (i === 11) {
      g.line(x - 4, ey - 1, x + 4, ey + 1, P.sun);
      g.line(x - 4, ey + 1, x + 4, ey - 1, P.sunDark);
      continue;
    }
    g.ellipse(x, ey, 5.5, 5, P.sunDark);
    g.ellipse(x, ey, 4.5, 4, P.sun);
    g.ellipse(x - 1, ey - 1, 2, 1.6, P.sunLight);
    g.rect(x - 1 + s, ey, 2, 3, P.tarDark);
    g.thick(x - 6 * s, ey - 8, x + 3 * s, ey - 5, 1.2, P.tarDark); // brows
  }
  const my = cy + rear;
  if (i === 7 || i === 8) {
    // gaping vortex, sucking the puddles in
    const r0 = i === 7 ? 6 : 9;
    g.ellipse(48, my + 2, r0 + 3, r0, P.tarDark);
    g.ellipse(48, my + 2, r0, r0 - 3, P.ink);
    g.ring(48, my + 2, r0 - 1, 1, P.data);
    g.set(48, my + 2, P.sun);
  } else if (i === 5 || i === 9 || i === 11) {
    // roaring
    g.ellipse(48, my + 1, 10, 6, P.tarDark);
    for (let x = 40; x < 57; x += 4) g.rect(x, my - 4, 2, 2, P.white);
    g.ellipse(48, my + 4, 5, 2, P.error);
  } else {
    // a sticky sneer with drooling strings
    g.rect(38, my, 20, 3, P.tarDark);
    for (let x = 39; x < 57; x += 4) g.rect(x, my, 2, 2, P.white);
    g.rect(42, my + 3, 1, 4 + (i % 2), P.tarDark);
    g.rect(53, my + 3, 1, 3 + ((i + 1) % 2), P.tarDark);
  }
  g.outline(P.ink);
  // smoke from the pipe
  g.disc(76, cy - 53 + rear - (i % 4), 3 + (i % 3), withAlpha(P.smoke, 150));
  g.disc(80, cy - 59 + rear - (i % 4), 2, withAlpha(P.smoke, 100));
  if (i === 4) {
    // the bomb in its fist
    g.disc(87, cy - 31, 5, M.glow);
    g.disc(87, cy - 31, 4, P.tarDark);
    g.set(86, cy - 33, P.teal);
  }
  if (i === 8)
    for (const [x, y] of [
      [14, cy - 4],
      [82, cy - 6],
      [24, cy + 18],
      [72, cy + 20],
    ])
      g.line(x, y, x + (48 - x) * 0.25, y + (my - y) * 0.25, withAlpha(P.dataLight, 200));
  return g;
}

// Tar bomb: a fat dark ball with a hot orange rim and a fuse spark, 2 frames
export function gluantBomb(k) {
  const g = new Img(16, 16);
  g.disc(8, 9, 5.5, M.glow);
  g.disc(8, 9, 4.8, P.tarDark);
  g.disc(7.4, 8.4, 3.8, P.tar);
  g.set(6, 7, P.teal);
  g.set(7, 6, P.primary);
  g.set(5, 7, P.white);
  g.line(10, 4, 12, 2, M.plankDark);
  g.disc(12.5, 1.5, k ? 1.5 : 1, k ? M.glowLight : M.glow);
  return g;
}

// =============================================================================
// Sol, le Chien Soleil (32x32), faces right (SOL_F in src/faille/companions/sol.ts).
// 0-1 idle (tail wag), 2-5 run, 6-8 bite (lunge, snap, back), 9-10 sniff,
// 11-12 Éclat solaire (rearing, blazing).
// =============================================================================

export function sol(i) {
  const g = new Img(32, 32);
  const run = i >= 2 && i <= 5 ? i - 2 : -1;
  const bite = i >= 6 && i <= 8 ? i - 6 : -1;
  const sniff = i === 9 || i === 10;
  const blaze = i === 11 || i === 12;
  const bob = run >= 0 ? [0, -1, 0, 1][run] : i === 1 ? -1 : 0;
  const lunge = bite === 0 ? 1 : bite === 1 ? 3 : 0;
  const rearY = blaze ? -2 : 0;
  const bx = 13 + lunge;
  const by = 21 + bob;
  const headDown = sniff ? 4 : 0;

  // tail: a little sun flame, brighter when happy
  const wag = i === 1 || run === 1 || run === 3 ? 2 : 0;
  g.thick(bx - 7, by - 2, bx - 10, by - 7 - wag + rearY, 1.4, P.sunDark);
  g.disc(bx - 10.5, by - 8 - wag + rearY, 2.2, P.sunLight);

  // legs: far pair darker, near pair bright
  const sw = run >= 0 ? [2, 0, -2, 0][run] : 0;
  for (const [ox, s, c] of [
    [-5, -sw, P.sunDark],
    [4, sw, P.sunDark],
    [-4, sw, P.sun],
    [5, -sw, P.sun],
  ]) {
    g.thick(bx + ox, by + 1, bx + ox + s, by + 6 - (bite === 1 && ox > 0 ? 1 : 0), 1.1, c);
  }
  g.ellipse(bx, by + rearY * 0.5, 8, 5, P.sun); // body
  // head, low on a short neck
  const hx = bx + 8;
  const hy = by - 5 + headDown + rearY * 1.5;
  g.thick(bx + 4, by - 1 + rearY * 0.5, hx - 1, hy + 1, 3, P.sun);
  g.ellipse(hx, hy, 4.5, 4, P.sun);
  // short round muzzle and jaw
  const jaw = bite === 1 ? 2 : blaze ? 1.5 : 0;
  g.ellipse(hx + 4, hy + 1.5, 2.6, 2, P.sunLight);
  // pointed ears, and a short mane of sunbeams behind the head
  const up = blaze ? 1 : 0;
  for (const [ax, ay, c] of [
    [-2, -8, P.sunDark],
    [1, -8.5, P.sun],
  ]) {
    g.thick(hx + ax - 1, hy - 3, hx + ax, hy + ay - up, 1.1, c);
    g.set(hx + ax, hy + ay - up, P.sunLight);
  }
  for (const [ax, ay] of [
    [-5, -5],
    [-6, -2],
    [-5.5, 1],
  ])
    g.line(hx - 3, hy - 1, hx + ax, hy + ay - up, P.sunDark);
  g.shade(P.sun, P.sunLight, P.sunDark, 1);
  g.ellipse(bx + 6, by + rearY * 0.5, 2, 2.4, P.sunLight); // chest fluff
  if (jaw) {
    g.rect(hx + 2, hy + 2.5, 5, jaw, P.error);
    g.ellipse(hx + 4, hy + 3 + jaw, 2.4, 1, P.sunLight);
    g.set(hx + 5, hy + 2.5, P.white);
  }
  g.rect(hx + 6, hy, 1, 1, P.ink); // nose
  if (bite === 1 || sniff) g.rect(hx + 1, hy - 1, 2, 1, P.ink); // squinting
  else {
    g.rect(hx + 1, hy - 2, 2, 2, P.ink);
    g.set(hx + 1, hy - 2, P.white);
  }
  // leaf collar from Mère Nature
  g.rect(hx - 3, hy + 3, 2, 2, P.leaf);
  g.set(hx - 3, hy + 3, P.leafLight);
  g.outline(P.ink);
  // the tail tip glows past the outline
  g.set(bx - 11, by - 9 - wag + rearY, P.white);
  if (sniff) {
    g.set(hx + 10, hy + 2 + (i - 9), withAlpha(P.white, 170));
    g.set(hx + 11, hy + (i - 9), withAlpha(P.white, 120));
  }
  if (blaze) {
    const n = i === 12 ? 7 : 5;
    const r1 = i === 12 ? 12 : 9;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * 2;
      g.line(
        hx + Math.cos(a) * 7,
        hy + Math.sin(a) * 6,
        hx + Math.cos(a) * r1,
        hy + Math.sin(a) * (r1 - 1),
        P.sunLight,
      );
    }
  }
  return g;
}

// =============================================================================
// Arms: the Arrosoir de Pluie's little cloud (48x32): gathering, pouring x2
// =============================================================================

export function rainCloud(k) {
  const g = new Img(48, 32);
  const puff = k === 0 ? -1.5 : 0;
  const base = hex("#C8E0F8");
  const dark = hex("#7FA4D6");
  for (const [x, y, r] of [
    [14, 15, 7],
    [24, 11, 9],
    [34, 15, 7],
    [19, 18, 6],
    [30, 18, 6],
  ])
    g.disc(x, y, r + puff, base);
  g.shade(base, P.white, dark, 2);
  // a cheerful face: Mère Nature's little cloud
  const blink = k === 2;
  g.rect(20, 14, 2, blink ? 1 : 2, P.ink);
  g.rect(27, 14, 2, blink ? 1 : 2, P.ink);
  g.line(22, 18, 26, 18, dark);
  g.set(18, 17, P.pinkLight);
  g.set(30, 17, P.pinkLight);
  g.outline(P.waterDark);
  if (k > 0) for (let x = 12; x < 38; x += 4) g.rect(x, 25 + ((x + k * 3) % 5), 1, 3, P.waterLight);
  return g;
}

const frames = (n, draw, cols = n) => sheet(range(n).map(draw), cols);

export const SHEETS = {
  tiles: {
    "goudron-floor": { img: sheet(FLOOR_TILES.map(floorTile), 8), frame: [32, 32], normal: "tile" },
    "goudron-walls": { img: wallsSheet(), frame: [32, 32], normal: "sprite" },
  },
  props: {
    "goudron-props": { img: frames(16, marshProp, 8), frame: [32, 32], normal: "sprite" },
    "goudron-trees": { img: frames(3, deadTree), frame: [64, 80], normal: "sprite" },
    "goudron-pump": { img: frames(4, pumpjack), frame: [96, 96], normal: "sprite" },
    "goudron-island": { img: frames(2, island), frame: [96, 64], normal: "sprite" },
    "goudron-puddle": { img: frames(5, trapPuddle), frame: [48, 24], normal: "sprite" },
  },
  fx: {
    "goudron-fx": { img: frames(7, marshFx), frame: [16, 16] },
    "rain-cloud": { img: frames(3, rainCloud), frame: [48, 32] },
  },
  enemies: {
    cracheur: { img: frames(8, cracheur, 4), frame: [32, 32], normal: "sprite" },
    "tar-shot": { img: frames(2, tarShot), frame: [16, 16] },
    "grosse-flaque": { img: frames(8, grosseFlaque, 4), frame: [64, 48], normal: "sprite" },
    flaquette: { img: frames(4, flaquette), frame: [32, 24], normal: "sprite" },
    "grand-gluant": { img: frames(12, grandGluant, 4), frame: [96, 96], normal: "sprite" },
    "gluant-bomb": { img: frames(2, gluantBomb), frame: [16, 16] },
  },
  companions: {
    sol: { img: frames(13, sol, 7), frame: [32, 32], normal: "sprite" },
  },
};
