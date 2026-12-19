// Ground tiles (32x32), the Faille Noire walls and the Sanctuaire hedges/cliff,
// in 3/4 view. Caps are autotiled by a 4-bit mask (N=1 E=2 S=4 W=8), faces sit
// below them.

import { Img, P, hex, rng, sheet, withAlpha } from "./core.mjs";

// One bevelled stone slab: lit top/left lip, dark bottom/right lip, worn corners
function slab(g, r, x, y, w, h) {
  const c = r() < 0.5 ? P.stone : P.stoneB;
  g.rect(x, y, w, h, P.stoneSeam);
  g.rect(x + 1, y + 1, w - 1, h - 1, c);
  g.rect(x + 1, y + 1, w - 2, 1, P.stoneLight);
  g.rect(x + 1, y + 1, 1, h - 2, P.stoneLight);
  g.rect(x + 1, y + h - 1, w - 1, 1, P.slabDark);
  g.rect(x + w - 1, y + 1, 1, h - 1, P.slabDark);
  // chipped corners
  if (r() < 0.5) g.set(x + 1, y + 1, P.stoneSeam);
  if (r() < 0.4) g.set(x + w - 1, y + h - 1, P.stoneSeam);
  // grain and worn spots
  for (let i = 0; i < (w * h) / 40; i++) {
    const px = x + 2 + Math.floor(r() * (w - 4));
    const py = y + 2 + Math.floor(r() * (h - 4));
    g.set(px, py, r() < 0.6 ? P.slabDark : P.slabLight);
  }
  if (r() < 0.35) {
    const px = x + 3 + r() * (w - 6);
    const py = y + 3 + r() * (h - 6);
    g.line(px, py, px + 2 + r() * 3, py + 1 + r() * 2, P.slabDark);
  }
}

function floorTile(seed, big = false) {
  const g = new Img(32, 32);
  const r = rng(seed);
  if (big) slab(g, r, 0, 0, 32, 32);
  else
    for (let sy = 0; sy < 2; sy++)
      for (let sx = 0; sx < 2; sx++) slab(g, r, sx * 16, sy * 16, 16, 16);
  return g;
}

