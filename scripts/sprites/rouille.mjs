// Port Rouillé (Huile): the harbour at night (quay concrete, docks, black oily
// water, rusty sheet-metal walls, cranes, containers, sodium lamps, the dark
// lighthouse), the Huile family (Rouilleux, Pince rouillée, le Remorqueur, la
// Chaudière Folle), Ondine, la Loutre des Marées, the Filet des Marées icon and
// the oil effects of the trap.
//
// Exports SHEETS: type folder -> sheet key -> { img, frame, normal? }, merged
// into the generator's table. Keys must be unique across all territories:
// prefix arena-specific sheets with the territory id.

import { Img, P, hex, recolor, rng, sheet, withAlpha } from "./core.mjs";
import { wallsSheet } from "./tiles.mjs";

const range = (n) => [...Array(n).keys()];
const frames = (n, draw, cols = n) => sheet(range(n).map(draw), cols);

// Harbour palette, night-tinted
const C = {
  conc: hex("#3E3A50"),
  concB: hex("#433E57"),
  concLight: hex("#58526F"),
  concDark: hex("#2A2738"),
  concSeam: hex("#1B1927"),
  plank: hex("#5C4034"),
  plankB: hex("#523829"),
  plankLight: hex("#7C5845"),
  plankDark: hex("#3A2722"),
  plankSeam: hex("#170E16"),
  sea: hex("#0A0918"),
  seaMid: hex("#15142C"),
  seaLight: hex("#2A2A55"),
  oil: hex("#0F0A15"),
  oilB: hex("#211828"),
  oilLight: hex("#3A2E46"),
  sodium: hex("#FFAE45"),
  sodiumLight: hex("#FFE6A8"),
  red: hex("#8C2E2B"),
  redLight: hex("#B5483A"),
  redDark: hex("#5A1C20"),
  cteal: hex("#2C676D"),
  ctealLight: hex("#42908E"),
  ctealDark: hex("#1C434E"),
  cblue: hex("#33417A"),
  cblueLight: hex("#4B5E9F"),
  cblueDark: hex("#212A55"),
  iron: hex("#2A2836"),
  ironLight: hex("#4C4962"),
  ironDark: hex("#18161F"),
  brass: hex("#C9963A"),
  brassLight: hex("#F0CB72"),
  brassDark: hex("#7E561E"),
  weed: hex("#3D7448"),
  weedLight: hex("#6CB46A"),
  weedDark: hex("#24472F"),
  otter: hex("#3DE0C8"),
  otterLight: hex("#9FF2E4"),
  otterDark: hex("#1F9F95"),
  otterDeep: hex("#14686E"),
  belly: hex("#D8FBF1"),
  nose: hex("#2B1B3A"),
  furnace: hex("#FF7A2A"),
  furnaceLight: hex("#FFD34E"),
  boiler: hex("#7A3A2A"),
  boilerLight: hex("#A85A3C"),
  boilerDark: hex("#4A2220"),
};

// A few rust flecks and streaks over the opaque pixels of a region
function rustify(g, r, x, y, w, h, n) {
  for (let i = 0; i < n; i++) {
    const px = x + Math.floor(r() * w);
    const py = y + Math.floor(r() * h);
    const c = r() < 0.5 ? P.rust : r() < 0.6 ? P.rustDark : P.rustLight;
    g.set(px, py, c, "clip");
    if (r() < 0.4) g.set(px, py + 1, P.rustDark, "clip");
  }
}

// -----------------------------------------------------------------------------
// Floor: quay concrete, rails, docks (frame order = RTILE in rouille.ts)
// -----------------------------------------------------------------------------

function concSlab(g, r, x, y, w, h) {
  const c = r() < 0.5 ? C.conc : C.concB;
  g.rect(x, y, w, h, C.concSeam);
  g.rect(x + 1, y + 1, w - 1, h - 1, c);
  g.rect(x + 1, y + 1, w - 2, 1, C.concLight);
  g.rect(x + 1, y + 1, 1, h - 2, C.concLight);
  g.rect(x + 1, y + h - 1, w - 1, 1, C.concDark);
  g.rect(x + w - 1, y + 1, 1, h - 1, C.concDark);
  // aggregate speckles
  for (let i = 0; i < (w * h) / 18; i++) {
    const px = x + 2 + Math.floor(r() * (w - 3));
    const py = y + 2 + Math.floor(r() * (h - 3));
    g.set(px, py, r() < 0.55 ? C.concDark : C.concLight);
  }
}

function concTile(seed, split = 0) {
  const g = new Img(32, 32);
  const r = rng(seed);
  if (split === 0) concSlab(g, r, 0, 0, 32, 32);
  else if (split === 1) {
    concSlab(g, r, 0, 0, 32, 16);
    concSlab(g, r, 0, 16, 20, 16);
    concSlab(g, r, 20, 16, 12, 16);
  } else {
    concSlab(g, r, 0, 0, 16, 32);
    concSlab(g, r, 16, 0, 16, 20);
    concSlab(g, r, 16, 20, 16, 12);
  }
  return g;
}

function plankTile(seed, kind = 0) {
  const g = new Img(32, 32);
  const r = rng(seed);
  // planks run east-west, 8 px wide, staggered butt joints
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    const c = r() < 0.5 ? C.plank : C.plankB;
    g.rect(0, y, 32, 8, c);
    g.rect(0, y, 32, 1, C.plankLight);
    g.rect(0, y + 6, 32, 1, C.plankDark);
    g.rect(0, y + 7, 32, 1, C.plankSeam);
    const joint = 4 + Math.floor(r() * 24);
    g.rect(joint, y, 1, 7, C.plankSeam);
    g.set(joint + 1, y + 1, C.plankLight);
    // grain and nails
    for (let i = 0; i < 4; i++) {
      const gx = Math.floor(r() * 28);
      g.rect(gx, y + 2 + Math.floor(r() * 4), 3 + Math.floor(r() * 4), 1, C.plankDark);
    }
    g.set(joint - 2, y + 3, C.ironLight);
    g.set(joint + 3, y + 3, C.ironLight);
  }
  if (kind === 1) {
    // a missing board: black water shows through the gap
    g.rect(6, 9, 18, 6, C.sea);
    g.rect(6, 9, 18, 1, C.plankSeam);
    g.set(10, 12, P.teal);
    g.set(11, 12, P.primary);
    g.set(18, 11, C.seaLight);
  } else if (kind === 2) {
    // oily footprints and a coil of wet rope stain
    g.ellipse(20, 20, 6, 3, withAlpha(C.oil, 170));
    g.set(17, 19, P.teal);
    g.set(18, 19, P.data);
    g.set(22, 21, P.primary);
  }
  return g;
}

export function rouilleTile(i) {
  const r = rng(i * 313 + 7);
  let g;
  switch (i) {
    case 0:
      return concTile(21, 0);
    case 1:
      return concTile(22, 1);
    case 2:
      return concTile(23, 2);
    case 3: // crack
      g = concTile(24, 0);
      g.line(3, 5, 11, 12, C.concSeam);
      g.line(11, 12, 10, 22, C.concSeam);
      g.line(11, 12, 23, 16, C.concSeam);
      g.line(23, 16, 29, 27, C.concSeam);
      g.set(12, 13, C.concLight);
      return g;
    case 4: // oil stain with a rainbow sheen
      g = concTile(25, 1);
      g.ellipse(15, 17, 10, 6, C.oil);
      g.ellipse(24, 22, 4, 2.5, C.oil);
      g.ellipse(14, 16, 7, 3.5, C.oilB);
      g.line(9, 15, 13, 13, P.primary);
      g.line(14, 13, 17, 13, P.data);
      g.line(18, 14, 20, 15, P.teal);
      g.set(25, 21, P.teal);
      return g;
    case 5: // rust streak from an old bollard bolt
      g = concTile(26, 2);
      g.disc(9, 8, 2, C.ironDark);
      g.set(8, 7, C.ironLight);
      for (let y = 10; y < 26; y++)
        g.set(9 + Math.round(Math.sin(y * 0.6)), y, y < 18 ? P.rust : P.rustDark);
      g.rect(10, 11, 1, 8, P.rustDark);
      return g;
    case 6: // drain grate
      g = concTile(27, 0);
      g.rect(8, 10, 16, 12, C.ironDark);
      for (let x = 9; x < 24; x += 3) g.rect(x, 11, 1, 10, C.ironLight);
      g.rect(8, 10, 16, 1, C.iron);
      g.set(13, 18, P.teal);
      return g;
    case 7: // manhole cover
      g = concTile(28, 0);
      g.disc(16, 16, 10, C.ironDark);
      g.disc(16, 16, 9, C.iron);
      g.ring(16, 16, 6, 1, C.ironDark);
      for (let k = 0; k < 5; k++) g.rect(11, 12 + k * 2, 10, 1, C.ironLight);
      rustify(g, r, 6, 6, 20, 20, 12);
      return g;
    case 8: // rails, east-west
      g = concTile(29, 1);
      for (let x = 2; x < 32; x += 6) g.rect(x, 9, 3, 15, C.plankDark);
      for (const y of [11, 20]) {
        g.rect(0, y, 32, 2, C.ironLight);
        g.rect(0, y + 2, 32, 1, C.ironDark);
        g.rect(0, y, 32, 1, P.steelLight);
      }
      rustify(g, r, 0, 9, 32, 15, 8);
      return g;
    case 9: // painted hazard line
      g = concTile(30, 0);
      for (let x = 0; x < 32; x += 8) {
        g.rect(x, 13, 4, 6, P.sunDark);
        g.rect(x + 4, 13, 4, 6, C.concSeam);
      }
      for (let k = 0; k < 14; k++)
        g.set(Math.floor(r() * 32), 13 + Math.floor(r() * 6), C.concDark);
      return g;
    case 10: // stencilled bay number, faded
      g = concTile(31, 0);
      g.rect(9, 9, 2, 14, withAlpha(P.white, 90));
      g.rect(14, 9, 8, 2, withAlpha(P.white, 90));
      g.rect(20, 11, 2, 12, withAlpha(P.white, 90));
      return g;
    case 11:
      return plankTile(41, 0);
    case 12:
      return plankTile(42, 0);
    case 13:
      return plankTile(43, 1);
    case 14:
      return plankTile(44, 2);
    default: {
      // 15, 16: still black water (Canvas fallback for the water shader)
      g = new Img(32, 32);
      g.rect(0, 0, 32, 32, C.sea);
      const k = i - 15;
      for (let n = 0; n < 9; n++) {
        const x = Math.floor(r() * 28);
        const y = Math.floor(r() * 30);
        g.rect(x, y, 3 + k, 1, C.seaMid);
      }
      g.line(4 + k * 6, 20, 9 + k * 6, 19, P.primary);
      g.line(10 + k * 6, 19, 13 + k * 6, 19, P.data);
      g.line(14 + k * 6, 19, 16 + k * 6, 20, P.teal);
      return g;
    }
  }
}
export const ROUILLE_TILE_COUNT = 17;

