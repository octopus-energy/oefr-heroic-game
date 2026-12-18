// Mines de Cendres (Charbon): the arena, its trap, the Charbon family's
// monsters and bosses, Tiède, la Taupe Géothermale, and the icons of the tools
// unlocked here (Lanterne Solaire, Souffle-Vent).
//
// Exports SHEETS: type folder -> sheet key -> { img, frame, normal? }, merged
// into the generator's table. Keys must be unique across all territories:
// prefix arena-specific sheets with the territory id.
//
// Frame orders are mirrored by the constants at the top of
// src/faille/arenas/cendres.ts, src/faille/enemies/charbon.ts and
// src/faille/companions/tiede.ts.

import { Img, P, hex, recolor, rng, sheet, withAlpha } from "./core.mjs";
import { wallsSheet } from "./tiles.mjs";

const range = (n) => [...Array(n).keys()];
const frames = (n, draw, cols = n) => sheet(range(n).map(draw), cols);

// Mine colours: warm charcoal rock, timber, hot iron, embers
const C = {
  rock: hex("#352826"),
  rockB: hex("#3C2D2A"),
  rockLight: hex("#5C463C"),
  rockHi: hex("#7A5E4C"),
  rockDark: hex("#261B1A"),
  seam: hex("#140C0D"),
  soot: hex("#1C1518"),
  dirt: hex("#2B201F"),
  ash: hex("#6F6264"),
  ashLight: hex("#A69792"),
  emberDeep: hex("#B8381A"),
  lava: hex("#FFF1B8"),
  beam: hex("#7A5232"),
  beamLight: hex("#A5764B"),
  beamDark: hex("#4C301C"),
  iron: hex("#4A4551"),
  ironLight: hex("#7D7788"),
  ironDark: hex("#29252F"),
  brass: hex("#C89A3C"),
  brassLight: hex("#F2D27A"),
  brassDark: hex("#8A6424"),
  // Tiède's fur, the Mineur's belly under the soot
  fur: hex("#C4612C"),
  furLight: hex("#EA9452"),
  furDark: hex("#86391B"),
  nose: hex("#FF8FB0"),
  // the Troll's blanket
  wool: hex("#B33A5A"),
  woolLight: hex("#E2678A"),
  woolDark: hex("#7A2340"),
};

// Soft round blob of colour fading to its rim (fx textures, unoutlined)
function soft(g, cx, cy, r, c, a = 255) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const t = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (t < 1) g.set(x, y, withAlpha(c, a * (1 - t) * (1 - t)));
    }
}

// =============================================================================
// Room: floor, rails, walls
// =============================================================================

// A flat rock flag sunk in soot-black packed earth: a dark seam, a lit top lip
function flag(g, cx, cy, rx, ry, c) {
  g.ellipse(cx, cy + 0.6, rx, ry, C.seam);
  g.ellipse(cx, cy, rx - 0.6, ry - 0.6, c);
  for (let x = Math.ceil(cx - rx * 0.5); x < cx + rx * 0.4; x++)
    g.set(x, cy - ry + 1, C.rockLight, "clip");
}

function floorBase(seed, flags = 5) {
  const g = new Img(32, 32).rect(0, 0, 32, 32, C.dirt);
  const r = rng(seed);
  for (let i = 0; i < 50; i++) g.set(r() * 32, r() * 32, r() < 0.6 ? C.soot : C.rockDark);
  for (let i = 0; i < flags; i++) {
    const x = r() * 32;
    const y = r() * 32;
    const rx = 4.5 + r() * 4;
    const ry = 3 + r() * 2.5;
    const c = r() < 0.5 ? C.rock : C.rockB;
    // flags crossing an edge are drawn on both sides so the tile repeats
    for (const ox of [0, -32, 32])
      for (const oy of [0, -32, 32]) flag(g, x + ox, y + oy, rx, ry, c);
  }
  // cinders and coal grit
  for (let i = 0; i < 14; i++) g.set(r() * 32, r() * 32, r() < 0.15 ? P.ember : P.coal);
  for (let i = 0; i < 6; i++) g.set(r() * 32, r() * 32, C.ash);
  return g;
}

function floorTile(i) {
  let g;
  const r = rng(i * 91 + 7);
  switch (i) {
    case 0:
    case 1:
    case 2:
      return floorBase(3 + i * 17);
    case 3: {
      // a big cracked slab
      g = floorBase(61, 2);
      g.rect(3, 4, 26, 24, C.seam);
      g.rect(4, 5, 24, 22, C.rockB);
      g.rect(4, 5, 24, 1, C.rockLight);
      g.rect(4, 5, 1, 22, C.rockLight);
      g.rect(4, 26, 24, 1, C.rockDark);
      g.line(9, 8, 15, 15, C.seam);
      g.line(15, 15, 24, 18, C.seam);
      for (let k = 0; k < 10; k++) g.set(5 + r() * 22, 6 + r() * 20, C.rockDark);
      return g;
    }
    case 4: {
      // coal dust spill: black grit, a few lumps
      g = floorBase(83, 4);
      for (let k = 0; k < 90; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 13;
        g.set(16 + Math.cos(a) * d, 17 + Math.sin(a) * d * 0.7, r() < 0.7 ? P.coal : P.coalMid);
      }
      for (const [x, y] of [
        [12, 15],
        [19, 19],
        [15, 21],
      ]) {
        g.disc(x, y, 1.6, P.coalMid);
        g.set(x - 1, y - 1, P.coalLight);
      }
      return g;
    }
    case 5: {
      // a crack glowing with embers underneath
      g = floorBase(97, 5);
      const pts = [
        [3, 9],
        [10, 13],
        [14, 20],
        [22, 22],
        [29, 28],
      ];
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, y0] = pts[k];
        const [x1, y1] = pts[k + 1];
        g.thick(x0, y0, x1, y1, 0.9, C.seam);
        g.line(x0, y0, x1, y1, C.emberDeep);
      }
      g.line(10, 13, 14, 20, P.ember);
      g.set(14, 20, P.emberLight);
      g.set(22, 22, P.emberLight);
      g.line(14, 20, 12, 27, C.emberDeep);
      return g;
    }
    case 6: {
      // a drift of grey ash
      g = floorBase(113, 5);
      g.ellipse(16, 18, 12, 7, withAlpha(C.ash, 150));
      g.ellipse(14, 17, 8, 4, withAlpha(C.ashLight, 120));
      for (let k = 0; k < 16; k++) g.set(6 + r() * 20, 13 + r() * 10, C.ashLight);
      return g;
    }
    case 7: {
      // old floor boards over a pit
      g = new Img(32, 32).rect(0, 0, 32, 32, C.seam);
      for (let k = 0; k < 4; k++) {
        const y = k * 8;
        g.rect(0, y + 1, 32, 6, k % 2 ? C.beam : C.beamDark);
        g.rect(0, y + 1, 32, 1, C.beamLight);
        g.rect(0, y + 6, 32, 1, C.beamDark);
        for (let n = 0; n < 5; n++) g.set(r() * 32, y + 2 + r() * 4, C.beamDark);
        g.set(4 + k * 7, y + 3, C.ironLight);
        g.set(27 - k * 3, y + 4, C.ironLight);
      }
      g.rect(18, 9, 6, 6, C.seam); // a broken board
      g.set(19, 10, withAlpha(P.ember, 200));
      return g;
    }
    case 8: {
      // a heat vent: iron grate over glowing coals
      g = floorBase(131, 4);
      g.rect(7, 9, 18, 14, C.seam);
      g.rect(8, 10, 16, 12, C.emberDeep);
      g.ellipse(16, 16, 6, 4, P.ember);
      g.ellipse(16, 16, 3, 2, P.emberLight);
      for (let x = 9; x < 24; x += 3) g.rect(x, 10, 1, 12, C.ironDark);
      g.rect(7, 9, 18, 1, C.ironLight);
      g.rect(7, 22, 18, 1, C.ironDark);
      g.rect(7, 9, 1, 14, C.iron);
      g.rect(24, 9, 1, 14, C.ironDark);
      return g;
    }
  }
  throw new Error(`floor ${i}`);
}