export function tile(name) {
  const r = rng(name.length * 977);
  let g;
  switch (name) {
    case "floor":
      return floorTile(3);
    case "floor-b":
      return floorTile(11);
    case "floor-crack":
      g = floorTile(5);
      g.line(4, 6, 12, 14, P.dataDark);
      g.line(12, 14, 11, 22, P.dataDark);
      g.line(12, 14, 22, 17, P.dataDark);
      g.line(22, 17, 28, 26, P.dataDark);
      g.set(12, 14, P.data);
      g.set(22, 17, P.data);
      g.set(8, 10, P.dataLight);
      return g;
    case "floor-tar":
      g = floorTile(9);
      g.ellipse(16, 18, 11, 7, P.tar);
      g.disc(8, 13, 4, P.tar);
      g.disc(25, 22, 3, P.tar);
      g.line(10, 14, 15, 13, P.data);
      g.line(16, 13, 19, 13, P.teal);
      g.line(14, 22, 18, 22, withAlpha(P.primary, 180));
      return g;
    case "vent":
      // recessed gas vent between two slabs: dark slots, a lit steel lip
      g = floorTile(13);
      g.rect(7, 9, 18, 14, P.stoneSeam);
      g.rect(8, 10, 16, 12, P.coal);
      for (let y = 11; y < 22; y += 3) {
        g.rect(9, y, 14, 1, P.steelDark);
        g.rect(9, y + 1, 14, 1, withAlpha(P.gas, 90));
      }
      g.rect(7, 22, 18, 1, P.steel);
      g.rect(24, 9, 1, 14, P.steel);
      g.set(8, 10, P.steelDark);
      return g;
    case "grass":
    case "grass-b":
      g = new Img(32, 32).rect(0, 0, 32, 32, P.grass);
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(r() * 32);
        const y = Math.floor(r() * 31);
        const c = r() < 0.5 ? P.grassLight : P.grassDark;
        g.set(x, y, c);
        g.set(x, y + 1, c === P.grassLight ? P.grass : P.grassDark);
      }
      if (name === "grass-b")
        for (let i = 0; i < 3; i++) g.disc(r() * 32, r() * 32, 3, withAlpha(P.grassLight, 90));
      return g;
    case "grass-flowers":
      g = tile("grass");
      for (let i = 0; i < 5; i++) {
        const x = 4 + Math.floor(r() * 24);
        const y = 4 + Math.floor(r() * 24);
        const petal = [P.primary, P.white, P.sun][i % 3];
        g.set(x - 1, y, petal);
        g.set(x + 1, y, petal);
        g.set(x, y - 1, petal);
        g.set(x, y + 1, petal);
        g.set(x, y, i % 3 === 2 ? P.sunDark : P.sun);
      }
      return g;
    case "floor-c":
      return floorTile(29);
    case "floor-big":
      return floorTile(47, true);
    case "floor-lichen":
      // glowing teal lichen creeping in the seams
      g = floorTile(17);
      for (let i = 0; i < 22; i++) {
        const onSeam = r() < 0.5;
        const x = onSeam ? 15 + Math.floor(r() * 3) : Math.floor(r() * 32);
        const y = onSeam ? Math.floor(r() * 32) : 15 + Math.floor(r() * 3);
        g.set(x, y, r() < 0.3 ? P.lichenLight : P.lichen);
      }
      g.disc(6, 26, 2, P.lichen);
      g.set(6, 25, P.lichenLight);
      return g;
    case "floor-drain":
      g = floorTile(53);
      g.disc(16, 16, 9, P.stoneSeam);
      g.disc(16, 16, 8, P.steelDark);
      g.disc(16, 16, 7, P.coal);
      for (let x = 10; x <= 22; x += 3) g.rect(x, 9, 1, 14, P.steelDark, "clip");
      g.ring(16, 16, 8, 1, P.steel);
      g.set(11, 10, P.steelLight);
      g.set(12, 9, P.steelLight);
      g.rect(14, 19, 4, 2, withAlpha(P.teal, 120), "clip");
      return g;
    default:
      throw new Error(`unknown tile ${name}`);
  }
}

// Frame order of tiles.png: TILE in src/sprites.ts must follow it.
export const TILES = [
  // Faille Noire
  "floor",
  "floor-b",
  "floor-c",
  "floor-big",
  "floor-crack",
  "floor-tar",
  "floor-lichen",
  "vent",
  "floor-drain",
  // Sanctuaire
  "grass",
  "grass-b",
  "grass-flowers",
];

function capStone(g, r, cx, cy, rx, ry) {
  rx += r() * 0.6 - 0.3;
  ry += r() * 0.5 - 0.25;
  g.ellipse(cx, cy + 0.7, rx, ry, P.rimDark);
  g.ellipse(cx, cy, rx - 0.4, ry - 0.7, P.rim);
  g.set(cx - rx + 1.6, cy - ry + 1.4, P.rimLight);
  g.set(cx - rx + 2.6, cy - ry + 1.4, P.rimLight);
  if (r() < 0.3) g.set(cx + rx - 2, cy + 0.5, P.rimDark);
}

// mask bits: N=1 E=2 S=4 W=8, set when that neighbour is wall too (no rim there)
function wallCap(mask) {
  const g = new Img(32, 32);
  const r = rng(mask * 131 + 5);
  g.rect(0, 0, 32, 32, P.capDeep);
  for (let i = 0; i < 18; i++) g.disc(r() * 32, r() * 32, 0.8 + r() * 1.8, P.capMid);
  for (let i = 0; i < 10; i++) g.set(r() * 32, r() * 32, P.rimDark);
  const xs = [4, 12, 20, 28];
  if (!(mask & 1)) for (const x of xs) capStone(g, r, x, 3.5, 4.2, 3.2);
  if (!(mask & 8)) for (const y of xs) capStone(g, r, 3.5, y, 3.2, 4.2);
  if (!(mask & 2)) for (const y of xs) capStone(g, r, 28.5, y, 3.2, 4.2);
  if (!(mask & 4)) for (const x of xs) capStone(g, r, x, 28.5, 4.2, 3.4);
  g.nmode = "tile";
  return g;
}