// -----------------------------------------------------------------------------
// Quay edges: faces dropping into the water, curbs, pier beams (RQUAY in rouille.ts)
// -----------------------------------------------------------------------------

function quayFace(seed, deco) {
  const g = new Img(32, 32);
  const r = rng(seed);
  // concrete face 14 px tall, then the black waterline
  g.rect(0, 0, 32, 14, C.concDark);
  g.rect(0, 0, 32, 1, C.concLight);
  for (let x = 0; x < 32; x += 11) g.rect(x, 1, 1, 13, C.concSeam);
  for (let i = 0; i < 22; i++) g.set(Math.floor(r() * 32), 1 + Math.floor(r() * 12), C.concSeam);
  // slime and weed at the tide line
  g.rect(0, 11, 32, 3, C.weedDark);
  for (let x = 0; x < 32; x += 2) if (r() < 0.6) g.rect(x, 12, 1, 2 + Math.floor(r() * 3), C.weed);
  g.rect(0, 14, 32, 2, withAlpha(C.oil, 220));
  g.rect(0, 16, 32, 3, withAlpha(P.ink, 120));
  if (deco === "fender") {
    // a lorry tyre hanging on a chain
    g.line(16, 0, 16, 3, C.ironLight);
    g.ellipse(16, 8, 6, 5, C.ironDark);
    g.ellipse(16, 8, 3, 2.2, C.concDark);
    g.set(13, 5, C.ironLight);
    g.set(12, 6, C.ironLight);
  } else if (deco === "ladder") {
    g.rect(11, 0, 1, 18, C.ironLight);
    g.rect(20, 0, 1, 18, C.ironLight);
    for (let y = 2; y < 18; y += 4) g.rect(11, y, 10, 1, P.rust);
  } else if (deco === "pipe") {
    // a drain pipe leaking oil into the basin
    g.disc(8, 6, 3, C.ironDark);
    g.disc(8, 6, 2, C.oil);
    g.rect(7, 8, 2, 8, C.oil);
    g.set(7, 10, P.teal);
  }
  return g;
}

function pierFace(seed) {
  const g = new Img(32, 32);
  const r = rng(seed);
  // the deck's end beam, then pilings into the water
  g.rect(0, 0, 32, 4, C.plankDark);
  g.rect(0, 0, 32, 1, C.plankLight);
  for (const x of [3, 25]) {
    g.rect(x, 4, 4, 14, C.plankB);
    g.rect(x, 4, 1, 14, C.plankLight);
    g.rect(x + 3, 4, 1, 14, C.plankSeam);
    g.rect(x, 12, 4, 3, C.weed);
  }
  g.line(7, 5, 25, 13, C.plankDark);
  for (let i = 0; i < 6; i++) g.set(Math.floor(r() * 32), 1 + Math.floor(r() * 2), C.plankSeam);
  g.rect(0, 16, 32, 3, withAlpha(P.ink, 110));
  return g;
}

function curb(side) {
  const g = new Img(32, 32);
  const r = rng(side.length * 31);
  if (side === "north") {
    // the lip of the quay where it drops into the water to the north
    g.rect(0, 0, 32, 5, C.concLight);
    g.rect(0, 4, 32, 1, C.concDark);
    for (let x = 0; x < 32; x += 8) g.rect(x + 1, 1, 4, 2, P.sunDark);
    for (let i = 0; i < 8; i++) g.set(Math.floor(r() * 32), 1 + Math.floor(r() * 3), C.concDark);
  } else if (side === "west") {
    g.rect(0, 0, 4, 32, C.concLight);
    g.rect(3, 0, 1, 32, C.concDark);
    for (let y = 0; y < 32; y += 8) g.rect(1, y + 1, 2, 4, P.sunDark);
  } else if (side === "east") {
    g.rect(28, 0, 4, 32, C.concLight);
    g.rect(28, 0, 1, 32, C.concDark);
    for (let y = 0; y < 32; y += 8) g.rect(29, y + 1, 2, 4, P.sunDark);
  } else {
    // seaside curb: a thick capping beam with bolts
    g.rect(0, 0, 32, 7, C.concLight);
    g.rect(0, 5, 32, 2, C.concDark);
    g.rect(0, 7, 32, 2, withAlpha(P.ink, 120));
    for (let x = 4; x < 32; x += 10) g.set(x, 3, C.ironDark);
    for (let i = 0; i < 10; i++) g.set(Math.floor(r() * 32), 1 + Math.floor(r() * 4), C.conc);
  }
  return g;
}

export function quaySheet() {
  return sheet(
    [
      quayFace(61, null),
      quayFace(62, "fender"),
      quayFace(63, "ladder"),
      quayFace(64, "pipe"),
      pierFace(65),
      curb("north"),
      curb("west"),
      curb("east"),
      curb("sea"),
    ],
    9,
  );
}

// -----------------------------------------------------------------------------
// Walls: concrete caps (the shared caps, recoloured) over corrugated rusty
// sheet metal, laid out like the shared walls sheet (see WALL in src/sprites.ts)
// -----------------------------------------------------------------------------

// level 0: upper half of a 2-tile face, 1: lower half; single: a 1-tile face
function sheetMetalFace({ level = 0, single = false, seed, deco = null }) {
  const g = new Img(32, 32);
  const r = rng(seed);
  // corrugations: 4 px ribs, lit crest, dark trough
  for (let x = 0; x < 32; x++) {
    const k = x % 4;
    const c = k === 0 ? P.rustLight : k === 1 ? P.rust : k === 2 ? P.rust : P.rustDark;
    g.rect(x, 0, 1, 32, c);
  }
  // panels of different ages: some steel grey patches
  const patch = Math.floor(r() * 3);
  if (patch === 1) {
    const px = 4 * Math.floor(r() * 5);
    for (let x = px; x < px + 12; x++) {
      const k = x % 4;
      g.rect(x, 0, 1, 32, k === 0 ? P.steelLight : k === 3 ? P.steelDark : P.steel);
    }
  }
  // rust bloom
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * 32);
    const y = Math.floor(r() * 32);
    g.set(x, y, r() < 0.5 ? P.rustDark : hex("#C26A35"));
  }
  // horizontal girts with rivets
  for (const y of single ? [3, 26] : level === 0 ? [3] : [22]) {
    g.rect(0, y, 32, 2, C.ironLight);
    g.rect(0, y + 2, 32, 1, C.ironDark);
    for (let x = 2; x < 32; x += 6) g.set(x, y, P.steelLight);
  }
  if (deco === "hole") {
    // rusted through: a dark hole with the Faille glowing behind
    g.ellipse(15, 15, 5, 6, C.ironDark);
    g.ellipse(15, 15, 3.5, 4.5, P.ink);
    g.set(14, 14, P.dataDark);
    g.set(16, 17, P.data);
    g.line(10, 10, 9, 8, P.rustDark);
    g.line(20, 20, 22, 23, P.rustDark);
  } else if (deco === "sign") {
    // hazard sign: flammable
    g.rect(9, 8, 14, 13, C.iron);
    g.rect(10, 9, 12, 11, P.sun);
    g.line(16, 10, 11, 18, P.ink);
    g.line(16, 10, 21, 18, P.ink);
    g.rect(11, 18, 11, 1, P.ink);
    g.rect(15, 13, 2, 3, P.error);
    g.set(16, 12, P.ember);
  } else if (deco === "vent") {
    g.disc(16, 15, 7, C.ironDark);
    g.disc(16, 15, 6, C.iron);
    for (let a = 0; a < 6; a++) {
      const t = (a / 6) * Math.PI * 2;
      g.line(16, 15, 16 + Math.cos(t) * 5, 15 + Math.sin(t) * 5, C.ironLight);
    }
    g.disc(16, 15, 1.2, C.ironDark);
  } else if (deco === "leak") {
    const x = 6 + Math.floor(r() * 18);
    g.rect(x, 0, 2, 32, C.oil);
    g.rect(x - 1, 14, 4, 3, C.oil);
    g.set(x, 6, P.teal);
    g.set(x + 1, 20, P.primary);
  } else if (deco === "number") {
    // stencilled warehouse number, flaking
    const w = withAlpha(P.white, 150);
    g.rect(8, 9, 6, 2, w);
    g.rect(12, 9, 2, 12, w);
    g.rect(18, 9, 6, 2, w);
    g.rect(18, 9, 2, 6, w);
    g.rect(18, 14, 6, 2, w);
    g.rect(22, 14, 2, 7, w);
    g.rect(18, 19, 6, 2, w);
  }
  // Vertical falloff: the top catches the lamps, the base sinks into shadow
  for (let y = 0; y < 32; y++) {
    const t = single ? y / 32 : (level * 32 + y) / 64;
    g.mul(0, y, 32, 1, 1.08 - t * 0.55);
  }
  if (level === 0 || single) {
    g.rect(0, 0, 32, 2, withAlpha(P.ink, 210));
    g.rect(0, 2, 32, 1, withAlpha(P.ink, 100));
  }
  if (level === 1 || single) {
    // concrete plinth with oil seeping out
    g.rect(0, 27, 32, 5, C.concDark);
    g.rect(0, 27, 32, 1, C.concLight);
    for (let i = 0; i < 3; i++) {
      const x = 2 + Math.floor(r() * 28);
      const len = 2 + Math.floor(r() * 5);
      g.rect(x, 27 - len, 1, len + 3, C.oil);
    }
    g.set(4 + Math.floor(r() * 24), 30, P.teal);
  }
  g.nmode = "face";
  return g;
}