// Mine rails: wooden sleepers under two steel rails. 0 horizontal, 1 vertical, 2 crossing
function rail(i) {
  const g = new Img(32, 32);
  const sleeper = (x, y, w, h) => {
    g.rect(x, y, w, h, C.beamDark);
    g.rect(x, y, w, 1, C.beam);
    g.set(x + 1, y + 1, C.beamLight);
  };
  const steelH = (y) => {
    g.rect(0, y, 32, 2, C.ironLight);
    g.rect(0, y + 1, 32, 1, C.iron);
    g.rect(0, y + 2, 32, 1, withAlpha(P.ink, 160));
  };
  const steelV = (x) => {
    g.rect(x, 0, 2, 32, C.iron);
    g.rect(x, 0, 1, 32, C.ironLight);
    g.rect(x + 2, 0, 1, 32, withAlpha(P.ink, 160));
  };
  if (i === 0 || i === 2) for (let x = 2; x < 32; x += 8) sleeper(x, 8, 4, 17);
  if (i === 1 || i === 2) for (let y = 2; y < 32; y += 8) sleeper(7, y, 18, 4);
  if (i === 0 || i === 2) {
    steelH(10);
    steelH(20);
  }
  if (i === 1 || i === 2) {
    steelV(10);
    steelV(20);
  }
  return g;
}

// Rough mine face: lumpy rock courses, coal seams, ember veins. level 0 top, 1 bottom; single: 1 tile
function mineFace({ level = 0, single = false, seed, deco = null }) {
  const g = new Img(32, 32).rect(0, 0, 32, 32, C.seam);
  const r = rng(seed);
  for (let row = 0; row < 5; row++) {
    for (let x = -6; x < 34;) {
      const w = 5 + Math.floor(r() * 8);
      const y = row * 7 + 3 + Math.floor(r() * 2);
      const c = r() < 0.45 ? C.rock : r() < 0.8 ? C.rockB : C.rockDark;
      g.ellipse(x + w / 2, y, w / 2 + 0.5, 3.6, c);
      g.rect(x + 1.5, y - 3, w - 3, 1, C.rockLight, "clip");
      if (r() < 0.3) g.set(x + 2, y - 2, C.rockHi);
      x += w + 1;
    }
  }
  if (deco === "coal" || deco === "ember") {
    // a band of coal running across the face, catching the light
    const y0 = 10 + Math.floor(r() * 8);
    for (let x = 0; x < 32; x++) {
      const h = 5 + Math.round(Math.sin(x * 0.4 + seed) * 1.5);
      g.rect(x, y0 - Math.floor(h / 2), 1, h, P.coal);
      if (r() < 0.25) g.set(x, y0 - Math.floor(h / 2), P.coalLight);
    }
    for (let k = 0; k < 6; k++) g.set(r() * 32, y0 - 1 + r() * 3, P.coalMid);
    if (deco === "ember") {
      for (let k = 0; k < 5; k++) {
        const x = 3 + r() * 26;
        g.set(x, y0, P.ember);
        g.set(x + 1, y0, P.emberLight);
        g.set(x, y0 + 1, C.emberDeep);
      }
    }
  } else if (deco === "crack") {
    g.thick(6, 2, 13, 13, 0.7, P.ink);
    g.thick(13, 13, 11, 24, 0.7, P.ink);
    g.thick(13, 13, 23, 19, 0.7, P.ink);
    g.line(7, 3, 13, 12, C.emberDeep);
    g.line(14, 13, 22, 18, P.ember);
    g.set(13, 13, P.emberLight);
  } else if (deco === "pick") {
    // marks left by pickaxes
    for (let k = 0; k < 5; k++) {
      const x = 4 + r() * 22;
      const y = 4 + r() * 20;
      g.line(x, y, x + 3, y + 2, C.rockHi);
      g.line(x, y + 1, x + 3, y + 3, C.seam);
    }
  }
  for (let y = 0; y < 32; y++) {
    const t = single ? y / 32 : (level * 32 + y) / 64;
    g.mul(0, y, 32, 1, 1.12 - t * 0.5);
  }
  if (level === 0 || single) {
    g.rect(0, 0, 32, 2, withAlpha(P.ink, 210));
    g.rect(0, 2, 32, 1, withAlpha(P.ink, 100));
  }
  if (level === 1 || single) {
    // coal grit heaped at the foot of the face
    for (let x = 0; x < 32; x++) {
      const h = 3 + Math.floor(Math.sin(x * 0.7 + seed) * 1.5 + r() * 2);
      g.rect(x, 32 - h, 1, h, r() < 0.8 ? P.coal : P.coalMid);
    }
    for (let k = 0; k < 3; k++) g.set(r() * 32, 29 + r() * 2, P.ember);
  }
  g.nmode = "face";
  return g;
}

// Same layout as `walls` (see WALL in src/sprites.ts): 16 caps, 4 nubs, then the faces.
// Face variants 0 plain, 1 pick marks, 2 plain, 3 crack, 4 coal seam, 5 glowing seam;
// single 0 plain, 1 pick marks, 2 crack, 3 coal seam
function minesWalls() {
  const caps = recolor(wallsSheet(), [
    [P.capDeep, hex("#120B0B")],
    [P.capMid, hex("#1E1514")],
    [P.rimDark, hex("#2E211E")],
    [P.rim, hex("#4C3A32")],
    [P.rimLight, hex("#76604E")],
  ]).frames.slice(0, 20);
  const variants = [null, "pick", null, "crack", "coal", "ember"];
  const out = [...caps];
  variants.forEach((deco, i) => out.push(mineFace({ level: 0, seed: 70 + i, deco })));
  variants.forEach((deco, i) => out.push(mineFace({ level: 1, seed: 90 + i, deco })));
  [null, "pick", "crack", "coal"].forEach((deco, i) =>
    out.push(mineFace({ single: true, seed: 110 + i, deco })),
  );
  return sheet(out, 8);
}

// =============================================================================
// Props
// =============================================================================