// Rim stone filling the inner corner where two walls meet (NE, SE, SW, NW)
function capNub(k) {
  const g = new Img(32, 32);
  const [x, y] = [
    [28.5, 3.5],
    [28.5, 28.5],
    [3.5, 28.5],
    [3.5, 3.5],
  ][k];
  capStone(g, rng(k + 3), x, y, 3.6, 3.4);
  return g;
}

export function ammonite(g, cx, cy, R) {
  const shell = hex("#C9C2E8");
  const groove = hex("#5E5888");
  g.disc(cx, cy, R + 1, P.ink);
  g.disc(cx, cy, R, P.lilac);
  g.disc(cx - 0.7, cy - 0.7, R - 1.5, shell);
  // coiled spiral, two turns, with ribs between the whorls
  for (let t = 0; t < Math.PI * 4; t += 0.08) {
    const rr = R * (1 - t / (Math.PI * 4.6));
    g.set(cx + Math.cos(t) * rr * 0.9, cy + Math.sin(t) * rr * 0.9, groove);
  }
  for (let a = 0; a < Math.PI * 2; a += 0.9) {
    g.line(
      cx + Math.cos(a) * R * 0.6,
      cy + Math.sin(a) * R * 0.6,
      cx + Math.cos(a) * R,
      cy + Math.sin(a) * R,
      groove,
    );
  }
  g.disc(cx, cy, 1, groove);
  g.set(cx - R * 0.5, cy - R * 0.6, P.white);
}

// level 0: upper half of a 2-tile face, 1: lower half; single: a 1-tile face
function wallFaceTile({ level = 0, single = false, seed, deco = null }) {
  const g = new Img(32, 32);
  const r = rng(seed);
  g.rect(0, 0, 32, 32, P.stoneSeam);
  for (let row = 0; row < 4; row++) {
    const ox = (row + level) % 2 ? 8 : 0;
    for (let x = -16; x < 32; x += 16) {
      const roll = r();
      const c = roll < 0.4 ? P.brick : roll < 0.8 ? P.brickB : P.brickDark;
      const bx = x + ox + 1;
      const by = row * 8 + 1;
      g.rect(bx, by, 15, 7, c);
      g.rect(bx, by, 15, 1, P.brickLight);
      g.rect(bx, by + 6, 15, 1, P.brickDark);
      g.rect(bx + 14, by, 1, 7, P.brickDark);
      if (r() < 0.35)
        g.set(bx + 1 + Math.floor(r() * 12), by + 2 + Math.floor(r() * 3), P.stoneSeam);
      if (r() < 0.2) g.rect(bx + Math.floor(r() * 10), by, 3, 1, P.stoneSeam);
    }
  }
  if (deco === "crack") {
    g.line(5, 2, 12, 11, P.ink);
    g.line(12, 11, 10, 20, P.ink);
    g.line(12, 11, 21, 15, P.ink);
    g.line(21, 15, 26, 27, P.ink);
    g.line(6, 3, 12, 12, P.dataDark);
    g.line(21, 16, 25, 26, P.dataDark);
    for (const [x, y] of [
      [12, 11],
      [21, 15],
      [9, 7],
      [24, 22],
    ])
      g.set(x, y, P.dataLight);
  } else if (deco === "fossil") {
    ammonite(g, 16, 15, 6);
  } else if (deco === "tar") {
    const x = 6 + Math.floor(r() * 18);
    g.rect(x, 0, 3, 32, P.tar);
    g.rect(x - 1, 10, 5, 4, P.tar);
    g.rect(x, 0, 1, 32, P.tarLight);
    g.ellipse(x + 1, 30, 3, 2, P.tar);
    g.set(x + 1, 12, P.teal);
    g.set(x + 1, 24, P.primary);
  }
  // Vertical falloff: the top of the wall catches light, the base sinks into shadow
  for (let y = 0; y < 32; y++) {
    const t = single ? y / 32 : (level * 32 + y) / 64;
    g.mul(0, y, 32, 1, 1.15 - t * 0.5);
  }
  if (level === 0 || single) {
    // shadow under the cap overhang
    g.rect(0, 0, 32, 2, withAlpha(P.ink, 210));
    g.rect(0, 2, 32, 1, withAlpha(P.ink, 100));
  }
  if (level === 1 || single) {
    // dark plinth with tar seeping out of the mortar
    g.rect(0, 27, 32, 5, P.tarDark);
    g.rect(0, 27, 32, 1, P.brickDark);
    for (let i = 0; i < 3; i++) {
      const x = 2 + Math.floor(r() * 28);
      const len = 3 + Math.floor(r() * 6);
      g.rect(x, 27 - len, 1, len, P.tar);
      g.set(x, 27 - len, P.tarLight);
    }
    g.set(4 + Math.floor(r() * 24), 29, P.teal);
  }
  g.nmode = "face";
  return g;
}