// Variants 0-2 plain, 3 rust hole (glows), 4 sign or vent, 5 oil leak
const FACE_VARIANTS = [null, null, "number", "hole", "sign", "leak"];

export function rouilleWalls() {
  const caps = recolor(wallsSheet(), [
    [P.capDeep, hex("#191722")],
    [P.capMid, hex("#232030")],
    [P.rimDark, C.concDark],
    [P.rim, C.conc],
    [P.rimLight, C.concLight],
  ]).frames.slice(0, 20);
  const faces = [];
  FACE_VARIANTS.forEach((deco, i) => faces.push(sheetMetalFace({ level: 0, seed: 170 + i, deco })));
  FACE_VARIANTS.forEach((deco, i) =>
    faces.push(sheetMetalFace({ level: 1, seed: 190 + i, deco: deco === "hole" ? "leak" : deco })),
  );
  [null, null, "hole", "vent"].forEach((deco, i) =>
    faces.push(sheetMetalFace({ single: true, seed: 210 + i, deco })),
  );
  return sheet([...caps, ...faces], 8);
}

// -----------------------------------------------------------------------------
// Props 32x32 (RPROP in rouille.ts)
// -----------------------------------------------------------------------------

function drum(g, x, y, body, light, dark, label) {
  g.rect(x, y, 12, 16, body);
  g.shade(body, light, dark, 1);
  g.rect(x, y + 4, 12, 1, dark);
  g.rect(x, y + 11, 12, 1, dark);
  g.ellipse(x + 6, y, 6, 2, dark);
  g.ellipse(x + 6, y - 0.5, 5, 1.4, light);
  g.set(x + 8, y - 1, C.ironDark);
  if (label) {
    g.rect(x + 3, y + 6, 6, 4, P.sun);
    g.set(x + 5, y + 7, P.ink);
    g.set(x + 6, y + 8, P.ink);
    g.set(x + 7, y + 7, P.ink);
  }
}

export function rouilleProp(i) {
  const g = new Img(32, 32);
  const r = rng(i * 53 + 11);
  switch (i) {
    case 0: // mooring bollard, black iron with a yellow band
    case 1: // ... with a rope
      g.rect(11, 16, 10, 10, C.iron);
      g.ellipse(16, 26, 6, 2.5, C.iron);
      g.ellipse(16, 15, 7, 3, C.iron);
      g.ellipse(16, 14, 6, 2.2, C.ironLight);
      g.shade(C.iron, C.ironLight, C.ironDark, 1);
      g.rect(11, 20, 10, 2, P.sunDark);
      g.rect(11, 20, 3, 2, P.sun);
      rustify(g, r, 11, 15, 10, 11, 6);
      if (i === 1) {
        g.thick(10, 18, 2, 27, 1.1, P.dirtDark);
        g.thick(21, 18, 30, 24, 1.1, P.dirtDark);
        g.rect(10, 17, 12, 2, P.dirt);
        g.set(4, 25, P.dirt);
        g.set(27, 22, P.dirt);
      }
      break;
    case 2: // rust-red oil drum with a hazard label
      drum(g, 10, 10, P.rust, P.rustLight, P.rustDark, true);
      g.ellipse(16, 27, 5, 1.5, withAlpha(C.oil, 200));
      break;
    case 3: // tipped drum, leaking
      g.ellipse(18, 25, 12, 4, C.oil);
      g.set(13, 24, P.primary);
      g.set(14, 24, P.data);
      g.set(15, 24, P.teal);
      g.rect(5, 15, 16, 10, C.cblue);
      g.shade(C.cblue, C.cblueLight, C.cblueDark, 1);
      g.rect(9, 15, 1, 10, C.cblueDark);
      g.rect(16, 15, 1, 10, C.cblueDark);
      g.ellipse(21, 20, 2.5, 5, C.cblueDark);
      g.disc(21, 22, 1.2, C.oil);
      break;
    case 4: // two steel drums
      drum(g, 4, 12, P.steel, P.steelLight, P.steelDark, false);
      drum(g, 16, 13, C.cteal, C.ctealLight, C.ctealDark, true);
      break;
    case 5: // cargo crate with a stencil
      g.rect(6, 10, 20, 16, C.plank);
      g.shade(C.plank, C.plankLight, C.plankDark, 1);
      g.rect(6, 10, 20, 2, C.plankLight);
      g.line(7, 12, 25, 25, C.plankDark);
      g.line(25, 12, 7, 25, C.plankDark);
      g.rect(6, 17, 20, 1, C.plankDark);
      g.rect(12, 19, 8, 3, withAlpha(P.white, 120));
      break;
    case 6: // stacked tyres
      for (const [y, rx] of [
        [24, 9],
        [19, 8.5],
        [14, 8],
      ]) {
        g.ellipse(16, y, rx, 4, C.ironDark);
        g.ellipse(16, y - 1, rx - 1, 3, C.iron);
        g.ellipse(16, y - 1, rx - 4, 1.5, C.ironDark);
      }
      g.set(10, 12, C.ironLight);
      g.set(9, 17, C.ironLight);
      break;
    case 7: // rope coil
      for (let k = 0; k < 4; k++) g.ring(16, 22, 8 - k * 2, 1.2, k % 2 ? P.dirt : P.dirtDark);
      g.thick(24, 22, 29, 27, 1, P.dirtDark);
      g.set(13, 19, P.dirtLight);
      break;
    case 8: // rusted anchor leaning on the quay
      g.thick(16, 6, 16, 24, 1.3, C.ironLight);
      g.thick(9, 10, 23, 10, 1, C.ironLight);
      g.ring(16, 5, 2.2, 1, C.ironLight);
      for (let a = 0.2; a < Math.PI - 0.2; a += 0.05)
        g.disc(16 + Math.cos(a) * 9, 20 + Math.sin(a) * 6, 1.3, C.ironLight);
      g.disc(7, 21, 2, C.ironLight);
      g.disc(25, 21, 2, C.ironLight);
      g.shade(C.ironLight, P.steelLight, C.iron, 1);
      rustify(g, r, 6, 4, 22, 24, 22);
      break;
    case 9: // chain pile
      for (let k = 0; k < 14; k++) {
        const x = 8 + r() * 16;
        const y = 20 + r() * 7;
        g.ring(x, y, 2, 1, k % 2 ? C.ironLight : P.rustDark);
      }
      break;
    case 10: // red and white buoy
      g.ellipse(16, 23, 8, 5, P.error);
      g.rect(12, 9, 8, 13, P.white);
      g.rect(12, 13, 8, 4, P.error);
      g.ellipse(16, 9, 4, 1.5, P.white);
      g.rect(15, 5, 2, 4, C.ironLight);
      g.disc(16, 4, 1.5, C.sodium);
      g.shade(P.error, hex("#FF7A90"), hex("#A82848"), 1);
      break;
    case 11: // lobster pot with seaweed
      g.rect(7, 14, 18, 11, withAlpha(C.plankDark, 0));
      for (let x = 7; x <= 25; x += 3) g.line(x, 14, x, 25, C.plankLight);
      g.rect(7, 14, 19, 1, C.plankLight);
      g.rect(7, 25, 19, 1, C.plankDark);
      for (let a = 0; a <= Math.PI; a += 0.1)
        g.set(16 + Math.cos(a) * 9, 14 - Math.sin(a) * 5, C.plankLight);
      for (let k = 0; k < 6; k++)
        g.thick(8 + k * 3, 25, 9 + k * 3 + r() * 3, 20 + r() * 4, 0.6, C.weedLight);
      break;
    case 12: // sea lavender, purified (pink and lilac)
    case 13: // sea holly (blue)
      for (let k = 0; k < 7; k++) {
        const x = 9 + r() * 14;
        const h = 6 + r() * 8;
        g.line(16, 27, x, 27 - h, C.weedLight);
        const c = i === 12 ? (k % 2 ? P.primary : P.pinkLight) : k % 2 ? P.waterLight : P.dataLight;
        g.disc(x, 26 - h, 1.6, c);
        g.set(x - 1, 25 - h, P.white);
      }
      g.ellipse(16, 27, 6, 2, C.weed);
      break;
    case 14: // valve wheel on a pipe stub
      g.rect(14, 16, 4, 10, C.ironLight);
      g.rect(10, 24, 12, 3, C.iron);
      g.ring(16, 13, 6, 1.2, P.error);
      g.line(10, 13, 22, 13, hex("#A82848"));
      g.line(16, 7, 16, 19, hex("#A82848"));
      g.disc(16, 13, 1.5, C.ironLight);
      break;
    case 15: // lifebuoy lying on the deck
      g.ellipse(16, 22, 9, 5, P.white);
      g.ellipse(16, 22, 4.5, 2.2, withAlpha(P.ink, 0));
      for (let y = 18; y < 25; y++)
        for (let x = 12; x < 21; x++) {
          const dx = (x + 0.5 - 16) / 4.5;
          const dy = (y + 0.5 - 22) / 2.2;
          if (dx * dx + dy * dy <= 1) g.clear(x, y);
        }
      for (const [x, y] of [
        [8, 22],
        [24, 22],
        [16, 18],
        [16, 26],
      ])
        g.disc(x, y, 1.6, P.error);
      break;
    case 16: // fish crate
      g.rect(6, 15, 20, 10, C.cteal);
      g.shade(C.cteal, C.ctealLight, C.ctealDark, 1);
      for (let k = 0; k < 4; k++) {
        g.ellipse(10 + k * 4, 14, 2, 1.2, P.steelLight);
        g.set(11 + k * 4, 13, P.white);
      }
      g.rect(6, 19, 20, 1, C.ctealDark);
      break;
    default: // 17: shiny pebbles, Ondine's treasure
      for (const [x, y, c] of [
        [12, 24, P.lilac],
        [17, 25, P.waterLight],
        [21, 23, P.pinkLight],
        [15, 21, P.sunLight],
      ]) {
        g.ellipse(x, y, 2.3, 1.6, c);
        g.set(x - 1, y - 1, P.white);
      }
  }
  g.outline(P.ink);
  return g;
}
export const ROUILLE_PROP_COUNT = 18;