function minecart(g, x, y, full) {
  // a small iron tub on four wheels, side view
  g.rect(x + 2, y + 4, 22, 11, C.iron);
  g.rect(x, y + 2, 26, 3, C.ironLight);
  g.shade(C.iron, C.ironLight, C.ironDark, 1);
  for (const rx of [x + 4, x + 12, x + 20]) g.set(rx, y + 8, C.ironLight);
  g.rect(x + 2, y + 10, 22, 1, P.rustDark);
  g.set(x + 8, y + 12, P.rust);
  g.set(x + 17, y + 6, P.rust);
  for (const wx of [x + 6, x + 20]) {
    g.disc(wx, y + 16, 3, C.ironDark);
    g.set(wx, y + 16, C.ironLight);
  }
  if (full) {
    for (const [cx, cy, rr] of [
      [x + 6, y + 1, 3.2],
      [x + 12, y - 1, 4],
      [x + 19, y + 1, 3.4],
      [x + 15, y + 2, 2.6],
    ])
      g.disc(cx, cy, rr, P.coalMid);
    g.shade(P.coalMid, P.coalLight, P.coal, 1);
    g.set(x + 11, y, P.ember);
  }
}

function pickaxe(g, x, y, angle) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  g.thick(x, y, x + dx * 18, y + dy * 18, 0.8, C.beam);
  g.line(x, y, x + dx * 17, y + dy * 17, C.beamLight);
  const hx = x + dx * 18;
  const hy = y + dy * 18;
  g.thick(hx - dy * 7, hy + dx * 7, hx + dy * 7, hy - dx * 7, 1, C.iron);
  g.line(hx - dy * 7, hy + dx * 7, hx, hy, C.ironLight);
}

function propFrame(i) {
  const g = new Img(32, 32);
  const r = rng(i * 37 + 11);
  switch (i) {
    case 0:
    case 1:
      minecart(g, 3, 10, i === 1);
      break;
    case 2:
    case 3: {
      // coal heaps
      const big = i === 2;
      const lumps = big ? 14 : 7;
      for (let k = 0; k < lumps; k++) {
        const t = k / lumps;
        const x = 16 + (r() - 0.5) * (big ? 22 : 14) * (1 - t * 0.5);
        const y = (big ? 26 : 27) - t * (big ? 14 : 8) + r() * 2;
        g.disc(x, y, 2.4 + r() * 2.2, P.coalMid);
      }
      g.shade(P.coalMid, P.coalLight, P.coal, 1);
      for (let k = 0; k < (big ? 4 : 2); k++) g.set(10 + r() * 12, 16 + r() * 10, P.coalLight);
      g.set(14, 22, P.ember);
      break;
    }
    case 4:
      // two pickaxes crossed on the ground
      pickaxe(g, 5, 26, -0.6);
      pickaxe(g, 27, 26, Math.PI + 0.6);
      break;
    case 5:
      // a crate of tools
      g.rect(6, 12, 20, 15, C.beam);
      g.shade(C.beam, C.beamLight, C.beamDark, 1);
      g.rect(6, 18, 20, 1, C.beamDark);
      g.line(7, 13, 25, 26, C.beamDark);
      g.rect(9, 6, 2, 7, C.beamLight); // shovel handle
      g.rect(20, 7, 3, 6, C.iron); // a hammer
      g.rect(18, 6, 7, 2, C.ironLight);
      break;
    case 6:
      // a water bucket (for the chimneys)
      g.rect(9, 14, 14, 13, C.beamDark);
      g.rect(10, 14, 12, 12, C.beam);
      g.shade(C.beam, C.beamLight, C.beamDark, 1);
      g.rect(9, 17, 14, 1, C.iron);
      g.rect(9, 24, 14, 1, C.iron);
      g.ellipse(16, 14, 6, 2, P.waterDark);
      g.ellipse(15, 13.6, 3, 1, P.waterLight);
      break;
    case 7:
      // fallen rocks
      for (const [x, y, rx, ry] of [
        [11, 23, 6, 4.5],
        [20, 24, 5, 4],
        [16, 19, 4, 3.5],
        [25, 27, 2.5, 2],
      ])
        g.ellipse(x, y, rx, ry, C.rock);
      g.shade(C.rock, C.rockHi, C.rockDark, 1);
      break;
    case 8:
      // a shovel stuck in a heap of coal
      for (let k = 0; k < 6; k++) g.disc(10 + k * 2.5, 26 - (k % 3), 3, P.coalMid);
      g.shade(P.coalMid, P.coalLight, P.coal, 1);
      g.thick(21, 4, 17, 20, 0.7, C.beam);
      g.rect(19, 3, 5, 2, C.beamLight);
      g.ellipse(16, 22, 3.5, 4, C.iron);
      g.set(15, 21, C.ironLight);
      break;
    case 9:
      // a stack of timber for the shoring
      for (let k = 0; k < 3; k++) {
        g.rect(4 + k * 2, 22 - k * 5, 24 - k * 4, 5, C.beam);
        g.rect(4 + k * 2, 22 - k * 5, 24 - k * 4, 1, C.beamLight);
        g.disc(4 + k * 2, 24.5 - k * 5, 2.5, C.beamLight);
        g.set(4 + k * 2, 24 - k * 5, C.beamDark);
      }
      break;
    case 10:
      // the Troll's corner: a blanket far too small for him, a hot water bottle, a sock
      g.ellipse(16, 23, 13, 6, C.wool);
      for (let x = 5; x < 29; x += 4) g.rect(x, 18, 2, 10, C.woolLight, "clip");
      g.ellipse(21, 21, 5, 3.5, hex("#D86A3A"));
      g.rect(24, 18, 2, 2, C.furDark);
      g.set(19, 20, hex("#F7A070"));
      g.rect(7, 19, 5, 3, P.sunDark);
      g.rect(7, 22, 3, 2, P.sunDark);
      break;
    case 11:
      // night lights: a crowd of candle stubs (the Troll is afraid of the dark)
      for (const [x, y, h] of [
        [9, 26, 5],
        [14, 24, 7],
        [19, 27, 4],
        [23, 23, 6],
        [12, 28, 3],
        [26, 27, 4],
      ]) {
        g.rect(x, y - h, 2, h, P.plaster);
        g.set(x, y - h, P.white);
        g.rect(x - 1, y, 4, 1, P.plasterDark);
        g.set(x, y - h - 1, P.sun);
        g.set(x + 1, y - h - 2, P.sunLight);
      }
      break;
    case 12: {
      // a chalk drawing on the rock: a big troll shivering by a tiny fire (no outline)
      const chalk = withAlpha(P.white, 190);
      for (let y = 6; y < 26; y++)
        for (let x = 4; x < 22; x++) {
          const d = Math.hypot((x - 13) / 7, (y - 16) / 8);
          if (d > 0.85 && d < 1) g.set(x, y, chalk);
        }
      g.set(10, 14, chalk);
      g.set(16, 14, chalk);
      g.line(11, 19, 15, 19, chalk);
      g.line(4, 12, 2, 10, chalk);
      g.line(22, 12, 24, 10, chalk);
      g.line(3, 20, 1, 21, chalk);
      g.line(23, 27, 26, 21, withAlpha(P.sun, 220));
      g.line(26, 21, 29, 27, withAlpha(P.sun, 220));
      g.line(23, 27, 29, 27, withAlpha(P.ember, 220));
      return g;
    }
    case 13:
      // a glowing crack in the floor (decal)
      g.thick(4, 18, 12, 15, 0.8, C.seam);
      g.thick(12, 15, 20, 19, 0.8, C.seam);
      g.thick(20, 19, 28, 16, 0.8, C.seam);
      g.line(4, 18, 12, 15, C.emberDeep);
      g.line(12, 15, 20, 19, P.ember);
      g.line(20, 19, 28, 16, C.emberDeep);
      g.set(12, 15, P.emberLight);
      g.set(20, 19, P.emberLight);
      return g;
    case 14:
      // a pile of ash (decal)
      g.ellipse(16, 22, 10, 4, withAlpha(C.ash, 200));
      g.ellipse(15, 21, 6, 2.5, withAlpha(C.ashLight, 200));
      for (let k = 0; k < 8; k++) g.set(8 + r() * 16, 19 + r() * 6, C.ashLight);
      return g;
    case 15:
      // a broken lantern on its side
      g.rect(10, 18, 12, 9, C.ironDark);
      g.rect(11, 19, 10, 7, withAlpha(P.sunLight, 90));
      g.line(12, 19, 18, 25, P.white);
      g.rect(8, 21, 2, 4, C.iron);
      g.ring(24, 22, 3, 1, C.iron);
      break;
  }
  g.outline(P.ink);
  return g;
}