const FACE_VARIANTS = [null, null, null, "crack", "fossil", "tar"];

export function wallsSheet() {
  const frames = [];
  for (let m = 0; m < 16; m++) frames.push(wallCap(m));
  for (let k = 0; k < 4; k++) frames.push(capNub(k));
  FACE_VARIANTS.forEach((deco, i) => frames.push(wallFaceTile({ level: 0, seed: 70 + i, deco })));
  FACE_VARIANTS.forEach((deco, i) => frames.push(wallFaceTile({ level: 1, seed: 90 + i, deco })));
  [null, null, "crack", "fossil"].forEach((deco, i) =>
    frames.push(wallFaceTile({ single: true, seed: 110 + i, deco })),
  );
  return sheet(frames, 8);
}

function leafClump(g, r, x, y, rr) {
  g.disc(x, y + 0.8, rr, P.leafDeep);
  g.disc(x, y, rr - 0.3, P.leafDark);
  g.disc(x - rr * 0.3, y - rr * 0.3, rr * 0.55, P.leaf);
  g.set(x - rr * 0.45, y - rr * 0.55, P.leafLight);
  if (r() < 0.2) g.set(x + 1, y, r() < 0.5 ? P.primary : P.white);
}

// Hedge top, autotiled like the Faille Noire caps (N=1 E=2 S=4 W=8)
function hedgeCap(mask) {
  const g = new Img(32, 32);
  const r = rng(mask * 71 + 13);
  g.rect(0, 0, 32, 32, P.leafDeep);
  for (let i = 0; i < 26; i++) leafClump(g, r, r() * 34 - 1, r() * 34 - 1, 3 + r() * 2.5);
  // open sides get a bumpy rounded edge, lit on top
  const bump = (t) => 2 + Math.round(Math.sin(t * 0.8 + mask) * 1.2 + 1);
  for (let t = 0; t < 32; t++) {
    const b = bump(t);
    for (let k = 0; k < b; k++) {
      if (!(mask & 1)) g.clear(t, k);
      if (!(mask & 4)) g.clear(t, 31 - k);
      if (!(mask & 8)) g.clear(k, t);
      if (!(mask & 2)) g.clear(31 - k, t);
    }
    if (!(mask & 1)) g.set(t, b, P.leafLight);
    if (!(mask & 4)) g.set(t, 31 - b, P.leafDeep);
  }
  return g;
}