// Shipping container, 64x48, in 3/4 view: roof then the long side (4 colours/states)
export function container(k) {
  const g = new Img(64, 48);
  const r = rng(k * 71 + 3);
  const [body, light, dark] = [
    [C.red, C.redLight, C.redDark],
    [C.cteal, C.ctealLight, C.ctealDark],
    [C.cblue, C.cblueLight, C.cblueDark],
    [P.rust, P.rustLight, P.rustDark],
  ][k];
  // roof
  g.rect(2, 4, 60, 14, light);
  for (let x = 4; x < 62; x += 6) g.rect(x, 5, 1, 12, body);
  g.rect(2, 4, 60, 1, P.white);
  // side, corrugated
  g.rect(2, 18, 60, 26, body);
  for (let x = 2; x < 62; x += 3) g.rect(x, 19, 1, 24, dark);
  g.rect(2, 18, 60, 1, dark);
  // corner castings
  for (const x of [2, 58]) {
    g.rect(x, 18, 4, 26, dark);
    g.rect(x, 40, 4, 4, C.ironDark);
    g.rect(x, 18, 4, 3, C.ironDark);
  }
  rustify(g, r, 2, 4, 60, 40, 50);
  if (k === 3) {
    // doors ajar, oil seeping out
    g.rect(20, 20, 22, 23, C.ironDark);
    g.rect(22, 22, 18, 21, C.oil);
    g.rect(21, 20, 1, 23, P.steelLight);
    g.ellipse(31, 44, 11, 3, C.oil);
    g.set(27, 44, P.teal);
    g.set(29, 44, P.primary);
  } else {
    // stencilled company mark: a cracked drop
    g.disc(32, 30, 5, withAlpha(P.white, 120));
    g.rect(31, 22, 2, 4, withAlpha(P.white, 120));
    g.line(30, 28, 34, 33, dark);
  }
  g.outline(P.ink);
  return g;
}

// Gantry crane, 96x128: two legs on the quay, the boom out over the water, the
// hook swaying (2 frames)
export function crane(k) {
  const g = new Img(96, 128);
  const r = rng(9);
  const leg = (x) => {
    g.rect(x, 30, 6, 92, P.rust);
    for (let y = 34; y < 120; y += 12) {
      g.line(x, y, x + 5, y + 10, P.rustDark);
      g.line(x + 5, y, x, y + 10, P.rustDark);
    }
  };
  leg(10);
  leg(80);
  // cross beam and cabin
  g.rect(6, 22, 84, 9, P.rust);
  for (let x = 8; x < 90; x += 7) g.line(x, 23, x + 6, 30, P.rustDark);
  g.rect(36, 8, 22, 15, P.sunDark);
  g.rect(38, 10, 7, 6, P.ink);
  g.rect(48, 10, 7, 6, P.ink);
  g.set(40, 11, P.dataLight);
  g.rect(36, 8, 22, 2, P.sun);
  g.shade(P.rust, P.rustLight, P.rustDark, 1);
  // hazard stripes on the leg feet
  for (const x of [10, 80])
    for (let y = 108; y < 122; y += 4) {
      g.rect(x, y, 6, 2, P.sun);
      g.rect(x, y + 2, 6, 2, P.ink);
    }
  g.rect(6, 121, 14, 4, C.ironDark);
  g.rect(76, 121, 14, 4, C.ironDark);
  rustify(g, r, 6, 8, 84, 116, 60);
  // trolley, cable and hook
  const sway = k ? 2 : -1;
  g.rect(44, 31, 8, 4, C.ironDark);
  g.line(48, 35, 48 + sway, 70, C.ironLight);
  g.rect(45 + sway, 70, 6, 3, P.sun);
  g.ring(48 + sway, 77, 3.5, 1.3, C.ironLight);
  g.clear(51 + sway, 75);
  g.clear(51 + sway, 76);
  g.outline(P.ink);
  // a red warning light on the cabin roof
  g.set(47, 6, P.error);
  g.set(47, 5, hex("#FF9AAC"));
  return g;
}

// The dark lighthouse in the distance, on its rock (32x72, 2 frames: a faint
// pink heartbeat in the lamp room, where Céline Dion is held)
export function lighthouse(k) {
  const g = new Img(32, 72);
  g.ellipse(16, 66, 15, 5, hex("#1D1B2C"));
  g.ellipse(13, 62, 9, 5, hex("#24223A"));
  // tapering tower, banded
  for (let y = 18; y < 64; y++) {
    const w = 5 + (y - 18) * 0.09;
    const band = Math.floor((y - 18) / 9) % 2;
    g.rect(16 - w, y, w * 2, 1, band ? hex("#3A3450") : hex("#4C445F"));
  }
  g.rect(9, 15, 14, 3, hex("#2A2638"));
  // lamp room, dark glass
  g.rect(11, 8, 10, 7, hex("#14121F"));
  g.rect(11, 8, 1, 7, hex("#2A2638"));
  g.rect(20, 8, 1, 7, hex("#2A2638"));
  g.rect(10, 6, 12, 2, hex("#2A2638"));
  g.rect(14, 3, 4, 3, hex("#2A2638"));
  if (k) {
    g.set(15, 11, P.primary);
    g.set(16, 11, P.pinkLight);
    g.set(16, 12, P.primary);
  } else g.set(16, 11, P.pinkDark);
  g.rect(15, 40, 2, 3, hex("#14121F"));
  g.outline(P.ink);
  return g;
}

// Sodium lamp post, 16x48 (2 frames: lit, sputtering)
export function lampPost(k) {
  const g = new Img(16, 48);
  g.rect(4, 8, 2, 38, C.ironLight);
  g.rect(3, 42, 4, 4, C.iron);
  g.line(5, 8, 10, 5, C.ironLight);
  g.rect(8, 5, 6, 3, C.iron);
  g.rect(9, 8, 4, 2, k ? hex("#A86A2A") : C.sodiumLight);
  g.set(10, 8, k ? C.sodium : P.white);
  g.outline(P.ink);
  return g;
}

// The Graine-Lumière's stand on the docks, 96x64: a turntable of concrete
// with a compass rose, ringed by rusty rivets
export function rouilleDais() {
  const g = new Img(96, 64);
  g.ellipse(48, 36, 44, 22, C.concDark);
  g.ellipse(48, 34, 43, 20, C.conc);
  g.ellipse(48, 33, 40, 18, C.concB);
  g.ellipse(48, 33, 30, 13, C.concDark);
  g.ellipse(48, 32.5, 29, 12, C.conc);
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12)
    g.set(48 + Math.cos(a) * 36, 33 + Math.sin(a) * 16, a % 0.5 < 0.25 ? P.rust : C.ironDark);
  // compass rose
  const rose = withAlpha(P.white, 110);
  g.line(48, 21, 48, 44, rose);
  g.line(22, 33, 74, 33, rose);
  g.line(40, 27, 56, 39, withAlpha(P.white, 60));
  g.line(56, 27, 40, 39, withAlpha(P.white, 60));
  g.ellipse(48, 21, 2, 1.5, P.sunDark);
  g.outline(P.ink);
  return g;
}