// Tall props, 32x64: chimneys (cold, warning glow, blasting, doused), timber shoring,
// a hanging lantern and a mine tunnel mouth
function chimney(g, state) {
  const hot = state === 1 || state === 2;
  const wet = state === 3;
  // furnace base
  g.rect(4, 42, 24, 18, C.iron);
  g.rect(3, 41, 26, 3, C.ironLight);
  g.shade(C.iron, C.ironLight, C.ironDark, 1);
  for (const x of [6, 25]) for (const y of [46, 56]) g.set(x, y, C.ironLight);
  // the stack: courses of dark rock bound by iron hoops
  for (let y = 6; y < 41; y++) {
    const half = 6 + Math.floor((y - 6) / 14);
    g.rect(16 - half, y, half * 2, 1, Math.floor(y / 4) % 2 ? C.rock : C.rockB);
  }
  for (let y = 9; y < 41; y += 4) g.rect(9, y, 14, 1, C.seam, "clip");
  for (let y = 6; y < 41; y += 8) g.set(13 + (y % 3), y + 2, C.rockLight);
  g.rect(9, 6, 1, 35, C.rockLight, "clip");
  g.rect(22, 6, 1, 35, C.rockDark, "clip");
  for (const y of [14, 28]) {
    g.rect(8, y, 16, 2, C.ironDark);
    g.rect(8, y, 16, 1, C.ironLight);
  }
  // cap
  g.rect(7, 3, 18, 4, C.ironDark);
  g.rect(7, 3, 18, 1, C.ironLight);
  g.rect(9, 1, 14, 2, C.iron);
  // the fire mouth, facing south
  const mouth = state === 2 ? C.lava : state === 1 ? P.ember : wet ? C.seam : C.soot;
  g.ellipse(16, 53, 7, 5, P.ink);
  g.rect(9, 53, 14, 6, P.ink);
  g.ellipse(16, 53, 6, 4, mouth);
  g.rect(10, 53, 12, 5, mouth);
  if (state === 1) g.ellipse(16, 56, 4, 2, P.emberLight);
  else if (state === 2) g.ellipse(16, 55, 5, 3, P.white);
  else if (!wet) {
    g.set(13, 56, C.emberDeep);
    g.set(18, 57, C.emberDeep);
  }
  for (let x = 10; x < 23; x += 3) g.rect(x, 50, 1, 9, C.ironDark);
  if (hot) {
    // the iron and the stones glow red-hot
    for (let y = 30; y < 41; y++) g.mul(0, y, 32, 1, 1 + (y - 30) * (state === 2 ? 0.05 : 0.03));
    g.line(11, 32, 13, 38, P.ember);
    g.line(20, 24, 21, 30, P.ember);
    g.line(13, 38, 12, 40, P.emberLight);
    g.rect(9, 1, 14, 2, state === 2 ? P.emberLight : P.ember);
  }
  if (wet) {
    // dripping and blackened: put out for now
    g.rect(9, 1, 14, 2, P.waterDark);
    for (const x of [8, 13, 19, 24]) {
      g.rect(x, 42, 1, 4 + (x % 3), P.waterLight);
      g.set(x, 46 + (x % 3), P.white);
    }
    g.ellipse(16, 61, 9, 2, withAlpha(P.waterDark, 200));
  }
}

function tallFrame(i) {
  const g = new Img(32, 64);
  if (i <= 3) chimney(g, i);
  else if (i === 4) {
    // timber shoring: two posts and a cap beam, against the face
    for (const x of [2, 24]) {
      g.rect(x, 6, 6, 58, C.beam);
      g.rect(x, 6, 1, 58, C.beamLight);
      g.rect(x + 5, 6, 1, 58, C.beamDark);
      for (let y = 14; y < 64; y += 11) g.set(x + 2, y, C.beamDark);
    }
    g.rect(0, 2, 32, 6, C.beam);
    g.rect(0, 2, 32, 1, C.beamLight);
    g.rect(0, 7, 32, 1, C.beamDark);
    for (const x of [4, 27]) g.set(x, 4, C.ironLight);
    g.rect(8, 8, 3, 3, C.beamDark);
    g.rect(21, 8, 3, 3, C.beamDark);
  } else if (i === 5) {
    // a hanging lantern on a chain (its flame lit, the glass glowing)
    for (let y = 0; y < 30; y += 3) {
      g.rect(15, y, 2, 2, C.ironLight);
      g.set(16, y + 2, C.ironDark);
    }
    g.ring(16, 31, 2.5, 1, C.iron);
    g.rect(11, 33, 10, 2, C.ironDark);
    g.rect(10, 35, 12, 12, C.ironDark);
    g.rect(12, 36, 8, 10, P.sunLight);
    g.rect(13, 37, 6, 8, P.sun);
    g.ellipse(16, 42, 1.6, 2.6, P.white);
    g.rect(15, 35, 2, 12, C.ironDark);
    g.rect(10, 47, 12, 2, C.iron);
    g.rect(13, 49, 6, 1, C.ironDark);
  } else {
    // mine tunnel mouth: a timbered arch over the dark, the rails run in
    for (let y = 10; y < 64; y++)
      for (let x = 5; x < 27; x++) {
        if (y > 18 || Math.hypot(x + 0.5 - 16, y - 18) < 11) g.set(x, y, hex("#07040A"));
      }
    for (let y = 36; y < 64; y += 7) g.rect(8, y, 16, 2, hex("#24170F"));
    g.rect(10, 34, 2, 30, C.ironDark);
    g.rect(20, 34, 2, 30, C.ironDark);
    for (const x of [2, 25]) {
      g.rect(x, 8, 5, 56, C.beam);
      g.rect(x, 8, 1, 56, C.beamLight);
      g.rect(x + 4, 8, 1, 56, C.beamDark);
    }
    g.rect(1, 5, 30, 5, C.beam);
    g.rect(1, 5, 30, 1, C.beamLight);
    g.rect(1, 9, 30, 1, C.beamDark);
    g.set(16, 7, C.brass);
  }
  g.outline(P.ink);
  return g;
}

// =============================================================================
// Effects: fire, blasts, soot, ember shots, holes, clods
// =============================================================================