function hedgeNub(k) {
  const g = new Img(32, 32);
  const [x, y] = [
    [29, 3],
    [29, 29],
    [3, 29],
    [3, 3],
  ][k];
  leafClump(g, rng(k + 41), x, y, 3.5);
  return g;
}

// Earth and rock cliff under the terrace, grass fringe hanging from the lip
function cliffFace(seed, roots = false) {
  const g = new Img(32, 32);
  const r = rng(seed);
  g.rect(0, 0, 32, 32, P.earth);
  for (let row = 0; row < 4; row++) {
    for (let x = -8; x < 32;) {
      const w = 6 + Math.floor(r() * 9);
      const y = 5 + row * 7 + Math.floor(r() * 2);
      const c = r() < 0.5 ? P.rock : P.rockDark;
      g.ellipse(x + w / 2, y, w / 2, 3, c);
      g.rect(x + 2, y - 3, w - 4, 1, P.rockLight, "clip");
      x += w + 1 + Math.floor(r() * 3);
    }
  }
  if (roots) {
    for (let i = 0; i < 3; i++) {
      let x = 4 + r() * 24;
      for (let y = 4; y < 22 + r() * 6; y++) {
        x += r() < 0.3 ? (r() < 0.5 ? -1 : 1) : 0;
        g.set(x, y, P.woodDark);
      }
    }
    g.set(9, 16, P.primary);
    g.set(23, 12, P.sun);
  }
  for (let y = 0; y < 32; y++) g.mul(0, y, 32, 1, 1.12 - (y / 32) * 0.45);
  // grass fringe from the terrace above
  for (let x = 0; x < 32; x++) {
    const h = 3 + Math.floor(Math.sin(x * 0.9 + seed) * 1.5 + r() * 2.5);
    g.rect(x, 0, 1, h, x % 3 ? P.grassDark : P.grass);
    g.set(x, h, P.leafDeep);
  }
  g.rect(0, 0, 32, 1, P.grassLight);
  // damp shadowed foot
  g.rect(0, 29, 32, 3, withAlpha(P.ink, 120));
  g.nmode = "face";
  return g;
}

// Waterfall pouring down the cliff, 3 frames
function waterfall(k) {
  const g = new Img(32, 32);
  g.rect(4, 0, 24, 32, P.water);
  for (let i = 0; i < 7; i++) {
    const x = 6 + i * 3.2;
    for (let y = 0; y < 32; y++) {
      if ((y + k * 4 + i * 5) % 12 < 4) g.set(x, y, P.waterLight);
    }
  }
  g.rect(4, 0, 1, 32, P.waterDark);
  g.rect(27, 0, 1, 32, P.waterDark);
  g.rect(6, 0, 20, 2, P.white);
  for (let i = 0; i < 9; i++) g.disc(5 + i * 2.8, 30 - ((i + k) % 2), 2, P.white);
  return g;
}

export function villageWallsSheet() {
  const frames = [];
  for (let m = 0; m < 16; m++) frames.push(hedgeCap(m));
  for (let k = 0; k < 4; k++) frames.push(hedgeNub(k));
  frames.push(cliffFace(201), cliffFace(203), cliffFace(207), cliffFace(211, true));
  for (let k = 0; k < 3; k++) frames.push(waterfall(k));
  return sheet(frames, 8);
}

// Root gates: Mère Nature closing a door while its room's fight lasts. One 32x64
// frame per door cell, feet on the cell's bottom edge. Each axis grows over 4
// frames (DOOR in src/sprites.ts): `h` rises from the floor across a doorway in a
// north or south wall, `v` braids along a doorway in an east or west wall. The
// pattern repeats every 32 px along the doorway, so neighbouring cells join up.
const GATE = {
  /** Height of the `h` hedge per stage, in px above the cell's bottom. */
  rise: [14, 26, 38, 46],
  /** Root radius per stage. */
  girth: [1, 1.5, 2, 2.5],
};