// The junction box feeding the huge cable to the Raffinerie, 48x48 (2 frames: sparks)
export function junction(k) {
  const g = new Img(48, 48);
  g.rect(8, 10, 32, 30, P.steel);
  g.shade(P.steel, P.steelLight, P.steelDark, 2);
  g.rect(8, 10, 32, 3, P.steelLight);
  g.rect(12, 16, 24, 14, P.steelDark);
  for (let x = 14; x < 34; x += 4) g.rect(x, 18, 2, 10, C.ironDark);
  g.rect(18, 32, 12, 6, P.sun);
  g.line(21, 33, 24, 36, P.ink);
  g.line(24, 36, 23, 34, P.ink);
  g.line(23, 34, 27, 37, P.ink);
  g.rect(38, 30, 8, 8, C.ironDark);
  rustify(g, rng(5), 8, 10, 32, 30, 30);
  g.outline(P.ink);
  if (k) {
    g.set(42, 27, P.sunLight);
    g.set(44, 25, P.sun);
    g.set(41, 24, P.white);
    g.set(45, 28, C.sodium);
  }
  return g;
}

// Seagulls, 16x16: stand, peck, flap up, flap down
export function gull(k) {
  const g = new Img(16, 16);
  if (k < 2) {
    g.ellipse(8, 10, 4, 2.5, P.white);
    g.rect(5, 8, 6, 2, P.steelLight);
    const hx = k ? 12 : 11;
    const hy = k ? 11 : 7;
    g.disc(hx, hy, 1.8, P.white);
    g.rect(hx + 1, hy, 2, 1, P.sun);
    g.set(hx, hy - 1, P.ink);
    g.rect(7, 12, 1, 2, P.sunDark);
    g.rect(9, 12, 1, 2, P.sunDark);
    g.rect(3, 9, 2, 1, C.ironDark);
  } else {
    g.ellipse(8, 9, 3, 1.8, P.white);
    const up = k === 2;
    g.thick(7, 9, 1, up ? 3 : 12, 0.7, P.steelLight);
    g.thick(9, 9, 15, up ? 3 : 12, 0.7, P.steelLight);
    g.disc(11, 8, 1.4, P.white);
    g.set(13, 8, P.sun);
  }
  g.outline(P.ink);
  return g;
}

// -----------------------------------------------------------------------------
// Les Rouilleux: leaking drum-robots on treads, a mortar on the back.
// Frames 0-3 move, 4-7 fire (aim, boom, smoke, recover). Faces right.
// -----------------------------------------------------------------------------

export function rouilleux(i) {
  const g = new Img(32, 32);
  const fire = i >= 4 ? i - 4 : -1;
  const f = fire < 0 ? i : 0;
  const b = fire < 0 ? (f % 2 ? -1 : 0) : [1, 2, 1, 0][fire];
  const r = rng(77);
  // treads
  g.rect(6, 24, 20, 6, C.ironDark);
  g.rect(7, 25, 18, 4, C.iron);
  for (let x = 0; x < 18; x += 3) g.rect(7 + ((x + f) % 18), 25, 1, 4, C.ironLight);
  g.disc(9, 27, 1.5, P.steelLight);
  g.disc(23, 27, 1.5, P.steelLight);
  // mortar tube on the back, tilting up to fire
  const tilt = fire === 0 || fire === 1 ? -3 : 0;
  g.thick(9, 12 + b, 6, 4 + b + tilt, 2.2, C.iron);
  g.thick(9, 12 + b, 6, 4 + b + tilt, 1.2, C.ironLight);
  g.ellipse(6, 4 + b + tilt, 2.5, 1.5, C.ironDark);
  // drum body
  g.rect(10, 9 + b, 13, 15 - b, P.rust);
  g.rect(9, 10 + b, 15, 13 - b, P.rust);
  g.shade(P.rust, P.rustLight, P.rustDark, 1);
  g.rect(9, 13 + b, 15, 1, P.rustDark);
  g.rect(9, 20, 15, 1, P.rustDark);
  g.ellipse(16, 9 + b, 6.5, 2, P.steel);
  g.set(14, 8 + b, P.steelLight);
  rustify(g, r, 9, 10 + b, 15, 12, 9);
  // one red lens eye, squinting as it fires
  g.disc(18, 16 + b, 3.4, P.steelLight);
  g.disc(18, 16 + b, 2.3, P.error);
  if (fire === 1) g.rect(15, 16 + b, 7, 1, P.ink);
  else g.set(17, 15 + b, P.white);
  g.line(15, 12 + b, 21, 13 + b, C.ironDark);
  // spout arm
  g.rect(24, 15 + b, 3, 2, P.steel);
  g.rect(27, 13 + b, 2, 5, P.steelDark);
  // oil leaks
  g.rect(12, 23, 1, 1 + (f % 3), C.oil);
  g.rect(21, 23, 1, 1 + ((f + 2) % 3), C.oil);
  g.outline(P.ink);
  if (fire === 1) {
    g.disc(5, 2 + b, 2.5, C.sodiumLight);
    g.disc(5, 2 + b, 1.5, P.white);
  }
  if (fire === 2 || fire === 3) {
    const sm = withAlpha(P.smoke, fire === 2 ? 180 : 90);
    g.disc(5, 2, 2.4, sm);
    g.disc(8, 0, 1.6, sm);
  }
  if (fire < 0) {
    const smoke = withAlpha(P.smoke, 130);
    g.disc(6 + (f % 2), 2 - f * 0.3, 1 + f * 0.2, smoke);
  }
  return g;
}

// -----------------------------------------------------------------------------
// Pince rouillée: a crab of scrap with two huge claws. Faces right.
// Frames 0-3 scuttle, 4-5 snap (open, shut), 6-7 grab (holding, squeezing).
// -----------------------------------------------------------------------------

function claw(g, x, y, open, dir = 1) {
  g.ellipse(x, y, 4, 3, P.rust);
  // the two jaws
  g.thick(x + dir * 2, y - 1, x + dir * 7, y - 2 - open, 1.4, P.rust);
  g.thick(x + dir * 2, y + 1, x + dir * 7, y + 2 + open, 1.2, P.rustDark);
  g.set(x + dir * 7, y - 3 - open, P.steelLight);
}

export function pince(i) {
  const g = new Img(32, 32);
  const r = rng(91);
  const mode = i < 4 ? "move" : i < 6 ? "snap" : "grab";
  const f = mode === "move" ? i : i % 2;
  const b = mode === "move" ? (f % 2 ? -1 : 0) : 0;
  // legs, alternating
  for (let k = 0; k < 3; k++) {
    const lift = (f + k) % 2 ? 1 : 0;
    g.line(11 - k * 2, 21 + b, 6 - k * 2, 26 - lift, C.ironLight);
    g.line(19 + k * 2, 21 + b, 24 + k * 2, 26 - lift, C.ironLight);
  }
  // shell
  g.ellipse(15, 18 + b, 9, 6, P.rust);
  g.ellipse(15, 16 + b, 7, 3.5, P.rustLight);
  g.shade(P.rust, null, P.rustDark, 1);
  rustify(g, r, 7, 13 + b, 16, 10, 10);
  for (const x of [9, 13, 17, 21]) g.set(x, 20 + b, P.steelLight);
  // stalk eyes
  g.line(13, 12 + b, 12, 8 + b, C.ironLight);
  g.line(18, 12 + b, 19, 8 + b, C.ironLight);
  g.disc(12, 7 + b, 1.6, P.sun);
  g.disc(19, 7 + b, 1.6, P.sun);
  g.set(12, 7 + b, P.error);
  g.set(19, 7 + b, P.error);
  // claws: one big, one small, raised forward
  const open = mode === "snap" ? (f ? 0 : 3) : mode === "grab" ? 0 : [1, 2, 1, 0][f];
  const reach = mode === "grab" ? 3 : mode === "snap" && !f ? 2 : 0;
  g.thick(21, 16 + b, 23 + reach, 12 + b, 1.1, C.ironLight);
  claw(g, 24 + reach, 11 + b - (mode === "grab" && f ? 1 : 0), open + 1);
  g.thick(9, 16 + b, 7, 13 + b, 1, C.ironLight);
  claw(g, 6, 12 + b, open, -1);
  g.outline(P.ink);
  if (mode === "snap" && f) {
    g.set(31, 9, P.white);
    g.set(30, 7, P.sunLight);
  }
  return g;
}

// -----------------------------------------------------------------------------
// Le Remorqueur: a tugboat on crab legs, harpoon winch at the bow. 64x64, faces right.
// Frames 0-3 walk, 4-5 aim, 6 fire (harpoon gone), 7-8 horn blast.
// -----------------------------------------------------------------------------