// A small patch of flames on the floor, 4 frames (unoutlined, additive-friendly)
function firePatch(k) {
  const g = new Img(24, 24);
  soft(g, 12, 18, 10, P.ember, 120);
  [
    [7, 6],
    [12, 9],
    [17, 7],
  ].forEach(([x, h], n) => {
    const hh = h + [0, 2, -1, 1][(k + n) % 4];
    const sway = [0, 1, 0, -1][(k + n * 2) % 4];
    for (let y = 0; y < hh; y++) {
      const w = (1 - y / hh) * 2.6;
      g.ellipse(x + sway * (y / hh), 19 - y, w, 0.8, y < hh * 0.4 ? P.emberLight : P.ember);
    }
  });
  g.ellipse(12, 19, 6, 1.8, P.ember);
  g.ellipse(12, 19, 3, 1, P.emberLight);
  return g;
}

// A chimney blast: a ring of fire bursting out across the floor, 4 frames
function blast(k) {
  const g = new Img(48, 48);
  const R = [10, 17, 21, 22][k];
  soft(g, 24, 30, R + 4, P.ember, [200, 230, 190, 120][k]);
  for (let n = 0; n < 12; n++) {
    const a = (n / 12) * Math.PI * 2 + k * 0.4;
    const x = 24 + Math.cos(a) * R * 0.9;
    const y = 30 + Math.sin(a) * R * 0.55;
    const h = [6, 10, 9, 5][k] + (n % 3) * 2;
    for (let j = 0; j < h; j++) {
      const w = (1 - j / h) * 2.4;
      g.ellipse(x, y - j, w, 0.8, j < h * 0.45 ? P.emberLight : P.ember);
    }
  }
  soft(g, 24, 30, R * 0.6, C.lava, [255, 230, 160, 80][k]);
  if (k < 2) soft(g, 24, 28, 6, P.white, 230);
  return g;
}

// Thick soot cloud (the Golems' blinding smoke), 2 frames
function sootCloud(k) {
  const g = new Img(48, 48);
  const r = rng(k * 13 + 5);
  for (let n = 0; n < 9; n++) {
    const a = r() * Math.PI * 2;
    const d = r() * 11;
    soft(g, 24 + Math.cos(a) * d, 24 + Math.sin(a) * d * 0.8, 11 + r() * 6, hex("#17111A"), 235);
  }
  for (let n = 0; n < 4; n++) soft(g, 14 + r() * 20, 14 + r() * 16, 5, P.coalLight, 80);
  return g;
}

// An ember shot: dark coal with an orange rim, 2 frames
function emberShot(k) {
  const g = new Img(16, 16);
  soft(g, 8, 8, 7, P.ember, 120 + k * 40);
  g.disc(8, 8, 3.6, P.ember);
  g.disc(8, 8, 2.8, P.coal);
  g.set(7, 7, P.coalLight);
  g.set(9 - k, 6 + k, P.emberLight);
  return g;
}

// The hole Tiède digs: a dark pit rimmed with clods, warm at the bottom
function hole() {
  const g = new Img(48, 32);
  g.ellipse(24, 17, 21, 12, P.earth);
  g.ellipse(24, 17, 18, 10, P.mudDark);
  g.ellipse(24, 18, 15, 8, hex("#120A0C"));
  soft(g, 24, 21, 8, P.ember, 110);
  const r = rng(77);
  for (let n = 0; n < 14; n++) {
    const a = (n / 14) * Math.PI * 2;
    g.disc(
      24 + Math.cos(a) * 19,
      17 + Math.sin(a) * 10.5,
      2 + r() * 1.5,
      r() < 0.5 ? P.mud : P.mudLight,
    );
  }
  g.outline(P.ink);
  return g;
}

// A clod of hot earth Tiède lobs, 2 frames
function clod(k) {
  const g = new Img(16, 16);
  g.disc(8, 8, 3.4, P.mud);
  g.disc(7.5, 7.5, 2, P.mudLight);
  g.set(9 - k, 9, P.ember);
  g.set(7 + k, 6, P.emberLight);
  g.outline(P.ink);
  return g;
}

// =============================================================================
// Monsters
// =============================================================================

// Golem de Suie, 40x40. 0-3 walk, 4-6 spit soot (inhale, puff, recover), 7-8 charge (crouch, lunge)
function golem(f) {
  const g = new Img(40, 40);
  const S = 1.25;
  const X = (v) => 20 + (v - 16) * S;
  const Y = (v) => 36 + (v - 28) * S;
  const L = (v) => Math.round(v * S);
  const walk = f < 4 ? f : 0;
  const spit = f >= 4 && f <= 6 ? f - 4 : -1;
  const charge = f >= 7 ? f - 7 : -1;
  const b = (f < 4 && walk % 2 ? -1 : 0) + (spit === 0 ? -1 : 0) + (charge === 0 ? 2 : 0);
  const lean = charge === 1 ? 2 : 0;
  const ll = f < 4 && walk === 1 ? 2 : 0;
  const rl = f < 4 && walk === 3 ? 2 : 0;
  g.rect(X(10), Y(22 - ll), L(5), L(6), P.coalMid);
  g.rect(X(18), Y(22 - rl), L(5), L(6), P.coalMid);
  g.ellipse(X(16 + lean), Y(16 + b), 9 * S, (7.5 - (charge === 0 ? 1 : 0)) * S, P.coalMid);
  g.ellipse(X(16 + lean * 1.5), Y(8.5 + b), 6 * S, 4.5 * S, P.coalMid);
  const armUp = spit === 0 ? -2 : charge === 1 ? 2 : 0;
  g.ellipse(X(5.5 + lean), Y(17 + b + (rl ? -1 : 0) + armUp), 3.5 * S, 5 * S, P.coalMid);
  g.ellipse(X(26.5 + lean), Y(17 + b + (ll ? -1 : 0) + armUp), 3.5 * S, 5 * S, P.coalMid);
  g.shade(P.coalMid, P.coalLight, P.coal, 2);
  g.line(X(10), Y(12 + b), X(13), Y(10 + b), P.coalLight);
  g.line(X(19), Y(20 + b), X(22), Y(18 + b), P.coal);
  // glowing cracks: brighter as it winds up a charge
  const hot = charge >= 0 ? P.emberLight : P.ember;
  g.line(X(12 + lean), Y(13 + b), X(14 + lean), Y(17 + b), hot);
  g.line(X(14 + lean), Y(17 + b), X(12 + lean), Y(20 + b), hot);
  g.line(X(20 + lean), Y(12 + b), X(19 + lean), Y(16 + b), hot);
  g.line(X(19 + lean), Y(16 + b), X(21 + lean), Y(19 + b), hot);
  g.set(X(14 + lean), Y(17 + b), P.emberLight);
  g.set(X(19 + lean), Y(16 + b), P.emberLight);
  const hx = lean * 1.5;
  g.rect(X(12 + hx), Y(8 + b), L(3), 1, P.emberLight);
  g.rect(X(17 + hx), Y(8 + b), L(3), 1, P.emberLight);
  g.set(X(12 + hx), Y(7 + b), P.coal);
  g.set(X(19 + hx), Y(7 + b), P.coal);
  if (spit === 1) {
    g.ellipse(X(16 + hx), Y(11.5 + b), 2.5, 2, P.ink);
    g.ellipse(X(16 + hx), Y(11.5 + b), 1.4, 1, P.ember);
  } else g.rect(X(14 + hx), Y(11 + b), L(4), 1, P.ember);
  g.outline(P.ink);
  // soot pouring out of its mouth, or leaking from its back
  if (spit === 1) {
    for (let n = 0; n < 4; n++)
      g.disc(X(19 + n * 3), Y(12 - n * 2), 1.6 + n * 0.7, withAlpha(P.coal, 230 - n * 35));
  } else if (charge < 0) {
    g.disc(X(23 + walk), Y(3 - (walk % 2)), (1.6 + walk * 0.3) * S, withAlpha(P.smoke, 170));
    g.disc(X(26 + walk * 0.5), Y(1), S, withAlpha(P.smoke, 110));
  }
  return g;
}