function doorFrame(axis, k) {
  // drawn three periods long, then cropped to the middle one, so the shading
  // and outline don't leave a seam where two cells meet
  const H = axis === "h";
  const g = new Img(H ? 96 : 32, H ? 64 : 160);
  const rad = GATE.girth[k];
  const tau = Math.PI * 2;
  if (H) {
    const top = 64 - GATE.rise[k];
    for (let p = 0; p < 3; p++) {
      const ox = p * 32;
      // upright roots, swaying, their tips curled
      for (const [x0, ph] of [
        [5, 0.4],
        [16, 2.1],
        [27, 4.2],
      ])
        for (let y = 63; y > top + 2; y--) {
          const x = ox + x0 + Math.sin(y * 0.22 + ph) * 2.2;
          g.disc(x, y, rad, P.wood);
        }
      // two braids across the doorway, periodic along it
      const band = (y0, amp, ph, from) => {
        if (k < from) return;
        for (let x = 0; x < 32; x += 0.5) {
          const y = y0 + Math.sin((x / 32) * tau + ph) * amp;
          if (y > top) g.disc(ox + x, y, rad * 0.9, P.woodDark);
        }
      };
      band(56, 4, 0, 1);
      band(56, 4, Math.PI, 1);
      band(40, 3, 0.8, 2);
      band(40, 3, 0.8 + Math.PI, 2);
    }
    g.shade(P.wood, P.woodLight, P.woodDark, 1);
    // leaves on the tips and along the braids
    for (let p = 0; p < 3; p++)
      for (let i = 0; i < 4 + k * 3; i++) {
        const x = p * 32 + ((i * 11 + 3) % 32);
        const y = top + 3 + ((i * 7) % Math.max(4, 60 - top));
        leaf(g, x, y, i % 2 ? 1 : -1, k);
      }
  } else {
    for (let p = 0; p < 5; p++) {
      const oy = p * 32;
      // two (then three) roots braided along the doorway
      const roots = k < 2 ? [0, Math.PI] : [0, (tau * 1) / 3, (tau * 2) / 3];
      roots.forEach((ph, i) => {
        for (let y = 0; y < 32; y += 0.5) {
          const x = 16 + Math.sin((y / 32) * tau + ph) * (2 + k * 1.2);
          g.disc(x, oy + y, rad + (i === 0 ? 0.5 : 0), i === 0 ? P.wood : P.woodDark);
        }
      });
      for (let i = 0; i < 2 + k * 2; i++) {
        const y = oy + ((i * 9 + 4) % 32);
        leaf(g, 16 + (i % 2 ? 4 + k : -4 - k), y, i % 2 ? 1 : -1, k);
      }
    }
    g.shade(P.wood, P.woodLight, P.woodDark, 1);
  }
  // fully grown: buds of the Sève, so the gate reads as alive
  if (k === 3)
    for (let p = 0; p < (H ? 3 : 5); p++)
      for (let i = 0; i < 3; i++) {
        const x = H ? p * 32 + 6 + i * 10 : 12 + (i % 2) * 8;
        const y = H ? 64 - GATE.rise[3] + 4 + (i % 2) * 10 : p * 32 + 4 + i * 11;
        g.disc(x, y, 1.5, i === 1 ? P.sun : P.primary);
        g.set(x, y, P.white);
      }
  g.outline(P.ink);
  const out = new Img(32, 64);
  out.blit(g, H ? -32 : 0, H ? 0 : -64);
  return out;
}

// A two-tone leaf, pointing left (-1) or right (1); bigger as the gate grows
function leaf(g, x, y, dir, k) {
  const s = 1 + k * 0.4;
  g.ellipse(x + dir * s, y, 1.6 * s, 1 * s, P.leaf);
  g.set(x + dir * s * 1.5, y - 1, P.leafLight);
  g.set(x, y + 1, P.leafDark);
}

export function doorsSheet() {
  return sheet(
    ["h", "v"].flatMap((axis) => [0, 1, 2, 3].map((k) => doorFrame(axis, k))),
    4,
  );
}