export function remorqueur(i) {
  const g = new Img(64, 64);
  const r = rng(131);
  const mode = i < 4 ? "walk" : i < 6 ? "aim" : i === 6 ? "fire" : "horn";
  const f = mode === "walk" ? i : i % 2;
  const b = mode === "walk" ? (f % 2 ? -1 : 0) : mode === "horn" ? -f : 0;
  // four jointed legs under the hull
  for (let k = 0; k < 4; k++) {
    const x = 14 + k * 11;
    const lift = mode === "walk" && (f + k) % 2 ? 2 : 0;
    g.thick(x, 42 + b, x - 4, 50 - lift, 1.3, C.ironLight);
    g.thick(x - 4, 50 - lift, x - 2, 58 - lift, 1.1, C.iron);
    g.rect(x - 4, 57 - lift, 4, 2, C.ironDark);
  }
  // hull: black below the waterline, red above, with tyre fenders
  g.ellipse(32, 38 + b, 27, 9, C.red);
  g.rect(5, 30 + b, 54, 8, C.red);
  g.ellipse(32, 44 + b, 24, 3.5, C.ironDark);
  g.rect(58, 30 + b, 3, 6, C.red);
  g.shade(C.red, C.redLight, C.redDark, 1);
  g.rect(5, 33 + b, 56, 1, P.white);
  rustify(g, r, 5, 34 + b, 54, 8, 12);
  for (const x of [13, 25, 37, 49]) {
    g.ellipse(x, 38 + b, 3, 3, C.ironDark);
    g.ellipse(x, 37.5 + b, 1.6, 1.4, C.ironLight);
  }
  // wheelhouse, angry porthole eyes
  g.rect(16, 15 + b, 22, 15, P.white);
  g.rect(16, 15 + b, 22, 2, P.steelLight);
  g.shade(P.white, null, P.steelLight, 1);
  g.rect(14, 13 + b, 26, 3, C.redDark);
  for (const x of [22, 32]) {
    g.disc(x, 22 + b, 3.6, C.brass);
    g.disc(x, 22 + b, 2.6, mode === "aim" ? P.error : C.sodium);
    g.set(x - 1, 21 + b, P.white);
  }
  g.line(18, 17 + b, 25, 19 + b, P.ink);
  g.line(36, 17 + b, 29, 19 + b, P.ink);
  // mouth: a grille, wide open on the horn
  if (mode === "horn") {
    g.rect(22, 25 + b, 11, 4, P.ink);
    g.rect(23, 26 + b, 9, 2, P.error);
  } else {
    g.rect(22, 26 + b, 11, 2, C.ironDark);
    for (let x = 23; x < 33; x += 2) g.set(x, 26 + b, P.steelLight);
  }
  // funnel with a stripe
  g.rect(8, 6 + b, 7, 12, P.ink);
  g.rect(8, 9 + b, 7, 3, P.sun);
  g.rect(7, 5 + b, 9, 2, C.ironDark);
  // bow winch and harpoon gun
  g.disc(48, 27 + b, 5, C.ironLight);
  g.disc(48, 27 + b, 3, C.iron);
  for (let a = 0; a < 6; a++)
    g.set(48 + Math.cos(a + f) * 4, 27 + b + Math.sin(a + f) * 4, P.steelLight);
  const up = mode === "aim" ? -3 - f : 0;
  g.thick(50, 25 + b, 59, 22 + b + up, 1.6, C.ironLight);
  if (mode !== "fire") {
    // the harpoon in the gun
    g.line(52, 23 + b + up * 0.6, 62, 20 + b + up, P.steelLight);
    g.rect(60, 18 + b + up, 3, 4, P.steelLight);
    g.set(63, 20 + b + up, P.white);
  }
  g.outline(P.ink);
  // smoke from the funnel, black and thick on the horn
  const sm = withAlpha(mode === "horn" ? C.ironDark : P.smoke, 170);
  g.disc(11 + f, 3 - f, 2 + f * 0.5, sm);
  if (mode === "horn") {
    g.disc(16, 1, 2, sm);
    g.ring(26, 27 + b, 9, 1, withAlpha(P.white, 120));
  }
  if (mode === "fire") {
    g.disc(60, 21, 3, C.sodiumLight);
    g.disc(60, 21, 1.6, P.white);
  }
  return g;
}

// -----------------------------------------------------------------------------
// La Chaudière Folle: a riveted boiler with gauge eyes and a furnace grin.
// 80x80. Frames 0-3 walk (needles trembling), 4-5 vent (safety valve open, the
// red-hot core shows: vulnerable), 6-7 stomp (raise, slam).
// -----------------------------------------------------------------------------

function gaugeEye(g, x, y, angle, hot) {
  g.disc(x, y, 6, C.brassDark);
  g.disc(x, y, 5, C.brass);
  g.disc(x, y, 4, hot ? hex("#FFE0D0") : P.white);
  g.set(x - 3, y - 2, C.brassLight);
  for (let a = -2.4; a <= -0.6; a += 0.45)
    g.set(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, P.ink);
  g.line(x, y, x + Math.cos(angle) * 3.5, y + Math.sin(angle) * 3.5, P.error);
  g.set(x, y, P.ink);
}

export function chaudiere(i) {
  const g = new Img(80, 80);
  const r = rng(151);
  const mode = i < 4 ? "walk" : i < 6 ? "vent" : "stomp";
  const f = mode === "walk" ? i : i % 2;
  const b = mode === "walk" ? (f % 2 ? -1 : 0) : mode === "stomp" ? (f ? 2 : -4) : 0;
  // stubby legs with big feet
  const lift = mode === "walk" ? [0, 2, 0, 0][f] : 0;
  const lift2 = mode === "walk" ? [0, 0, 0, 2][f] : 0;
  g.rect(24, 62 + b - lift, 8, 10 + lift, C.ironLight);
  g.rect(48, 62 + b - lift2, 8, 10 + lift2, C.ironLight);
  g.rect(21, 71 - lift, 14, 5, C.ironDark);
  g.rect(45, 71 - lift2, 14, 5, C.ironDark);
  // pipe arms
  const arm = mode === "stomp" && !f ? -6 : 0;
  g.thick(14, 40 + b, 6, 50 + b + arm, 2.6, P.steel);
  g.thick(66, 40 + b, 74, 50 + b + arm, 2.6, P.steel);
  g.disc(6, 52 + b + arm, 3.5, P.steelDark);
  g.disc(74, 52 + b + arm, 3.5, P.steelDark);
  // boiler body
  g.ellipse(40, 44 + b, 26, 22, C.boiler);
  g.rect(14, 30 + b, 52, 20, C.boiler);
  g.ellipse(40, 30 + b, 26, 8, C.boilerLight);
  g.shade(C.boiler, C.boilerLight, C.boilerDark, 2);
  // riveted bands
  for (const y of [34, 54]) {
    g.rect(14, y + b, 52, 2, C.boilerDark);
    for (let x = 16; x < 66; x += 5) g.set(x, y + b, C.brassLight);
  }
  rustify(g, r, 14, 24 + b, 52, 40, 40);
  // furnace mouth: a grinning grate full of fire
  const fire = mode === "vent" ? C.furnaceLight : C.furnace;
  g.ellipse(40, 50 + b, 13, 6, P.ink);
  g.ellipse(40, 51 + b, 11, 4.5, fire);
  g.ellipse(40, 52 + b, 7, 2.5, C.furnaceLight);
  for (let x = 30; x <= 50; x += 4) g.rect(x, 45 + b, 2, 3, P.white);
  for (let x = 32; x <= 48; x += 4) g.rect(x, 54 + b, 2, 2, P.white);
  // gauge eyes; needles in the red while venting
  const a = mode === "vent" ? -0.5 : -2.2 + [0, 0.25, 0.1, 0.35][f] + (mode === "stomp" ? 0.8 : 0);
  gaugeEye(g, 30, 38 + b, a, mode === "vent");
  gaugeEye(g, 50, 38 + b, a + 0.1, mode === "vent");
  g.line(23, 31 + b, 33, 34 + b, P.ink);
  g.line(57, 31 + b, 47, 34 + b, P.ink);
  // the safety valve on top, and the pressure wheel
  g.rect(37, 14 + b, 6, 10, C.brass);
  g.rect(35, 13 + b, 10, 3, C.brassDark);
  g.ring(58, 24 + b, 4, 1.2, P.error);
  g.line(54, 24 + b, 62, 24 + b, hex("#A82848"));
  g.rect(57, 26 + b, 2, 4, C.ironLight);
  if (mode === "vent") {
    // valve lifted: the white-hot core shows through
    g.rect(36, 8 + b - f, 8, 4, C.brassLight);
    g.ellipse(40, 16 + b, 4, 2, C.furnaceLight);
    g.disc(40, 16 + b, 2, P.white);
  }
  g.outline(P.ink);
  // steam
  const st = withAlpha(P.white, mode === "vent" ? 200 : 110);
  if (mode === "vent") {
    for (let k = 0; k < 4; k++) g.disc(40 + (k % 2 ? 2 : -2) * f, 6 - k * 2 + b, 3 + k * 0.8, st);
  } else {
    g.disc(39 + (f % 2), 10 + b - f * 0.5, 1.6 + f * 0.3, st);
  }
  if (mode === "stomp" && f) {
    g.ellipse(28, 77, 9, 2, withAlpha(C.oil, 220));
    g.ellipse(52, 77, 9, 2, withAlpha(C.oil, 220));
  }
  return g;
}

// -----------------------------------------------------------------------------
// Ondine, la Loutre des Marées: turquoise otter, foam whiskers. 32x32, faces right.
// Frames 0-3 idle (sitting up, a pebble), 4-7 run (bounding), 8-9 belly slide,
// 10-12 water jet.
// -----------------------------------------------------------------------------

function otterHead(g, x, y, mouth = false) {
  g.ellipse(x, y, 5, 4.2, C.otter);
  g.disc(x - 3, y - 4, 1.6, C.otterDark);
  g.disc(x + 2, y - 4.2, 1.6, C.otterDark);
  g.ellipse(x + 3, y + 1.5, 3, 2.2, C.belly);
  g.shade(C.otter, C.otterLight, C.otterDark, 1);
  g.disc(x + 1, y - 1, 1.3, P.ink);
  g.set(x + 1, y - 2, P.white);
  g.rect(x + 5, y, 2, 1, C.nose);
  if (mouth) {
    g.rect(x + 5, y + 2, 2, 2, C.nose);
    g.set(x + 6, y + 2, P.pinkLight);
  }
}