// Escarbille, 24x24: a hopping live ember. 0-3 hop, 4-5 spark (drops a fire)
function escarbille(f) {
  const g = new Img(24, 24);
  const hop = [0, -2, -3, -1, 0, 1][f];
  const squash = f === 0 || f === 4 ? 1 : 0;
  const cy = 16 + hop;
  [
    [8, 5],
    [12, 8],
    [16, 5],
  ].forEach(([x, h], n) => {
    const hh = h + ((f + n) % 3) - 1 + (f >= 4 ? 2 : 0);
    const sway = (f + n) % 2 ? 1 : -1;
    for (let y = 0; y < hh; y++) {
      const w = (1 - y / hh) * 2.2;
      g.ellipse(x + sway * (y / hh), cy - 4 - y, w, 0.8, y < hh * 0.5 ? P.ember : P.emberLight);
    }
  });
  g.ellipse(12, cy, 6 + squash, 5 - squash, P.coalMid);
  g.shade(P.coalMid, P.coalLight, P.coal, 1);
  g.line(8, cy + 1, 11, cy + 3, P.ember);
  g.line(14, cy + 2, 16, cy, P.ember);
  g.rect(9, cy + 4 - squash, 2, 2, P.coal);
  g.rect(13, cy + 4 - squash, 2, 2, P.coal);
  g.rect(9, cy - 2, 2, 2, P.emberLight);
  g.rect(13, cy - 2, 2, 2, P.emberLight);
  g.set(10, cy - 2, P.white);
  g.set(14, cy - 2, P.white);
  if (f >= 4) g.ellipse(12, cy + 1.5, 1.4, 1, P.ink);
  g.outline(P.ink);
  if (f >= 4)
    for (const [x, y] of [
      [3, cy - 6],
      [20, cy - 4],
      [2, cy + 2],
    ])
      g.set(x, y, P.emberLight);
  else g.set(18 + (f % 2), cy - 9 - f, withAlpha(P.emberLight, 200));
  return g;
}

// Le Wagonnet Fou, 48x48. 0-3 side roll (faces right), 4-5 front, 6-7 back, 8-9 idle steaming
function wagonnet(f) {
  const g = new Img(48, 48);
  const side = f < 4 || f >= 8;
  const k = f % 2;
  const y = 10;
  if (side) {
    // the tub, flaring at the top
    for (let j = 0; j < 20; j++) {
      const inset = Math.floor(j * 0.25);
      g.rect(5 + inset, y + 8 + j, 38 - inset * 2, 1, C.iron);
    }
    g.rect(3, y + 6, 42, 4, C.ironLight);
    g.shade(C.iron, C.ironLight, C.ironDark, 1);
    g.rect(5, y + 15, 38, 2, P.rustDark);
    g.rect(6, y + 25, 36, 1, C.ironDark);
    for (const x of [8, 16, 24]) g.set(x, y + 12, C.ironLight);
    g.set(12, y + 23, P.rust);
    g.set(20, y + 19, P.rust);
    // a burning heap of coal
    for (const [cx, cy, rr] of [
      [10, y + 4, 4],
      [17, y + 1, 5.5],
      [26, y + 2, 5],
      [34, y + 4, 4.5],
      [22, y - 2, 4],
    ])
      g.disc(cx, cy, rr, P.coalMid);
    g.shade(P.coalMid, P.coalLight, P.coal, 1);
    for (const [x, yy] of [
      [14, y + 2],
      [24, y],
      [31, y + 4],
      [20, y - 3],
    ])
      g.set(x, yy, f >= 8 && k ? P.emberLight : P.ember);
    // the face on its flank: glaring headlamp eyes, a grille of teeth
    g.rect(27, y + 11, 6, 3, P.ink);
    g.rect(36, y + 11, 5, 3, P.ink);
    g.rect(28, y + 12, 4, 1, P.emberLight);
    g.rect(37, y + 12, 3, 1, P.emberLight);
    g.line(26, y + 9, 33, y + 11, P.ink);
    g.line(42, y + 9, 36, y + 11, P.ink);
    g.rect(28, y + 17, 13, 5, P.ink);
    for (let x = 29; x < 41; x += 2) g.rect(x, y + 17, 1, 2, P.white);
    for (let x = 30; x < 41; x += 2) g.rect(x, y + 20, 1, 2, P.white);
    // wheels with turning spokes
    for (const wx of [13, 35]) {
      const wy = y + 30;
      g.disc(wx, wy, 5.5, C.ironDark);
      g.ring(wx, wy, 5.5, 1, C.ironLight);
      const a0 = (f < 4 ? f : 0) * (Math.PI / 8);
      for (let s = 0; s < 2; s++) {
        const a = a0 + (s * Math.PI) / 2;
        g.line(
          wx - Math.cos(a) * 4,
          wy - Math.sin(a) * 4,
          wx + Math.cos(a) * 4,
          wy + Math.sin(a) * 4,
          C.iron,
        );
      }
      g.disc(wx, wy, 1.4, P.rust);
    }
  } else {
    const front = f < 6;
    g.rect(9, y + 8, 30, 20, C.iron);
    g.rect(7, y + 6, 34, 4, C.ironLight);
    g.shade(C.iron, C.ironLight, C.ironDark, 1);
    for (const [cx, cy, rr] of [
      [15, y + 4, 5],
      [24, y + 1, 6],
      [33, y + 4, 5],
    ])
      g.disc(cx, cy, rr, P.coalMid);
    g.shade(P.coalMid, P.coalLight, P.coal, 1);
    g.set(20, y + 1, P.ember);
    g.set(29, y + 3, P.ember);
    if (front) {
      g.rect(13, y + 12, 8, 4, P.ink);
      g.rect(27, y + 12, 8, 4, P.ink);
      g.rect(14, y + 13, 6, 2, P.emberLight);
      g.rect(28, y + 13, 6, 2, P.emberLight);
      g.line(11, y + 9, 21, y + 12, P.ink);
      g.line(37, y + 9, 27, y + 12, P.ink);
      g.rect(15, y + 19, 18, 6, P.ink);
      for (let x = 16; x < 33; x += 2) g.rect(x, y + 19, 1, 2, P.white);
      for (let x = 17; x < 33; x += 2) g.rect(x, y + 23, 1, 2, P.white);
    } else {
      g.rect(14, y + 14, 20, 2, P.rustDark);
      g.rect(22, y + 18, 4, 6, C.ironDark);
    }
    for (const wx of [12, 36]) {
      g.rect(wx - 3, y + 27, 6, 9, C.ironDark);
      g.rect(wx - 3, y + 29 + (k ? 0 : 3), 6, 1, C.ironLight);
    }
  }
  g.outline(P.ink);
  // steam and soot from the coal
  const n = f >= 8 ? 3 : 1;
  for (let i = 0; i < n; i++)
    g.disc(16 + i * 6 + k * 2, 6 - i * 2 - k, 2 + i * 0.6, withAlpha(P.smoke, 170 - i * 40));
  return g;
}

// Le Mineur de Cendres, 64x64: a giant soot-matted mole miner, helmet and headlamp,
// pickaxe and coal sack. 0-3 walk, 4-7 swing (raise, overhead, strike, recover), 8-9 roar
function mineur(f) {
  const g = new Img(64, 64);
  const walk = f < 4 ? f : -1;
  const swing = f >= 4 && f < 8 ? f - 4 : -1;
  const roar = f >= 8 ? f - 8 : -1;
  const b = walk >= 0 ? (walk % 2 ? -1 : 0) : swing === 2 ? 2 : roar >= 0 ? -1 : 0;
  // coal sack on the back
  g.ellipse(17, 32 + b, 9, 11, P.mud);
  g.shade(P.mud, P.mudLight, P.mudDark, 1);
  g.rect(12, 23 + b, 10, 2, P.mudDark);
  for (const [x, yy] of [
    [13, 21],
    [17, 20],
    [21, 22],
  ])
    g.disc(x, yy + b, 2.4, P.coalMid);
  // legs
  const ll = walk === 1 ? 2 : 0;
  const rl = walk === 3 ? 2 : 0;
  g.ellipse(24, 57 - ll, 6, 4.5, C.soot);
  g.ellipse(40, 57 - rl, 6, 4.5, C.soot);
  // body: pear-shaped, matted soot fur over russet
  g.ellipse(32, 42 + b, 15, 14, P.coalMid);
  g.ellipse(32, 28 + b, 12, 10, P.coalMid);
  g.shade(P.coalMid, P.coalLight, P.coal, 2);
  g.ellipse(32, 45 + b, 8, 8, C.furDark);
  g.ellipse(31, 43 + b, 5, 5, C.fur);
  for (let n = 0; n < 6; n++) g.set(27 + n * 2, 39 + b + (n % 2) * 2, P.coal);
  // ember veins
  g.line(21, 37 + b, 24, 44 + b, P.ember);
  g.line(24, 44 + b, 22, 50 + b, C.emberDeep);
  g.line(42, 35 + b, 44, 42 + b, P.ember);
  g.set(24, 44 + b, P.emberLight);
  const hy = 29 + b + (swing === 2 ? 2 : 0);
  // snout and nose
  g.ellipse(32, hy + 3, 6, 4, P.coalLight);
  g.ellipse(32, hy + 6, 3, 2, C.nose);
  g.set(31, hy + 5, P.white);
  // eyes behind cracked goggles: red embers
  for (const ex of [26, 38]) {
    g.disc(ex, hy - 2, 3.5, C.brassDark);
    g.disc(ex, hy - 2, 2.6, P.ink);
    g.disc(ex, hy - 2, 1.4, roar >= 0 ? P.emberLight : P.error);
  }
  g.rect(29, hy - 2, 6, 1, C.brassDark);
  g.line(37, hy - 4, 39, hy, P.white);
  if (roar >= 0) {
    g.ellipse(32, hy + 10, 4, 3 + roar, P.ink);
    g.rect(29, hy + 8, 2, 2, P.white);
    g.rect(33, hy + 8, 2, 2, P.white);
  } else g.rect(29, hy + 9, 6, 1, P.ink);
  // miner's helmet with the headlamp
  g.ellipse(32, hy - 10, 12, 6, P.sunDark);
  g.rect(19, hy - 8, 26, 2, P.sunDark);
  g.shade(P.sunDark, P.sun, C.brassDark, 1);
  g.rect(19, hy - 6, 26, 1, C.brassDark);
  g.disc(32, hy - 12, 3.6, C.iron);
  g.disc(32, hy - 12, 2.6, roar >= 0 ? P.white : P.sunLight);
  g.set(31, hy - 13, P.white);
  // arms and claws; the pickaxe in its right paw (screen right)
  const arm = [
    [44, 40, 49, 30],
    [44, 34, 46, 18],
    [44, 38, 51, 48],
    [44, 40, 49, 38],
  ];
  const [ax0, ay0, ax1, ay1] =
    swing >= 0 ? arm[swing] : roar >= 0 ? [44, 32, 52, 18] : [44, 40, 48, 46 - ll];
  const lx = roar >= 0 ? 12 : 16;
  const ly = roar >= 0 ? 18 : 46 - rl;
  g.thick(ax0, ay0 + b, ax1, ay1 + b, 3.5, P.coalMid);
  g.thick(20, 38 + b, lx, ly + b, 3.5, P.coalMid);
  g.shade(P.coalMid, P.coalLight, P.coal, 1);
  for (const [cx, cy] of [
    [ax1, ay1 + b],
    [lx, ly + b],
  ])
    for (let n = -1; n <= 1; n++) g.thick(cx + n * 2, cy + 2, cx + n * 2.6, cy + 5, 0.6, C.fur);
  if (roar < 0) {
    // the pickaxe: handle from the paw, iron head
    const a = swing >= 0 ? [-1.2, -2.4, 0.9, -0.4][swing] : -0.9;
    const hx = ax1 + Math.cos(a) * 18;
    const hy2 = ay1 + b + Math.sin(a) * 18;
    g.thick(ax1, ay1 + b, hx, hy2, 1, C.beam);
    g.line(ax1, ay1 + b, hx, hy2, C.beamLight);
    const px = -Math.sin(a);
    const py = Math.cos(a);
    g.thick(hx - px * 8, hy2 - py * 8, hx + px * 8, hy2 + py * 8, 1.4, C.iron);
    g.line(hx - px * 8, hy2 - py * 8, hx, hy2, C.ironLight);
  }
  g.outline(P.ink);
  if (swing === 2)
    for (const [x, yy] of [
      [56, 50],
      [60, 46],
      [53, 56],
      [61, 53],
    ])
      g.set(x, yy, P.emberLight);
  if (roar >= 0)
    for (const [x, yy] of [
      [8, 12],
      [56, 8],
      [6, 26],
      [58, 22],
    ])
      g.set(x + roar, yy, P.sunLight);
  return g;
}

// =============================================================================
// Tiède, la Taupe Géothermale (the purified Mineur), 32x32, faces right.
// 0-1 idle, 2-5 run, 6-8 throw (scoop, wind-up, release), 9-12 burrow (dig in, under, peek, pop out)
// =============================================================================