function whiskers(g, x, y) {
  // foam whiskers
  g.line(x + 6, y + 1, x + 10, y - 1, P.white);
  g.line(x + 6, y + 2, x + 10, y + 3, P.white);
  g.set(x + 11, y - 1, C.otterLight);
}

export function ondine(i) {
  const g = new Img(32, 32);
  if (i < 4) {
    // sitting up, tail curled, rocking a little
    const b = [0, 0, -1, -1][i];
    g.thick(9, 26, 4, 22 - (i % 2), 2, C.otterDark);
    g.ellipse(13, 21 + b, 6, 7, C.otter);
    g.ellipse(15, 22 + b, 3.5, 5, C.belly);
    g.rect(10, 27, 4, 2, C.otterDark);
    g.rect(15, 27, 4, 2, C.otterDark);
    g.shade(C.otter, C.otterLight, C.otterDark, 1);
    otterHead(g, 15, 11 + b);
    // paws holding a shiny pebble
    g.ellipse(19, 19 + b, 2, 1.6, C.otterDark);
    g.ellipse(21, 18 + b, 1.6, 1.2, i === 2 ? P.sunLight : P.lilac);
    g.outline(P.ink);
    whiskers(g, 15, 11 + b);
    if (i === 2) g.set(22, 16 + b, P.white);
  } else if (i < 8) {
    // bounding run
    const f = i - 4;
    const arch = [0, -2, 0, 1][f];
    g.thick(3, 20 + arch * 0.5, 9, 19 + arch, 1.6, C.otterDark);
    g.ellipse(14, 19 + arch, 8, 4.5, C.otter);
    g.ellipse(15, 21 + arch, 5, 2, C.belly);
    const fl = [2, 0, -2, 0][f];
    g.rect(8 - fl, 23 + arch, 3, 2 + (f % 2), C.otterDark);
    g.rect(19 + fl, 23 + arch, 3, 2 + ((f + 1) % 2), C.otterDark);
    g.shade(C.otter, C.otterLight, C.otterDark, 1);
    otterHead(g, 22, 15 + arch);
    g.outline(P.ink);
    whiskers(g, 22, 15 + arch);
  } else if (i < 10) {
    // belly slide: flat, paws tucked, a bow wave in front
    const f = i - 8;
    g.thick(2, 21, 8, 21, 1.4, C.otterDark);
    g.ellipse(15, 21, 9, 3.5, C.otter);
    g.ellipse(15, 23, 7, 1.5, C.belly);
    g.shade(C.otter, C.otterLight, C.otterDark, 1);
    otterHead(g, 24, 19);
    g.outline(P.ink);
    whiskers(g, 24, 19);
    const sp = withAlpha(C.otterLight, 210);
    g.disc(30, 22 - f, 1.4, sp);
    g.disc(28, 25, 1.2 + f * 0.4, withAlpha(P.white, 200));
    g.disc(4 + f, 25, 1, sp);
    g.rect(6, 25, 18, 1, withAlpha(P.white, 150));
  } else {
    // rearing up, a water jet from the mouth
    const f = i - 10;
    g.thick(8, 27, 3, 24, 2, C.otterDark);
    g.ellipse(12, 21, 5.5, 7, C.otter);
    g.ellipse(14, 22, 3, 5, C.belly);
    g.rect(9, 27, 4, 2, C.otterDark);
    g.rect(14, 27, 4, 2, C.otterDark);
    g.shade(C.otter, C.otterLight, C.otterDark, 1);
    otterHead(g, 14, 11 - (f === 1 ? 1 : 0), f > 0);
    g.ellipse(18, 18, 2, 1.5, C.otterDark);
    g.outline(P.ink);
    whiskers(g, 14, 11);
    if (f > 0) {
      const w = withAlpha(C.otterLight, 230);
      for (let x = 21; x < 32; x++) g.set(x, 12 + (x % 3 === 0 ? 1 : 0), x % 2 ? w : P.white);
      if (f === 1) g.disc(30, 12, 1.6, P.white);
    }
  }
  return g;
}

// -----------------------------------------------------------------------------
// Effects
// -----------------------------------------------------------------------------

// Particles and small bits, 16x16 (RFX in rouille.ts)
export function rouilleFx(i) {
  const g = new Img(16, 16);
  switch (i) {
    case 0: // oil drop
      g.ellipse(8, 9, 2.5, 3, C.oil);
      g.set(8, 6, C.oil);
      g.set(7, 8, P.teal);
      g.set(8, 8, P.primary);
      g.outline(withAlpha(C.oilLight, 255));
      break;
    case 1: // water drop
      g.ellipse(8, 9, 2, 2.5, C.otter);
      g.set(8, 6, C.otter);
      g.set(7, 8, P.white);
      break;
    case 2: // foam blob
      g.disc(7, 8, 3, withAlpha(P.white, 230));
      g.disc(10, 9, 2, withAlpha(C.otterLight, 230));
      g.set(6, 7, P.white);
      break;
    case 3: // steam puff
      g.disc(8, 8, 5, withAlpha(P.white, 120));
      g.disc(7, 7, 3.5, withAlpha(P.white, 170));
      break;
    case 4: // orange spark
      g.rect(7, 5, 2, 6, C.sodiumLight);
      g.rect(5, 7, 6, 2, C.sodiumLight);
      g.rect(7, 7, 2, 2, P.white);
      break;
    case 5: // shiny pebble
      g.ellipse(8, 9, 3, 2.2, P.lilac);
      g.ellipse(7.5, 8.5, 2, 1.2, P.pinkLight);
      g.set(7, 8, P.white);
      g.outline(P.ink);
      break;
    case 6: // mortar shell: dark, orange rim
      g.disc(8, 8, 3.5, C.sodium);
      g.disc(8, 8, 2.7, C.oil);
      g.set(7, 7, C.oilLight);
      g.outline(P.ink);
      break;
    case 7: // harpoon head, pointing right
      g.line(1, 8, 10, 8, P.steelLight);
      g.line(10, 5, 15, 8, P.steelLight);
      g.line(10, 11, 15, 8, P.steelLight);
      g.line(10, 5, 10, 11, P.steelLight);
      g.set(14, 8, P.white);
      g.outline(P.ink);
      break;
    case 8: // cable clamp
      g.rect(5, 4, 6, 8, C.iron);
      g.rect(5, 4, 6, 1, C.ironLight);
      g.set(6, 7, P.sun);
      g.outline(P.ink);
      break;
    case 9: // oil bubble
      g.ring(8, 8, 3, 1, C.oilLight);
      g.set(7, 6, P.teal);
      g.set(9, 6, P.primary);
      break;
    case 10: // rainbow glint
      g.set(6, 8, P.primary);
      g.set(7, 8, P.data);
      g.set(8, 8, P.teal);
      g.set(9, 8, P.sun);
      g.set(7, 7, P.white);
      break;
    case 11: // seaweed strand
      for (let y = 3; y < 14; y++) g.set(8 + Math.round(Math.sin(y * 0.8) * 1.5), y, C.weedLight);
      g.set(9, 4, C.weed);
      break;
    default: // 12: energy pulse along the cable
      g.disc(8, 8, 3, withAlpha(C.sodium, 200));
      g.disc(8, 8, 1.6, P.white);
  }
  return g;
}
export const ROUILLE_FX_COUNT = 13;

// Oil on the screen, 64x64 (frames 0-3 stains, 4-5 drips, 6 Ondine's foam wipe)
export function screenSplat(i) {
  const g = new Img(64, 64);
  const r = rng(i * 97 + 1);
  if (i < 4) {
    const blobs = 6 + i * 2;
    for (let k = 0; k < blobs; k++) {
      const a = r() * Math.PI * 2;
      const d = r() * 12;
      g.disc(32 + Math.cos(a) * d, 30 + Math.sin(a) * d * 0.8, 6 + r() * 9, C.oilB);
    }
    // spatter ring and droplets
    for (let k = 0; k < 18; k++) {
      const a = r() * Math.PI * 2;
      const d = 18 + r() * 11;
      g.disc(32 + Math.cos(a) * d, 30 + Math.sin(a) * d, 0.8 + r() * 2, C.oilB);
    }
    // runs dripping down
    for (let k = 0; k < 3; k++) {
      const x = 18 + r() * 28;
      const len = 8 + r() * 18;
      g.thick(x, 34, x, 34 + len, 1 + r(), C.oilB);
      g.disc(x, 34 + len, 2, C.oilB);
    }
    // darker core, thin-film sheen
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        if (!g.alpha(x, y)) continue;
        const inner =
          g.alpha(x - 2, y) && g.alpha(x + 2, y) && g.alpha(x, y - 2) && g.alpha(x, y + 2);
        if (inner) g.set(x, y, C.oil);
      }
    for (let k = 0; k < 5; k++) {
      const x = 22 + r() * 18;
      const y = 22 + r() * 14;
      g.line(x, y, x + 3, y - 1, P.primary);
      g.line(x + 4, y - 1, x + 6, y - 1, P.data);
      g.line(x + 7, y - 1, x + 8, y, P.teal);
    }
    g.disc(26, 24, 1.5, withAlpha(P.white, 200));
    g.set(25, 23, P.white);
  } else if (i < 6) {
    const x = 32;
    g.thick(x, 0, x + (i === 4 ? 1 : -1), 50, 1.6, C.oilB);
    g.disc(x, 52, 3, C.oil);
    g.set(x - 1, 50, P.teal);
  } else {
    // foam wipe: a curved swash of water
    for (let a = -1.2; a <= 1.2; a += 0.02) {
      const x = 32 + Math.sin(a) * 26;
      const y = 32 - Math.cos(a) * 8 + a * 10;
      g.disc(x, y, 5 - Math.abs(a) * 2.5, withAlpha(C.otterLight, 200));
      g.disc(x - 1, y - 2, 2.5 - Math.abs(a), withAlpha(P.white, 230));
    }
    for (let k = 0; k < 10; k++)
      g.disc(8 + r() * 48, 36 + r() * 18, 1 + r() * 1.5, withAlpha(P.white, 200));
  }
  return g;
}