function tiede(f) {
  const g = new Img(32, 32);
  const idle = f < 2 ? f : -1;
  const run = f >= 2 && f < 6 ? f - 2 : -1;
  const thr = f >= 6 && f < 9 ? f - 6 : -1;
  const bur = f >= 9 ? f - 9 : -1;
  if (bur === 1 || bur === 2) {
    // only a mound of warm earth shows; her goggles peek out on frame 2
    g.ellipse(16, 26, 10 - bur, 4, P.mud);
    g.ellipse(15, 25, 6, 2, P.mudLight);
    for (const [x, y] of [
      [7, 26],
      [25, 27],
      [12, 23],
      [20, 22],
    ])
      g.disc(x, y, 1.5, P.mudDark);
    if (bur === 2) {
      g.disc(13, 22, 1.8, C.brass);
      g.disc(19, 22, 1.8, C.brass);
      g.set(13, 22, P.waterLight);
      g.set(19, 22, P.waterLight);
    }
    g.outline(P.ink);
    g.set(16, 18 - bur, withAlpha(P.white, 120));
    return g;
  }
  const sink = bur === 0 ? 5 : bur === 3 ? 2 : 0;
  const b = idle === 1 ? 1 : run >= 0 ? (run % 2 ? -1 : 0) : thr === 1 ? 1 : 0;
  const cy = 19 + b + sink;
  g.thick(6, cy + 4, 4, cy + 1, 0.8, C.fur);
  g.ellipse(15, cy + 2, 9, 7, C.fur);
  g.ellipse(21, cy - 2, 6, 5, C.fur);
  g.shade(C.fur, C.furLight, C.furDark, 1);
  g.ellipse(15, cy + 5, 6, 2.5, C.furLight, "clip");
  // a long pointed snout, the pink star nose at its tip
  g.ellipse(26.5, cy, 4, 1.8, C.furLight);
  g.set(29, cy + 1, C.furDark);
  g.disc(30.2, cy - 0.3, 1.5, C.nose);
  g.set(30, cy - 1, P.white);
  for (const [wx, wy] of [
    [27, cy - 2],
    [28, cy + 2],
  ])
    g.set(wx, wy, P.white);
  // miner's goggles: round brass, her myopic eyes behind
  g.disc(20, cy - 4, 2.4, C.brass);
  g.disc(20, cy - 4, 1.5, P.waterLight);
  g.set(20, cy - 4, P.eye);
  g.set(19, cy - 5, P.white);
  g.rect(14, cy - 6, 5, 1, C.brassDark);
  g.disc(24, cy - 4.5, 1.8, C.brass);
  g.set(24, cy - 4.5, P.waterLight);
  // glowing paws
  const paws =
    run >= 0
      ? [
          [10 + run, cy + 8],
          [19 - run, cy + 8],
        ]
      : [
          [10, cy + 8],
          [19, cy + 8],
        ];
  for (const [x, y] of paws) {
    g.ellipse(x, y - sink * 0.5, 2.4, 1.6, P.ember);
    g.set(x - 1, y - sink * 0.5, P.emberLight);
  }
  // big spade-like digging hands under the chin, glowing like coals
  if (thr < 0) {
    const hx = 23 + (run >= 0 ? (run % 2 ? 1 : -1) : 0);
    g.ellipse(hx, cy + 5 - sink * 0.5, 3, 2.2, P.ember);
    for (let n = 0; n < 3; n++) g.set(hx + 1 + n, cy + 7 - sink * 0.5, P.emberLight);
    g.set(hx - 1, cy + 4 - sink * 0.5, P.emberLight);
  }
  if (thr >= 0) {
    // a front paw raised with a clod of hot earth
    const [px, py] = [
      [24, cy + 5],
      [22, cy - 9],
      [29, cy - 4],
    ][thr];
    g.thick(21, cy + 1, px, py, 1.2, C.fur);
    g.ellipse(px, py, 2, 1.5, P.ember);
    if (thr < 2) {
      g.disc(px, py - 2, 2.2, P.mud);
      g.set(px, py - 2, P.ember);
    }
  }
  g.outline(P.ink);
  if (bur === 0 || bur === 3) {
    // dirt flying as she digs in or pops out
    g.ellipse(16, 28, 11, 3, P.mud);
    for (const [x, y] of [
      [4, 22],
      [28, 20],
      [6, 17],
      [27, 25],
    ])
      g.disc(x, y, 1.2, P.mudLight);
  }
  // a soft steam rising from her back
  const s = idle >= 0 ? idle : run >= 0 ? run % 2 : 0;
  g.set(13 + s, cy - 9, withAlpha(P.white, 140));
  g.set(14, cy - 11 - s, withAlpha(P.white, 90));
  g.set(11 - s, cy - 10, withAlpha(P.white, 110));
  return g;
}

// =============================================================================
// Tool icons, 16x16
// =============================================================================

// Lanterne Solaire: a brass lantern holding a little sun
function lanterneIcon() {
  const g = new Img(16, 16);
  g.ring(8, 3, 2, 1, C.brassDark);
  g.rect(5, 4, 6, 1, C.brassDark);
  g.rect(4, 5, 8, 8, C.brass);
  g.rect(5, 6, 6, 6, P.sunLight);
  g.disc(8, 9, 2, P.sun);
  g.set(7, 8, P.white);
  g.rect(4, 13, 8, 1, C.brassDark);
  g.outline(P.ink);
  for (const [x, y] of [
    [1, 9],
    [14, 9],
    [2, 4],
    [13, 4],
  ])
    g.set(x, y, P.sunLight);
  return g;
}

// Souffle-Vent: a gust curling around a leaf
function souffleIcon() {
  const g = new Img(16, 16);
  const wind = hex("#9FF2E4");
  for (let t = 0; t < Math.PI * 1.6; t += 0.1) {
    const r = 5.5 - t * 1.2;
    g.set(8 + Math.cos(t) * r, 7 + Math.sin(t) * r, wind);
  }
  g.thick(1, 11, 9, 11, 0.6, wind);
  g.thick(3, 14, 12, 14, 0.5, P.white);
  g.thick(2, 2, 7, 2, 0.5, P.white);
  g.ellipse(12, 10, 2.5, 1.4, P.leaf);
  g.set(11, 9, P.leafLight);
  g.outline(P.ink);
  return g;
}

export const SHEETS = {
  tiles: {
    "cendres-floor": { img: frames(9, floorTile), frame: [32, 32], normal: "tile" },
    "cendres-rails": { img: frames(3, rail), frame: [32, 32], normal: "tile" },
    "cendres-walls": { img: minesWalls(), frame: [32, 32], normal: "sprite" },
  },
  props: {
    "cendres-props": { img: frames(16, propFrame, 8), frame: [32, 32], normal: "sprite" },
    "cendres-tall": { img: frames(7, tallFrame), frame: [32, 64], normal: "sprite" },
  },
  fx: {
    "cendres-fire": { img: frames(4, firePatch), frame: [24, 24] },
    "cendres-blast": { img: frames(4, blast), frame: [48, 48] },
    "cendres-soot": { img: frames(2, sootCloud), frame: [48, 48] },
    "cendres-ember": { img: frames(2, emberShot), frame: [16, 16] },
    "cendres-hole": { img: hole(), frame: [48, 32] },
    "cendres-clod": { img: frames(2, clod), frame: [16, 16] },
  },
  enemies: {
    golem: { img: frames(9, golem, 5), frame: [40, 40], normal: "sprite" },
    escarbille: { img: frames(6, escarbille), frame: [24, 24], normal: "sprite" },
    wagonnet: { img: frames(10, wagonnet, 5), frame: [48, 48], normal: "sprite" },
    mineur: { img: frames(10, mineur, 5), frame: [64, 64], normal: "sprite" },
  },
  companions: {
    tiede: { img: frames(13, tiede, 7), frame: [32, 32], normal: "sprite" },
  },
  tools: {
    "tool-lanterne": { img: lanterneIcon(), frame: [16, 16] },
    "tool-souffle": { img: souffleIcon(), frame: [16, 16] },
  },
};