// Oil geyser column, 32x64: bulge, spurt, column, falling, splash
export function geyser(k) {
  const g = new Img(32, 64);
  const h = [4, 22, 52, 40, 8][k];
  const base = 60;
  if (k === 0) {
    g.ellipse(16, base - 2, 8, 3, C.oil);
    g.ellipse(16, base - 3, 4, 2, C.oilB);
  } else if (k < 4) {
    const w = k === 2 ? 4 : 3;
    g.rect(16 - w, base - h, w * 2, h, C.oil);
    g.ellipse(16, base - h, w + 2, 4, C.oil);
    for (let y = base - h; y < base; y += 3) g.set(16 - w + 1 + (y % 4), y, C.oilLight);
    g.set(15, base - h + 3, P.teal);
    g.set(17, base - h + 9, P.primary);
    // drops thrown out
    for (let n = 0; n < 6; n++)
      g.disc(16 + (n - 2.5) * (k + 2), base - h + 4 + n * 3 * (k === 3 ? 2 : 1), 1.3, C.oil);
  } else {
    g.ellipse(16, base - 2, 13, 3.5, C.oil);
    for (const x of [5, 10, 22, 27]) g.disc(x, base - 7 - (x % 3) * 2, 1.4, C.oil);
  }
  g.ellipse(16, base, 9, 2.5, withAlpha(C.oil, 220));
  g.outline(withAlpha(C.oilLight, 255));
  return g;
}

// Oil slick left on the floor, 48x24
export function slick() {
  const g = new Img(48, 24);
  const r = rng(4);
  for (let k = 0; k < 7; k++)
    g.ellipse(24 + (r() - 0.5) * 22, 12 + (r() - 0.5) * 8, 7 + r() * 6, 3 + r() * 3, C.oil);
  g.ellipse(22, 11, 10, 3, C.oilB);
  g.line(14, 10, 19, 9, P.primary);
  g.line(20, 9, 24, 9, P.data);
  g.line(25, 9, 29, 10, P.teal);
  g.set(32, 13, P.white);
  return g;
}

// The Filet des Marées: thrown bundle, opening, spread on the ground, dissolving. 48x48
export function net(k) {
  const g = new Img(48, 48);
  const r = rng(k + 31);
  const strand = withAlpha(C.otterLight, k === 3 ? 120 : 230);
  if (k === 0) {
    g.disc(24, 24, 5, C.weed);
    for (let a = 0; a < 6; a++) g.line(24, 24, 24 + Math.cos(a) * 6, 24 + Math.sin(a) * 6, strand);
    g.set(23, 22, C.otterLight);
  } else {
    const rx = k === 1 ? 12 : 21;
    const ry = k === 1 ? 9 : 13;
    // mesh: radial lines and rings, knotted, as an ellipse on the floor
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8)
      g.line(24, 24, 24 + Math.cos(a) * rx, 24 + Math.sin(a) * ry, strand);
    for (const s of [0.35, 0.68, 1])
      for (let a = 0; a < Math.PI * 2; a += 0.04)
        g.set(24 + Math.cos(a) * rx * s, 24 + Math.sin(a) * ry * s, strand);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8)
      g.set(24 + Math.cos(a) * rx, 24 + Math.sin(a) * ry, P.white);
    // seaweed tangled in it
    for (let n = 0; n < (k === 3 ? 3 : 7); n++) {
      const a = r() * Math.PI * 2;
      const d = 0.3 + r() * 0.6;
      const x = 24 + Math.cos(a) * rx * d;
      const y = 24 + Math.sin(a) * ry * d;
      g.thick(
        x,
        y,
        x + 2 - r() * 4,
        y + 3,
        0.6,
        k === 3 ? withAlpha(C.weedLight, 130) : C.weedLight,
      );
    }
    if (k === 3)
      for (let n = 0; n < 8; n++) g.disc(10 + r() * 28, 14 + r() * 20, 1, withAlpha(P.white, 160));
  }
  return g;
}

// The net wrapped around a held enemy, 32x32 (2 frames: it strains)
export function netWrap(k) {
  const g = new Img(32, 32);
  const strand = withAlpha(C.otterLight, 220);
  const s = k ? 1 : 0;
  for (let x = 6 - s; x <= 26 + s; x += 5) g.line(x, 8, x + 4, 28, strand);
  for (let x = 10 - s; x <= 30 + s; x += 5) g.line(x, 8, x - 4, 28, strand);
  g.line(5, 12 + s, 27, 12 - s, strand);
  g.line(4, 22, 28, 22 + s, strand);
  for (const [x, y] of [
    [8, 10],
    [24, 25],
    [14, 27],
  ])
    g.thick(x, y, x + 2, y + 4, 0.6, C.weedLight);
  g.set(16, 8, P.white);
  return g;
}

// Ondine's tidal wave crest, 32x24 (2 frames)
export function waveCrest(k) {
  const g = new Img(32, 24);
  g.ellipse(16, 16, 15, 6, withAlpha(C.otterDark, 220));
  g.ellipse(16, 13, 13, 5, withAlpha(C.otter, 230));
  for (let x = 2; x < 30; x++) g.set(x, 9 + Math.round(Math.sin(x * 0.7 + k * 2) * 1.5), P.white);
  for (let n = 0; n < 5; n++)
    g.disc(5 + n * 6, 7 + ((n + k) % 2) * 2, 1.4, withAlpha(P.white, 220));
  return g;
}

// Filet des Marées icon, 16x16: a knotted net with a float
export function filetIcon() {
  const g = new Img(16, 16);
  for (let x = 2; x <= 14; x += 4) g.line(x, 3, x - 1, 13, C.otterLight);
  for (let y = 4; y <= 13; y += 3) g.line(1, y, 14, y - 1, C.otterLight);
  g.disc(12, 3, 2.2, P.error);
  g.set(11, 2, P.white);
  g.thick(3, 12, 5, 14, 0.6, C.weedLight);
  g.outline(P.ink);
  return g;
}

export const SHEETS = {
  enemies: {
    // 0-3 move, 4-7 fire
    rouilleux: { img: frames(8, rouilleux, 4), frame: [32, 32], normal: "sprite" },
    // 0-3 move, 4-5 snap, 6-7 grab
    pince: { img: frames(8, pince, 4), frame: [32, 32], normal: "sprite" },
    // 0-3 walk, 4-5 aim, 6 fire, 7-8 horn
    remorqueur: { img: frames(9, remorqueur, 5), frame: [64, 64], normal: "sprite" },
    // 0-3 walk, 4-5 vent, 6-7 stomp
    chaudiere: { img: frames(8, chaudiere, 4), frame: [80, 80], normal: "sprite" },
  },
  companions: {
    // 0-3 idle, 4-7 run, 8-9 slide, 10-12 jet
    ondine: { img: frames(13, ondine, 7), frame: [32, 32], normal: "sprite" },
  },
  tiles: {
    "rouille-floor": {
      img: frames(ROUILLE_TILE_COUNT, rouilleTile, 9),
      frame: [32, 32],
      normal: "tile",
    },
    "rouille-quay": { img: quaySheet(), frame: [32, 32], normal: "tile" },
    "rouille-walls": { img: rouilleWalls(), frame: [32, 32], normal: "sprite" },
  },
  props: {
    "rouille-props": {
      img: frames(ROUILLE_PROP_COUNT, rouilleProp, 9),
      frame: [32, 32],
      normal: "sprite",
    },
    "rouille-container": { img: frames(4, container), frame: [64, 48], normal: "sprite" },
    "rouille-crane": { img: frames(2, crane), frame: [96, 128], normal: "sprite" },
    "rouille-lighthouse": { img: frames(2, lighthouse), frame: [32, 72] },
    "rouille-lamp": { img: frames(2, lampPost), frame: [16, 48], normal: "sprite" },
    "rouille-dais": { img: rouilleDais(), frame: [96, 64], normal: "sprite" },
    "rouille-junction": { img: frames(2, junction), frame: [48, 48], normal: "sprite" },
  },
  scenery: {
    "rouille-gull": { img: frames(4, gull), frame: [16, 16] },
  },
  fx: {
    "rouille-fx": { img: frames(ROUILLE_FX_COUNT, rouilleFx, 7), frame: [16, 16] },
    "rouille-splat": { img: frames(7, screenSplat), frame: [64, 64] },
    "rouille-geyser": { img: frames(5, geyser), frame: [32, 64] },
    "rouille-slick": { img: slick(), frame: [48, 24], normal: "sprite" },
    "rouille-net": { img: frames(4, net), frame: [48, 48] },
    "rouille-wrap": { img: frames(2, netWrap), frame: [32, 32] },
    "rouille-wave": { img: frames(2, waveCrest), frame: [32, 24] },
  },
  tools: {
    "tool-filet": { img: filetIcon(), frame: [16, 16] },
  },
};
