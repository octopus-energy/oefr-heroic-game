// Plaines Brumeuses (Gaz): the arena, its trap, the Gaz family's monsters and
// bosses, Méthis, le Chat Biométhane, and the arms unlocked here (Clé des Fées,
// Bouclier-Feuille).
//
// Exports SHEETS: type folder -> sheet key -> { img, frame, normal? }, merged
// into the generator's table. Keys must be unique across all territories:
// prefix arena-specific sheets with the territory id.
//
// Frame orders are mirrored by typed constants in src/faille/arenas/brumes.ts,
// src/faille/enemies/gaz.ts, the companion and the tools: keep them in step.

import { Img, P, hex, rng, sheet, withAlpha } from "./core.mjs";

// The plains' own colours: wilted grass, dry earth, sickly gas, mist, Méthis
const C = {
  grass: hex("#8C9A4C"),
  grassLight: hex("#B0BA66"),
  grassDark: hex("#68763A"),
  grassDeep: hex("#48552C"),
  straw: hex("#C9B66C"),
  strawLight: hex("#E6D690"),
  strawDark: hex("#9A8746"),
  earth: hex("#7C6A4A"),
  earthLight: hex("#9E8B63"),
  earthDark: hex("#5A4B33"),
  earthDeep: hex("#3B3024"),
  concrete: hex("#8E8A78"),
  concreteLight: hex("#B2AE98"),
  concreteDark: hex("#64614F"),
  toxic: hex("#C8E05A"),
  toxicGlow: hex("#EEFFA0"),
  stain: hex("#A8A040"),
  mist: hex("#93A69C"),
  mistLight: hex("#C3D2C6"),
  mistDark: hex("#66796F"),
  mistDeep: hex("#46564F"),
  cat: hex("#8FDB7A"),
  catLight: hex("#C6F5A4"),
  catDark: hex("#5EA95A"),
  belly: hex("#E4F8C8"),
  bubble: hex("#8FD0FF"),
  bubbleLight: hex("#E0F6FF"),
  brass: hex("#C89A3C"),
  brassLight: hex("#F0CA6A"),
  brassDark: hex("#8A6424"),
  gasInk: hex("#2B3A12"),
  wilt: hex("#8A6A3A"),
  wiltDark: hex("#5E4426"),
  blush: hex("#FF8FA8"),
};

const range = (n) => [...Array(n).keys()];

// -----------------------------------------------------------------------------
// Floor (32x32 tiles): wilted grass, dry earth, cracks and gas vents
// -----------------------------------------------------------------------------

function speckle(g, r, n, colors) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * 32);
    const y = Math.floor(r() * 32);
    g.set(x, y, colors[Math.floor(r() * colors.length)]);
  }
}

// little "v" grass tufts, lit tip
function tufts(g, r, n, dark, light) {
  for (let i = 0; i < n; i++) {
    const x = 1 + Math.floor(r() * 30);
    const y = 2 + Math.floor(r() * 29);
    g.set(x, y, dark);
    g.set(x - 1, y - 1, dark);
    g.set(x + 1, y - 1, light);
    if (r() < 0.5) g.set(x, y - 2, light);
  }
}

function grassTile(seed, dry = 0) {
  const g = new Img(32, 32).rect(0, 0, 32, 32, C.grass);
  const r = rng(seed);
  // soft yellowed patches where the gas lay longest
  for (let i = 0; i < 2 + dry * 3; i++)
    g.ellipse(r() * 32, r() * 32, 3 + r() * 5, 2 + r() * 3, withAlpha(C.straw, 70 + dry * 40));
  speckle(g, r, 40, [C.grassDark, C.grassLight, C.grassDeep, C.strawDark]);
  tufts(g, r, 7 + dry * 2, C.grassDark, dry ? C.straw : C.grassLight);
  return g;
}

function crack(g, r, x, y, len, c, lip) {
  let a = r() * Math.PI * 2;
  for (let k = 0; k < len; k++) {
    a += (r() - 0.5) * 0.9;
    const nx = x + Math.cos(a) * 2;
    const ny = y + Math.sin(a) * 2;
    g.line(x, y, nx, ny, c);
    g.set(nx, ny + 1, lip);
    if (r() < 0.18) crack(g, r, nx, ny, Math.floor(len / 3), c, lip);
    x = nx;
    y = ny;
  }
}

function earthTile(seed, cracks = 0) {
  const g = new Img(32, 32).rect(0, 0, 32, 32, C.earth);
  const r = rng(seed);
  speckle(g, r, 50, [C.earthDark, C.earthLight, C.earthDeep]);
  for (let i = 0; i < 4; i++) {
    const x = r() * 30 + 1;
    const y = r() * 30 + 1;
    g.ellipse(x, y, 1.4, 1, C.earthLight);
    g.set(x, y + 1, C.earthDeep);
  }
  for (let i = 0; i < cracks; i++)
    crack(g, r, 4 + r() * 24, 4 + r() * 24, 7, C.earthDeep, C.earthLight);
  // grass creeping in from the edges, so the patches blend into the field
  for (let i = 0; i < 40; i++) {
    const e = Math.floor(r() * 4);
    const t = Math.floor(r() * 32);
    const d = Math.floor(r() * r() * 7);
    const [x, y] = [
      [t, d],
      [31 - d, t],
      [t, 31 - d],
      [d, t],
    ][e];
    g.set(x, y, r() < 0.5 ? C.grass : C.grassDark);
  }
  tufts(g, r, 3, C.grassDark, C.grass);
  return g;
}

function floorTile(name) {
  let g;
  let r;
  switch (name) {
    case "grass":
      return grassTile(3);
    case "grass-b":
      return grassTile(17, 1);
    case "grass-c":
      return grassTile(29, 2);
    case "earth":
      return earthTile(41);
    case "cracked":
      return earthTile(53, 3);
    case "vent":
      // a fissure in the dry earth breathing gas: dark mouth, glowing rim, stained ground
      g = earthTile(61, 2);
      g.ellipse(16, 17, 11, 6, withAlpha(C.stain, 150));
      g.ellipse(16, 17, 7, 3.6, C.earthDeep);
      g.ellipse(16, 17.5, 5.5, 2.4, hex("#1E2A10"));
      g.line(11, 15, 20, 14, C.earthLight);
      for (const [x, y] of [
        [10, 17],
        [22, 18],
        [14, 19],
        [19, 19],
      ])
        g.set(x, y, C.toxic);
      g.set(16, 18, C.toxicGlow);
      return g;
    case "stain":
      // dead patch: the grass burnt yellow by a gas leak
      g = grassTile(71);
      r = rng(73);
      g.ellipse(16, 16, 12, 9, withAlpha(C.stain, 170));
      g.ellipse(15, 15, 8, 6, withAlpha(C.strawLight, 120));
      speckle(g, r, 14, [C.strawDark, C.wilt]);
      tufts(g, r, 4, C.wilt, C.straw);
      return g;
    case "slab":
      // the stadium's old concrete walkway, cracked, weeds in the seams
      g = new Img(32, 32).rect(0, 0, 32, 32, C.concreteDark);
      r = rng(83);
      for (const [x, y] of [
        [0, 0],
        [16, 0],
        [0, 16],
        [16, 16],
      ]) {
        g.rect(x + 1, y + 1, 15, 15, C.concrete);
        g.rect(x + 1, y + 1, 14, 1, C.concreteLight);
        g.rect(x + 15, y + 1, 1, 15, C.concreteDark);
      }
      speckle(g, r, 30, [C.concreteDark, C.concreteLight]);
      crack(g, r, 6, 20, 6, C.concreteDark, C.concreteLight);
      for (let i = 0; i < 6; i++)
        g.set(15 + Math.floor(r() * 2), Math.floor(r() * 32), C.grassDark);
      for (let i = 0; i < 6; i++) g.set(Math.floor(r() * 32), 15 + Math.floor(r() * 2), C.grass);
      return g;
    default:
      throw new Error(`unknown brumes tile ${name}`);
  }
}

// Frame order of brumes-floor.png: FLOOR in src/faille/arenas/brumes.ts follows it.
const FLOOR_TILES = ["grass", "grass-b", "grass-c", "earth", "cracked", "vent", "stain", "slab"];

// -----------------------------------------------------------------------------
// Walls: dry grass embankments over earth cliffs, laid out like `walls` (WALL)
// -----------------------------------------------------------------------------

function grassClump(g, r, x, y, rr) {
  g.disc(x, y + 0.8, rr, C.grassDeep);
  g.disc(x, y, rr - 0.3, C.grassDark);
  g.disc(x - rr * 0.3, y - rr * 0.35, rr * 0.55, C.grass);
  g.set(x - rr * 0.45, y - rr * 0.55, C.grassLight);
  if (r() < 0.25) g.set(x + 1, y - 1, C.straw);
}

// mask bits: N=1 E=2 S=4 W=8, set when that neighbour is wall too
function embankCap(mask) {
  const g = new Img(32, 32);
  const r = rng(mask * 53 + 7);
  g.rect(0, 0, 32, 32, C.grassDeep);
  for (let i = 0; i < 22; i++) grassClump(g, r, r() * 34 - 1, r() * 34 - 1, 3 + r() * 2.5);
  for (let i = 0; i < 6; i++) {
    const x = r() * 30 + 1;
    const y = r() * 30 + 1;
    g.line(x, y, x + 1, y - 3, C.strawDark);
    g.set(x + 1, y - 3, C.strawLight);
  }
  const bump = (t) => 2 + Math.round(Math.sin(t * 0.7 + mask) * 1.2 + 1);
  for (let t = 0; t < 32; t++) {
    const b = bump(t);
    for (let k = 0; k < b; k++) {
      if (!(mask & 1)) g.clear(t, k);
      if (!(mask & 4)) g.clear(t, 31 - k);
      if (!(mask & 8)) g.clear(k, t);
      if (!(mask & 2)) g.clear(31 - k, t);
    }
    if (!(mask & 1)) g.set(t, b, C.grassLight);
    if (!(mask & 4)) g.set(t, 31 - b, C.grassDeep);
  }
  g.nmode = "tile";
  return g;
}

function embankNub(k) {
  const g = new Img(32, 32);
  const [x, y] = [
    [29, 3],
    [29, 29],
    [3, 29],
    [3, 3],
  ][k];
  grassClump(g, rng(k + 91), x, y, 3.5);
  return g;
}

// Earth cliff in strata. level 0: upper half (grass fringe), 1: lower half (damp foot).
// deco: "gas" crack leaking gas, "roots" with an old bone, "pipe" a rusty pipe mouth
function cliffFace({ level = 0, single = false, seed, deco = null }) {
  const g = new Img(32, 32);
  const r = rng(seed);
  g.rect(0, 0, 32, 32, C.earth);
  // strata bands, offset so the two halves line up
  for (let y = 0; y < 32; y++) {
    const band = Math.floor((y + level * 32) / 6) % 3;
    if (band === 1) g.rect(0, y, 32, 1, C.earthDark);
    else if (band === 2 && y % 6 === 0) g.rect(0, y, 32, 1, C.earthLight);
  }
  for (let i = 0; i < 6; i++) {
    const x = r() * 30 + 1;
    const y = r() * 26 + 3;
    const w = 2 + r() * 3;
    g.ellipse(x, y, w, 2, r() < 0.5 ? P.rock : P.rockDark);
    g.rect(x - w + 1, y - 2, w, 1, P.rockLight, "clip");
  }
  speckle(g, r, 30, [C.earthDeep, C.earthLight]);
  if (deco === "gas") {
    g.line(9, 2, 14, 12, C.earthDeep);
    g.line(14, 12, 12, 22, C.earthDeep);
    g.line(14, 12, 22, 17, C.earthDeep);
    g.line(22, 17, 25, 28, C.earthDeep);
    for (const [x, y] of [
      [14, 12],
      [22, 17],
      [12, 21],
      [24, 25],
    ])
      g.set(x, y, C.toxic);
    g.ellipse(18, 30, 7, 2, withAlpha(C.stain, 160));
  } else if (deco === "roots") {
    for (let i = 0; i < 3; i++) {
      let x = 5 + r() * 22;
      for (let y = 0; y < 18 + r() * 10; y++) {
        x += r() < 0.3 ? (r() < 0.5 ? -1 : 1) : 0;
        g.set(x, y, C.wiltDark);
      }
    }
    // an old bone sticking out of the earth
    g.thick(10, 18, 20, 16, 1, P.plaster);
    g.disc(10, 18, 1.8, P.plaster);
    g.disc(20, 16, 1.8, P.plaster);
    g.line(11, 19, 19, 17, P.plasterDark);
  } else if (deco === "pipe") {
    g.disc(16, 16, 7, P.rustDark);
    g.disc(16, 16, 6, P.rust);
    g.disc(16, 16, 4, P.coal);
    g.ring(16, 16, 6, 1, P.rustLight);
    g.set(13, 12, P.steelLight);
    g.rect(15, 21, 2, 11, withAlpha(C.toxic, 150));
    g.set(16, 22, C.toxicGlow);
  }
  for (let y = 0; y < 32; y++) {
    const t = single ? y / 32 : (level * 32 + y) / 64;
    g.mul(0, y, 32, 1, 1.12 - t * 0.45);
  }
  if (level === 0 || single) {
    // grass fringe hanging from the embankment lip
    for (let x = 0; x < 32; x++) {
      const h = 2 + Math.floor(Math.sin(x * 0.8 + seed) * 1.5 + r() * 2.5);
      g.rect(x, 0, 1, h, x % 3 ? C.grassDark : C.straw);
      g.set(x, h, C.grassDeep);
    }
    g.rect(0, 0, 32, 1, C.grassLight);
  }
  if (level === 1 || single) {
    g.rect(0, 29, 32, 3, withAlpha(P.ink, 110));
    for (let i = 0; i < 4; i++) g.set(2 + r() * 28, 28, C.grassDark);
  }
  g.nmode = "face";
  return g;
}

const FACE_VARIANTS = [null, null, null, "gas", "roots", "pipe"];

function wallSheet() {
  const frames = [];
  for (let m = 0; m < 16; m++) frames.push(embankCap(m));
  for (let k = 0; k < 4; k++) frames.push(embankNub(k));
  FACE_VARIANTS.forEach((deco, i) => frames.push(cliffFace({ level: 0, seed: 120 + i, deco })));
  FACE_VARIANTS.forEach((deco, i) => frames.push(cliffFace({ level: 1, seed: 140 + i, deco })));
  [null, null, "gas", "roots"].forEach((deco, i) =>
    frames.push(cliffFace({ single: true, seed: 160 + i, deco })),
  );
  return sheet(frames, 8);
}

// -----------------------------------------------------------------------------
// Props (32x48, feet at y 42): fences, valves, hay, the old stadium
// -----------------------------------------------------------------------------

function post(g, x, top, lean = 0) {
  g.thick(x, 42, x + lean, top, 1.2, P.woodDark);
  g.line(x - 1, 42, x - 1 + lean, top, P.wood);
  g.set(x + lean, top, P.woodLight);
}

function prop(i) {
  const g = new Img(32, 48);
  const r = rng(i * 37 + 3);
  switch (i) {
    case 0: // fence: two posts and two rails
      post(g, 5, 26);
      post(g, 26, 25);
      g.thick(4, 30, 28, 29, 0.9, P.wood);
      g.thick(4, 37, 28, 36, 0.9, P.wood);
      g.line(5, 29, 27, 28, P.woodLight);
      g.line(5, 36, 27, 35, P.woodLight);
      break;
    case 1: // broken fence: a leaning post, a snapped rail on the ground
      post(g, 7, 27, 3);
      g.thick(7, 31, 20, 34, 0.9, P.wood);
      g.line(7, 30, 20, 33, P.woodLight);
      g.thick(14, 41, 28, 40, 0.9, P.woodDark);
      g.line(14, 40, 28, 39, P.wood);
      break;
    case 2: // leaking valve on a pipe stub, red wheel
      g.rect(13, 24, 6, 18, P.steel);
      g.shade(P.steel, P.steelLight, P.steelDark, 1);
      g.rect(11, 38, 10, 4, P.steelDark);
      g.rect(11, 24, 10, 2, P.steelDark);
      g.ring(16, 20, 5.5, 1.5, P.error);
      g.line(11, 20, 21, 20, P.error);
      g.line(16, 15, 16, 25, P.error);
      g.disc(16, 20, 1.3, P.steelLight);
      g.set(13, 16, C.blush);
      g.rect(18, 31, 1, 4, P.rust);
      g.ellipse(22, 41, 5, 1.6, withAlpha(C.stain, 200));
      break;
    case 3: // round hay bale, wilted
      g.ellipse(16, 34, 12, 9, C.straw);
      g.shade(C.straw, C.strawLight, C.strawDark, 2);
      g.ellipse(9, 34, 4, 7, C.strawDark);
      g.ring(9, 34, 3, 1, C.straw);
      for (let k = 0; k < 7; k++) {
        const x = 12 + r() * 14;
        const y = 27 + r() * 12;
        g.line(x, y, x + 3, y + 1, C.strawDark);
      }
      g.rect(18, 25, 1, 18, P.woodDark);
      break;
    case 4: // dead bush: dry twigs, a few yellow leaves
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k / 6 - 0.5) * 2.2;
        const len = 9 + r() * 7;
        g.thick(16, 41, 16 + Math.cos(a) * len, 41 + Math.sin(a) * len, 0.6, C.wiltDark);
        g.set(16 + Math.cos(a) * len, 41 + Math.sin(a) * len, C.straw);
      }
      for (let k = 0; k < 6; k++) g.disc(8 + r() * 16, 26 + r() * 12, 1.2, C.strawDark);
      break;
    case 5: // rock with a gas stain
      g.ellipse(16, 36, 11, 7, P.rock);
      g.ellipse(13, 32, 7, 5, P.rock);
      g.shade(P.rock, P.rockLight, P.rockDark, 2);
      g.line(14, 30, 18, 35, P.rockDark);
      g.ellipse(20, 38, 4, 2, withAlpha(C.stain, 170), "clip");
      g.set(10, 29, hex("#D8CBB4"));
      break;
    case 6: {
      // scarecrow in a gas mask, arms out, straw poking out
      const coat = hex("#6B5A8E");
      g.rect(15, 16, 2, 27, P.woodDark);
      g.rect(5, 22, 22, 2, P.woodDark);
      g.rect(9, 21, 14, 12, coat);
      g.shade(coat, hex("#8F7CB3"), hex("#4A3D66"), 1);
      g.rect(14, 24, 4, 3, P.rust);
      g.disc(16, 15, 5, C.strawLight);
      g.ellipse(16, 17, 4, 3, P.steelDark);
      g.disc(14, 15, 1.4, C.toxic);
      g.disc(18, 15, 1.4, C.toxic);
      g.disc(16, 19.5, 1.6, P.steel);
      g.rect(9, 9, 14, 2, C.wilt);
      g.rect(11, 6, 10, 4, C.wilt);
      for (const [x, y] of [
        [5, 24],
        [27, 24],
        [10, 33],
        [21, 33],
      ]) {
        g.set(x, y, C.straw);
        g.set(x + (x < 16 ? -1 : 1), y + 1, C.strawLight);
      }
      break;
    }
    case 7: // stadium sign: a ball emblem, peeling paint
      post(g, 8, 24);
      post(g, 24, 24);
      g.rect(3, 14, 26, 14, P.water);
      g.rect(3, 14, 26, 1, P.waterLight);
      g.rect(3, 27, 26, 1, P.waterDark);
      g.disc(10, 21, 4, P.white);
      g.disc(10, 21, 1.5, P.ink);
      g.set(8, 19, P.ink);
      g.set(12, 23, P.ink);
      for (let x = 16; x < 27; x += 2) g.rect(x, 18, 1, 2, P.white);
      for (let x = 16; x < 25; x += 3) g.rect(x, 23, 2, 1, P.white);
      g.ellipse(24, 26, 4, 2, withAlpha(C.stain, 220), "clip");
      g.rect(20, 14, 3, 4, C.earthDark, "clip");
      break;
    case 8: // gas cylinder, dented, hazard band
      g.rect(10, 20, 12, 22, C.toxic);
      g.ellipse(16, 20, 6, 3, C.toxic);
      g.shade(C.toxic, C.toxicGlow, C.stain, 2);
      g.rect(10, 28, 12, 3, P.ink);
      for (let x = 10; x < 22; x += 3) g.rect(x, 28, 2, 3, P.sun);
      g.rect(14, 14, 4, 4, P.steel);
      g.rect(13, 13, 6, 1, P.steelDark);
      g.set(12, 35, C.stain);
      g.set(19, 24, C.toxicGlow);
      break;
    case 9: // a row of broken stadium seats
      for (const x of [4, 13, 22]) {
        g.rect(x, 30, 7, 6, P.error);
        if (x !== 22) g.rect(x, 24, 7, 6, P.error);
        g.rect(x + 3, 36, 1, 6, P.steelDark);
      }
      g.shade(P.error, C.blush, hex("#B02848"), 1);
      g.rect(2, 41, 28, 1, P.steelDark);
      g.rect(13, 24, 3, 3, C.earthDark, "clip");
      break;
  }
  g.outline(P.ink);
  return g;
}

// Pipeline section lying across the field, 32x32: straight, flange, valve, burst end
function pipe(i) {
  const g = new Img(32, 32);
  // concrete saddle supports
  for (const x of [6, 25]) {
    g.rect(x - 3, 21, 6, 6, C.concrete);
    g.rect(x - 3, 21, 6, 1, C.concreteLight);
  }
  const end = i === 3 ? 20 : 32;
  g.rect(0, 12, end, 10, P.steel);
  g.rect(0, 12, end, 2, P.steelLight);
  g.rect(0, 20, end, 2, P.steelDark);
  if (i === 0) {
    g.rect(10, 12, 2, 10, P.rust);
    g.set(20, 15, P.rustLight);
  } else if (i === 1) {
    g.rect(14, 10, 4, 14, P.steelDark);
    g.rect(14, 10, 1, 14, P.steelLight);
  } else if (i === 2) {
    g.rect(14, 7, 4, 6, P.steelDark);
    g.ring(16, 5, 4.5, 1.2, P.error);
    g.line(12, 5, 20, 5, P.error);
    g.set(16, 5, P.steelLight);
  } else {
    // torn open, jagged lip, gas escaping
    g.rect(17, 12, 3, 10, P.coal);
    for (const y of [12, 15, 19]) g.set(20, y, P.steel);
    g.disc(25, 15, 2.5, withAlpha(C.toxic, 160));
    g.disc(28, 12, 2, withAlpha(C.toxic, 110));
  }
  g.outline(P.ink);
  return g;
}

// Ruined stadium floodlight, 32x96; frame 1 flickers down
function pylon(k) {
  const g = new Img(32, 96);
  g.line(12, 94, 15, 22, P.steelDark);
  g.line(20, 94, 17, 22, P.steelDark);
  for (let y = 26; y < 90; y += 8) {
    const t = (y - 22) / 72;
    g.line(15 - 3 * t, y, 17 + 3 * t, y + 8, P.steel);
    g.line(17 + 3 * t, y, 15 - 3 * t, y + 8, P.steel);
  }
  g.rect(4, 8, 24, 14, P.steelDark);
  g.rect(4, 8, 24, 1, P.steelLight);
  const on = k === 0 ? C.toxicGlow : C.toxic;
  for (const [x, y, lit] of [
    [8, 12, true],
    [16, 12, false],
    [24, 12, true],
    [8, 18, false],
    [16, 18, true],
    [24, 18, k === 0],
  ]) {
    g.disc(x, y, 2.6, P.coal);
    if (lit) {
      g.disc(x, y, 2, on);
      g.set(x - 1, y - 1, P.white);
    } else g.set(x, y, P.steel);
  }
  g.rect(14, 4, 4, 4, P.steelDark);
  g.thick(26, 8, 30, 2, 0.6, P.steel);
  g.outline(P.ink);
  return g;
}

// A broken football goal, 64x48, the net torn
function goal() {
  const g = new Img(64, 48);
  for (let x = 8; x <= 56; x += 4) g.line(x, 10, x + 2, 40, withAlpha(P.white, 120));
  for (let y = 12; y <= 40; y += 4) g.line(6, y, 58, y, withAlpha(P.white, 110));
  for (let y = 20; y < 32; y++) for (let x = 28; x < 38; x++) g.clear(x, y);
  g.rect(4, 6, 3, 37, P.white);
  g.rect(4, 6, 50, 3, P.white);
  g.thick(54, 8, 59, 42, 1.4, P.white);
  g.rect(20, 6, 3, 3, P.rust);
  g.set(45, 7, P.rust);
  g.outline(P.ink);
  return g;
}

// Tall wilted plants, 16x32, bottom aligned: wheat (3 sway), tall grass (3 sway), thistle
function weed(i) {
  const g = new Img(16, 32);
  const lean = [0, 1, 2, 0, 1, 2, 1][i] - 1;
  if (i <= 2) {
    for (const [x, h, droop] of [
      [4, 15, 1],
      [7, 20, 2],
      [10, 17, -1],
      [13, 13, 0],
    ]) {
      const tx = x + lean + droop;
      g.line(x, 31, tx, 31 - h, C.strawDark);
      g.ellipse(tx + droop * 0.5, 31 - h + 2, 1.3, 2.8, C.straw);
      g.set(tx, 31 - h, C.strawLight);
    }
  } else if (i <= 5) {
    for (const [x, h] of [
      [3, 9],
      [5, 14],
      [7, 18],
      [9, 12],
      [11, 16],
      [13, 10],
    ]) {
      g.line(x, 31, x + lean * (h / 12), 31 - h, h > 13 ? C.grassDark : C.grass);
      g.set(x + lean * (h / 12), 31 - h, C.strawLight);
    }
  } else {
    // dried thistle, its purple head gone grey
    g.line(8, 31, 8, 16, C.grassDeep);
    g.line(8, 25, 4, 21, C.grassDeep);
    g.line(8, 22, 12, 19, C.grassDeep);
    g.disc(8, 14, 2.6, P.lilac);
    g.disc(4, 20, 1.6, C.mistDark);
    g.disc(12, 18, 1.6, C.mistDark);
    g.set(7, 13, P.white);
  }
  g.outline(C.grassDeep);
  return g;
}

// -----------------------------------------------------------------------------
// The trap: drifting gas clouds (64x48, 4 frames swirl), the inverted-controls swirl
// -----------------------------------------------------------------------------

function puff(g, cx, cy, r, c, a) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const t = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (t < 1) g.set(x, y, withAlpha(c, a * Math.min(1, (1 - t) * 2.2)));
    }
}

function cloud(k) {
  const g = new Img(64, 48);
  const blobs = [
    [32, 28, 14],
    [18, 30, 10],
    [46, 30, 10],
    [24, 20, 10],
    [40, 19, 11],
    [32, 14, 8],
    [10, 33, 6],
    [54, 33, 6],
  ];
  const w = (i) => Math.sin((k / 4) * Math.PI * 2 + i) * 1.2;
  blobs.forEach(([x, y, r], i) => puff(g, x + w(i), y - w(i) * 0.5, r + 1, C.gasInk, 120));
  blobs.forEach(([x, y, r], i) => {
    puff(g, x + w(i), y - w(i) * 0.5, r, P.gas, 210);
    puff(g, x + w(i) - r * 0.3, y - w(i) * 0.5 - r * 0.35, r * 0.55, P.gasLight, 150);
  });
  // a swirl turning inside: the disorientation
  for (let t = 0; t < Math.PI * 3; t += 0.12) {
    const rr = 3 + t * 2.6;
    const a = t + (k / 4) * Math.PI * 2;
    g.set(32 + Math.cos(a) * rr, 25 + Math.sin(a) * rr * 0.6, withAlpha(P.gasDeep, 200));
  }
  for (let y = 30; y < 48; y++) g.mul(0, y, 64, 1, 1 - (y - 30) * 0.015);
  return g;
}

// Over Constantine while his controls are reversed: a spinning swirl, 16x16
function swirl(k) {
  const g = new Img(16, 16);
  g.disc(8, 8, 7, P.sun);
  g.disc(8, 8, 6, P.sunLight);
  for (let t = 0; t < Math.PI * 2.6; t += 0.1) {
    const a = t + (k / 4) * Math.PI * 2;
    const rr = 0.8 + t * 0.62;
    g.set(8 + Math.cos(a) * rr, 8 + Math.sin(a) * rr, P.primary);
  }
  const a = (k / 4) * Math.PI * 2;
  for (const s of [0, Math.PI])
    g.disc(8 + Math.cos(a + s) * 5, 8 + Math.sin(a + s) * 5, 1.2, P.pinkDark);
  g.outline(P.ink);
  return g;
}

// -----------------------------------------------------------------------------
// Pouffeur, 32x32: move (4), swell before bursting (4), burst (6)
// -----------------------------------------------------------------------------

const POUFF_BLOBS = [
  [16, 17, 7],
  [10, 19, 5],
  [22, 19, 5],
  [12.5, 12.5, 4.5],
  [19.5, 12, 5],
];

function pouffeur(f, swell = -1) {
  const g = new Img(32, 32);
  const swelling = swell >= 0;
  const b = swelling ? 0 : [0, -1, -2, -1][f];
  const s = swelling ? 0 : [0, 0.5, 1, 0.5][f];
  const k = swelling ? 1 + 0.08 * (swell + 1) : 1;
  const X = (x) => 16 + (x - 16) * k;
  const Y = (y) => 18 + (y - 18) * k + b;
  for (const [x, y, r] of POUFF_BLOBS) g.disc(X(x), Y(y), (r + s) * k, P.gas);
  g.shade(P.gas, P.gasLight, P.gasDark, 2);
  g.disc(X(12), Y(11), 1.5 * k, P.gasLight, "clip");
  if (swelling) {
    // stretched skin: highlights grow, cheeks flush red, eyes squeezed shut
    g.disc(X(11), Y(10.5), 1 + swell * 0.4, P.white, "clip");
    const cheek = swell > 1 ? P.error : C.blush;
    g.disc(X(10), Y(19), 1.6, cheek, "clip");
    g.disc(X(22), Y(19), 1.6, cheek, "clip");
    g.line(X(11), Y(16), X(14), Y(17), P.eye);
    g.line(X(18), Y(17), X(21), Y(16), P.eye);
    g.rect(X(15), Y(21), 3, 1, P.gasDeep);
  } else {
    g.rect(12, 16 + b, 2, 2, P.eye);
    g.rect(19, 16 + b, 2, 2, P.eye);
    g.set(12, 16 + b, P.white);
    g.set(19, 16 + b, P.white);
    g.set(10, 19 + b, P.gasDark);
    g.set(22, 19 + b, P.gasDark);
    g.ellipse(16.5, 21 + b, 1.6, 1.4 + s * 0.6, P.gasDeep);
  }
  g.outline(C.gasInk);
  if (swelling && swell === 3)
    for (const [x, y] of [
      [3, 8],
      [28, 8],
      [16, 2],
    ])
      g.set(x, y, P.white);
  if (!swelling) {
    const w = withAlpha(P.gasLight, 150);
    g.set(4, 12 - f, w);
    g.set(5, 11 - f, w);
    g.set(27, 9 + (f % 2), w);
    g.set(28, 8 + (f % 2), w);
  }
  return g;
}

function pouffeurBoom(k) {
  const g = new Img(32, 32);
  const fade = Math.max(0, 255 - k * 40);
  const r = 4 + k * 2.4;
  if (k < 2) g.disc(16, 16, 6 - k * 2, P.white);
  g.ring(16, 16, r, 2, withAlpha(P.gasLight, fade));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + k * 0.2;
    g.disc(
      16 + Math.cos(a) * r,
      16 + Math.sin(a) * r,
      Math.max(0.8, 3.2 - k * 0.45),
      withAlpha(i % 2 ? P.gas : P.gasDark, fade),
    );
  }
  return g;
}

// -----------------------------------------------------------------------------
// Brumeux, 40x40: a hooded mist wraith with a chimney hat. move (4), exhale (4)
// -----------------------------------------------------------------------------

function brumeux(f, exhale = -1) {
  const g = new Img(40, 40);
  const blowing = exhale >= 0;
  const b = blowing ? [0, -1, -1, 0][exhale] : [0, -1, -2, -1][f];
  const puffK = blowing ? [0.5, 1.5, 2, 1][exhale] : 0;
  g.ellipse(20, 21 + b, 11 + puffK * 0.5, 11, C.mist);
  g.disc(13, 15 + b, 6, C.mist);
  g.disc(27, 15 + b, 6, C.mist);
  g.disc(20, 11 + b, 7, C.mist);
  // wisps trailing under it: it floats
  for (let i = 0; i < 4; i++) {
    const x = 12 + i * 5.3;
    const sway = Math.sin(f * 1.6 + i) * 1.5;
    g.thick(x, 28 + b, x + sway, 34 + (i % 2) * 2, 1.6 - (i % 2) * 0.4, C.mist);
  }
  g.shade(C.mist, C.mistLight, C.mistDark, 2);
  // the hood: a dark hollow with two pale eyes
  g.ellipse(20, 16 + b, 6.5, 5.5, C.mistDeep);
  g.ellipse(20, 16.5 + b, 5, 4, hex("#25302B"));
  const ey = 15 + b;
  g.rect(17, ey, 2, blowing ? 1 : 2, C.toxicGlow);
  g.rect(22, ey, 2, blowing ? 1 : 2, C.toxicGlow);
  if (blowing) g.ellipse(20.5, 19 + b, 1.2 + puffK * 0.4, 1 + puffK * 0.3, P.ink);
  // a little rusty chimney on its head
  g.rect(18, 2 + b, 5, 4, P.rust);
  g.rect(17, 2 + b, 7, 1, P.rustDark);
  g.set(19, 3 + b, P.rustLight);
  g.outline(P.ink);
  g.disc(21 + (f % 2), 1 + b, 1.2, withAlpha(C.mistLight, 150));
  if (blowing)
    for (let i = 0; i < 3 + exhale; i++) {
      const a = Math.PI * 0.3 + i * 0.9;
      puff(
        g,
        20 + Math.cos(a) * (6 + puffK * 3),
        23 + b + Math.sin(a) * 4,
        2.5 + puffK,
        C.mistLight,
        170,
      );
    }
  return g;
}

// -----------------------------------------------------------------------------
// Le Souffleur, 64x64 (mini-boss): float (2), inhale (3), blow (3)
// -----------------------------------------------------------------------------

function souffleur(i) {
  const g = new Img(64, 64);
  const mode = i < 2 ? "float" : i < 5 ? "inhale" : "blow";
  const k = mode === "float" ? i : mode === "inhale" ? i - 2 : i - 5;
  const b = mode === "float" ? -k : 0;
  // inhaling it hollows, blowing it swells
  const cheeks = mode === "inhale" ? -1 - k : mode === "blow" ? [3, 1, 0][k] : 0;
  const bodyR = 19 + (mode === "blow" ? [2, 0.5, 0][k] : mode === "inhale" ? -k * 0.4 : 0);
  for (let x = 14; x <= 50; x += 6) g.disc(x, 50 + b + ((x / 6) % 2), 5, P.gasDark);
  g.ellipse(32, 32 + b, bodyR + 1, bodyR - 1, P.gas);
  g.disc(14 - cheeks * 0.6, 36 + b, 8 + cheeks, P.gas);
  g.disc(50 + cheeks * 0.6, 36 + b, 8 + cheeks, P.gas);
  // two rusty exhaust stacks on its back
  g.rect(18, 8 + b, 6, 8, P.rust);
  g.rect(40, 6 + b, 6, 10, P.rust);
  g.rect(17, 7 + b, 8, 2, P.rustDark);
  g.rect(39, 5 + b, 8, 2, P.rustDark);
  g.shade(P.gas, P.gasLight, P.gasDark, 3);
  g.shade(P.rust, P.rustLight, P.rustDark, 1);
  g.ellipse(32, 41 + b, 11, 7, P.gasLight, "clip");
  for (const [x, y] of [
    [20, 24],
    [44, 22],
    [26, 18],
    [40, 30],
  ])
    g.disc(x, y + b, 1.4, P.gasDark, "clip");
  const ey = 27 + b;
  const wide = mode === "inhale";
  for (const x of [24, 40]) {
    g.ellipse(x, ey, 4, wide ? 4.5 : 3.5, P.white);
    g.disc(x + (mode === "blow" ? 0 : x < 32 ? 1 : -1), ey + 0.5, wide ? 1.5 : 2, P.eye);
    g.set(x - 1, ey - 2, P.white);
  }
  const frown = mode === "blow" ? 2 : 0;
  g.thick(19, ey - 6, 28, ey - 4 + frown, 0.8, P.gasDeep);
  g.thick(45, ey - 6, 36, ey - 4 + frown, 0.8, P.gasDeep);
  // the mouth: a brass ring, the bellows nozzle
  const my = 39 + b;
  const mr = mode === "inhale" ? 5 + k : mode === "blow" ? [2.5, 3.5, 4][k] : 3.5;
  g.disc(32, my, mr + 2, C.brassDark);
  g.disc(32, my, mr + 1.2, C.brass);
  g.disc(32, my, mr, mode === "inhale" ? P.ink : C.gasInk);
  g.set(30, my - mr - 1, C.brassLight);
  g.set(29, my - mr, C.brassLight);
  g.outline(P.ink);
  if (mode === "inhale") {
    // air streaks rushing in
    for (let n = 0; n < 8; n++) {
      const a = (n / 8) * Math.PI * 2 + k * 0.4;
      const r0 = 29 - k * 3;
      g.line(
        32 + Math.cos(a) * r0,
        my + Math.sin(a) * r0 * 0.7,
        32 + Math.cos(a) * (r0 - 5),
        my + Math.sin(a) * (r0 - 5) * 0.7,
        withAlpha(P.white, 190),
      );
    }
  } else if (mode === "blow") {
    for (let n = 0; n < 5; n++)
      puff(g, 32 + (n - 2) * 4, my + 7 + k * 2 + Math.abs(n - 2), 2 + k, P.white, 220 - k * 50);
  }
  return g;
}

// -----------------------------------------------------------------------------
// La Bulle-Mère, 96x96 (champion): wobble (4), lay a Pouffeur (3), roar (1)
// -----------------------------------------------------------------------------

function bulleMere(i) {
  const g = new Img(96, 96);
  const mode = i < 4 ? "move" : i < 7 ? "lay" : "roar";
  const k = mode === "move" ? i : mode === "lay" ? i - 4 : 0;
  const wob = mode === "move" ? Math.sin((k / 4) * Math.PI * 2) : 0;
  const squash = mode === "lay" ? [1, 2.5, 0.5][k] : mode === "roar" ? -2 : 0;
  const rx = 36 + wob * 1.5 + squash;
  const ry = 32 - wob * 1.2 - squash;
  const cy = 50 - squash * 0.5;
  // skirt of churning gas at her base
  for (let x = 16; x <= 80; x += 8) g.disc(x, 80 + ((x / 8 + k) % 2), 7, P.gasDark);
  // membrane: translucent, iridescent at the rim
  g.ellipse(48, cy, rx, ry, withAlpha(P.gas, 225));
  g.ellipse(48, cy, rx - 3, ry - 3, withAlpha(P.gasLight, 60));
  // gas swirling inside, and three Pouffeur chicks waiting to hatch
  for (let t = 0; t < Math.PI * 4; t += 0.06) {
    const rr = 4 + t * 2.2;
    const a = t + (i / 8) * Math.PI * 2;
    g.set(48 + Math.cos(a) * rr, cy + 6 + Math.sin(a) * rr * 0.55, withAlpha(P.gasDark, 170));
  }
  for (const [x, y] of [
    [33, 62],
    [60, 64],
    [47, 70],
  ]) {
    g.disc(x + wob, y - squash, 4, withAlpha(P.gasDeep, 210));
    g.set(x - 1 + wob, y - 1 - squash, P.eye);
    g.set(x + 1 + wob, y - 1 - squash, P.eye);
  }
  // rim sheen: pink and teal like a soap bubble
  for (let t = 0; t < Math.PI * 2; t += 0.02) {
    const c =
      t < 1.2
        ? P.teal
        : t < 2.4
          ? P.gasLight
          : t < 3.6
            ? P.pinkLight
            : t < 4.8
              ? P.primary
              : P.teal;
    g.set(48 + Math.cos(t) * rx, cy + Math.sin(t) * ry, withAlpha(c, 235));
  }
  g.ellipse(30, cy - 16, 7, 4, withAlpha(P.white, 190));
  g.disc(24, cy - 10, 2, withAlpha(P.white, 160));
  // crown: rusty valves and a pressure gauge
  const top = cy - ry;
  g.rect(28, top - 6, 6, 9, P.rust);
  g.rect(62, top - 6, 6, 9, P.rust);
  g.ring(31, top - 9, 4, 1.4, P.error);
  g.ring(65, top - 9, 4, 1.4, P.error);
  g.disc(48, top - 6, 7, P.steel);
  g.disc(48, top - 6, 5.5, P.white);
  const roar = mode === "roar";
  g.line(48, top - 6, 51 + (roar ? 3 : 0), top - 10 + (roar ? 4 : 0), P.error);
  g.ring(48, top - 6, 7, 1, P.steelDark);
  // face
  const ey = cy - 4;
  for (const x of [36, 60]) {
    g.ellipse(x, ey, 6, roar ? 4 : 6, P.white);
    g.disc(x + (x < 48 ? 1 : -1), ey + 1, roar ? 2 : 3, P.eye);
    g.set(x - 1, ey - 2, P.white);
    g.rect(x - 6, ey - (roar ? 4 : 6), 12, roar ? 3 : 2, P.gasDark);
  }
  g.thick(28, ey - 9 + (roar ? 2 : 0), 42, ey - 7, 1, P.gasDeep);
  g.thick(68, ey - 9 + (roar ? 2 : 0), 54, ey - 7, 1, P.gasDeep);
  const my = cy + 10;
  if (roar) {
    g.ellipse(48, my, 9, 6, P.ink);
    g.ellipse(48, my + 2, 6, 3, P.error);
    for (let x = 41; x <= 55; x += 3) g.rect(x, my - 5, 2, 2, P.white);
  } else {
    g.ellipse(48, my, 5, 2 + (mode === "lay" ? k : 0), C.gasInk);
  }
  if (mode === "lay") {
    // a Pouffeur squeezing out of her underside
    const py = 78 + k * 4;
    g.disc(48, py, 5 + k, P.gas);
    g.disc(46, py - 2, 2, P.gasLight);
    g.set(46, py, P.eye);
    g.set(50, py, P.eye);
  }
  g.outline(P.ink);
  return g;
}

// -----------------------------------------------------------------------------
// Méthis, le Chat Biométhane, 32x32, facing right:
// idle purr (4), run (4), claw (3), cast a healing bubble (1)
// -----------------------------------------------------------------------------

function methis(i) {
  const g = new Img(32, 32);
  const mode = i < 4 ? "idle" : i < 8 ? "run" : i < 11 ? "claw" : "cast";
  const k = mode === "idle" ? i : mode === "run" ? i - 4 : mode === "claw" ? i - 8 : 0;
  const breathe = mode === "idle" ? [0, 0.5, 1, 0.5][k] : 0;
  const bob = mode === "run" ? [0, -1, 0, -1][k] : 0;
  const by = 21 + bob;
  // tail curling up behind
  const tailUp = mode === "run" ? 2 : 0;
  g.thick(7, by, 3, by - 5 - tailUp, 1.6, C.cat);
  g.thick(3, by - 5 - tailUp, 5, by - 9 - tailUp, 1.4, C.cat);
  const steps =
    mode === "run"
      ? [
          [0, 2, 0, -1],
          [-1, 0, 2, 0],
          [2, 0, -1, 0],
          [0, -1, 0, 2],
        ]
      : null;
  [10, 14, 19, 23].forEach((x, n) => {
    const d = steps ? steps[n][k] : 0;
    g.rect(x + d * 0.5, by + 4, 3, 4 - Math.max(0, d) * 0.5, C.catDark);
  });
  // chubby body and round head, pointed ears
  g.ellipse(15, by, 10 + breathe * 0.4, 6.5 + breathe * 0.5, C.cat);
  const hx = mode === "cast" ? 21 : 24;
  const hy = by - 7 - (mode === "cast" ? 2 : 0);
  g.disc(hx, hy, 5.5, C.cat);
  for (const ex of [hx - 3.5, hx + 3])
    for (let j = 0; j < 4; j++) g.rect(ex - (3 - j) / 2, hy - 4 - j, 3 - j, 1, C.cat);
  g.shade(C.cat, C.catLight, C.catDark, 2);
  // chin line where the head sits on the body
  for (let t = 0.15; t < 0.95; t += 0.04)
    g.set(hx + Math.cos(t * Math.PI) * 5.5, hy + Math.sin(t * Math.PI) * 5.5, C.catDark, "clip");
  g.set(hx - 3.5, hy - 5, P.pinkLight);
  g.set(hx + 3, hy - 5, P.pinkLight);
  g.ellipse(17, by + 3, 6, 2.4, C.belly, "clip");
  // leaf-shaped spots on the coat
  for (const [x, y] of [
    [11, by - 3],
    [16, by - 4],
    [12, by + 1],
    [20, by - 1],
  ]) {
    g.ellipse(x, y, 1.8, 1, P.leafDark, "clip");
    g.set(x - 1, y, P.leaf);
  }
  // a little sprout on the head
  g.line(hx, hy - 5, hx, hy - 8, P.leafDark);
  g.ellipse(hx + 1.5, hy - 8.5, 1.6, 0.9, P.leaf);
  // face: eyes shut with pleasure on the purr frames
  if (mode === "idle" && k % 2 === 1) {
    g.line(hx - 2, hy, hx - 1, hy - 1, P.eye);
    g.line(hx + 2, hy - 1, hx + 3, hy, P.eye);
  } else {
    g.rect(hx - 3, hy - 1, 2, 2, P.eye);
    g.rect(hx + 1, hy - 1, 2, 2, P.eye);
    g.set(hx - 3, hy - 1, P.sun);
    g.set(hx + 1, hy - 1, P.sun);
  }
  g.set(hx + 0.5, hy + 1, P.pinkDark);
  g.set(hx - 3, hy + 2, P.pinkLight);
  g.set(hx + 4, hy + 2, P.pinkLight);
  if (mode === "claw") {
    const [px, py] = [
      [27, by - 2],
      [29, by - 7],
      [28, by + 2],
    ][k];
    g.disc(px, py, 2, C.cat);
    g.set(px + 2, py - 1, P.white);
    g.set(px + 2, py + 1, P.white);
  }
  if (mode === "cast") {
    g.disc(27, by - 1, 1.8, C.catLight);
    g.disc(28, by - 8, 3.2, withAlpha(C.bubble, 200));
    g.set(27, by - 9, C.bubbleLight);
  }
  g.outline(P.ink);
  g.set(hx + 6, hy + 1, P.white);
  g.set(hx + 7, hy + 2, P.white);
  // purr bubbles floating up
  if (mode === "idle")
    for (const [x, y, r] of [
      [hx + 3, hy - 9 - k * 2, 1.4],
      [hx - 5, hy - 6 - ((k + 2) % 4) * 2, 1],
    ])
      if (y > 1) {
        g.ring(x, y, r + 0.6, 0.8, withAlpha(C.bubble, 220));
        g.set(x - 0.5, y - 0.5, C.bubbleLight);
      }
  return g;
}

// Healing bubble, 16x16 (2 wobble frames), a leaf inside
function healBubble(k) {
  const g = new Img(16, 16);
  g.ellipse(8, 8, 5 + k * 0.4, 5 - k * 0.4, withAlpha(C.bubble, 120));
  g.ring(8, 8, 5.5, 1, withAlpha(C.bubbleLight, 230));
  g.ellipse(8, 9, 2, 1, P.leaf);
  g.set(7, 9, P.leafLight);
  g.set(6, 5, P.white);
  g.set(5, 6, P.white);
  return g;
}

// Nuage douillet: the bubble around Constantine, 48x48, 4 shimmer frames
function cosyBubble(k) {
  const g = new Img(48, 48);
  g.ellipse(24, 24, 21, 21, withAlpha(C.bubble, 50));
  for (let t = 0; t < Math.PI * 2; t += 0.015) {
    const hue = (t / (Math.PI * 2) + k / 4) % 1;
    const c = hue < 0.25 ? C.bubble : hue < 0.5 ? P.teal : hue < 0.75 ? P.pinkLight : C.bubbleLight;
    g.set(24 + Math.cos(t) * 21, 24 + Math.sin(t) * 21, withAlpha(c, 220));
  }
  g.ellipse(15, 13, 5, 2.5, withAlpha(P.white, 170));
  g.disc(11, 19, 1.2, withAlpha(P.white, 150));
  const a = (k / 4) * Math.PI * 2;
  g.ring(24 + Math.cos(a) * 18, 24 + Math.sin(a) * 18, 2, 0.8, withAlpha(C.bubbleLight, 220));
  return g;
}

// Claw swipe, 32x32, 3 frames
function slash(k) {
  const g = new Img(32, 32);
  for (let n = 0; n < 3; n++) {
    const off = (n - 1) * 4;
    for (let t = k * 0.25; t < 0.5 + k * 0.25; t += 0.04) {
      const a = -1.2 + t * 2.4;
      const c = withAlpha(n === 1 ? P.white : C.catLight, 255 - k * 60);
      g.set(16 + Math.cos(a) * (9 + off), 16 + Math.sin(a) * (9 + off), c);
    }
  }
  return g;
}

// -----------------------------------------------------------------------------
// Clé des Fées: the ivy turret, 32x48, feet at y 44.
// grow (4), idle sway (2), shoot (1), wilt (3)
// -----------------------------------------------------------------------------

function turret(i) {
  const g = new Img(32, 48);
  const mode = i < 4 ? "grow" : i < 6 ? "idle" : i === 6 ? "shoot" : "wilt";
  const k = mode === "grow" ? i : mode === "idle" ? i - 4 : mode === "wilt" ? i - 7 : 0;
  const h = mode === "grow" ? [0.25, 0.55, 0.85, 1][k] : 1;
  const dead = mode === "wilt" ? k + 1 : 0;
  const stem = dead ? (dead > 1 ? C.wiltDark : C.grassDark) : P.leafDark;
  const leaf = dead ? (dead > 2 ? C.wilt : C.straw) : P.leaf;
  const leafL = dead ? C.strawLight : P.leafLight;
  const sway = mode === "idle" ? (k ? 1 : -1) : 0;
  const droop = dead * 3;
  const topY = 44 - 30 * h + droop;
  for (const [dx, dy] of [
    [-9, 1],
    [8, 2],
    [-5, 3],
    [11, 0],
  ])
    g.thick(16, 43, 16 + dx * Math.min(1, h * 1.5), 44 + dy, 0.6, stem);
  // twisted double vine trunk
  for (let y = 44; y > topY; y--) {
    const t = (44 - y) / 30;
    const lean = sway * t + (dead ? t * dead * 2 : 0);
    g.disc(16 + Math.sin(t * 7) * 2.5 + lean, y, 1.3, stem);
    g.disc(16 + Math.sin(t * 7 + Math.PI) * 2.5 + lean, y, 1.1, leaf);
  }
  for (const [t, side] of [
    [0.18, 1],
    [0.32, -1],
    [0.48, 1],
    [0.62, -1],
    [0.78, 1],
  ]) {
    if (t > h) continue;
    const y = 44 - 30 * t + droop * t;
    const x = 16 + side * 5.5 + sway * t;
    g.ellipse(x, y + (dead ? 2 : 0), 4, 2, leaf);
    g.line(x - side * 3, y, x + side * 2, y - 1, stem);
    g.set(x - side, y - 1, leafL);
  }
  if (h >= 0.85) {
    // the pod: a snapdragon in a collar of leaves, its mouth spits thorns
    const hx = 16 + sway + dead * 2;
    const hy = topY - 3;
    const open = mode === "shoot";
    for (const dx of [-5, 5]) g.ellipse(hx + dx, hy + 4, 4, 2, leaf);
    const petal = dead ? C.wilt : P.primary;
    const petalL = dead ? C.straw : P.pinkLight;
    g.ellipse(hx, hy, 6, 5.5, petal);
    for (const a of [-2.5, -1.57, -0.6])
      g.disc(hx + Math.cos(a) * 5, hy + Math.sin(a) * 5, 2, petal);
    g.ellipse(hx - 1.5, hy - 1.5, 3, 2.5, petalL);
    g.ellipse(
      hx + 3,
      hy + 1.5,
      open ? 3 : 2.4,
      open ? 2.6 : 1,
      open ? P.ink : dead ? C.wiltDark : P.pinkDark,
    );
    if (open) g.set(hx + 4, hy + 1, P.leafLight);
    if (!dead) {
      g.disc(hx - 2, hy - 1, 1, P.eye);
      g.set(hx - 2, hy - 2, P.white);
    }
  }
  g.outline(P.ink);
  // a fairy glint above the pod
  if (h >= 0.85 && !dead) {
    g.set(16 + sway, topY - 10, P.sunLight);
    g.set(15 + sway, topY - 10, P.sun);
    g.set(16 + sway, topY - 11, P.sun);
  }
  return g;
}

// Thorn seed shot by the turret, 16x16 (2 frames)
function thorn(k) {
  const g = new Img(16, 16);
  if (k === 0) {
    g.thick(5, 8, 11, 8, 1, P.leafDark);
    g.set(12, 8, P.leafLight);
    g.set(4, 8, P.wood);
  } else {
    g.thick(5, 8, 11, 8, 1.2, P.leaf);
    g.set(12, 8, P.white);
  }
  g.outline(P.ink);
  return g;
}

// Ivy roots spreading around the turret, 48x16 decal
function roots() {
  const g = new Img(48, 16);
  const r = rng(211);
  for (let n = 0; n < 7; n++) {
    let x = 24;
    let y = 8;
    const a = (n / 7) * Math.PI * 2;
    for (let s = 0; s < 10 + r() * 8; s++) {
      x += Math.cos(a) * 1.6 + (r() - 0.5);
      y += Math.sin(a) * 0.7 + (r() - 0.5) * 0.5;
      g.set(x, y, P.leafDark);
      if (r() < 0.2) g.ellipse(x, y - 1, 1.4, 0.8, P.leaf);
    }
  }
  return g;
}

// Bouclier-Feuille: a ring of leaves turning around Constantine, 48x48 (4 frames)
function leafShield(k) {
  const g = new Img(48, 48);
  g.ring(24, 25, 19, 1, withAlpha(P.leafLight, 90));
  for (let n = 0; n < 8; n++) {
    const a = (n / 8) * Math.PI * 2 + (k / 4) * (Math.PI / 4);
    const x = 24 + Math.cos(a) * 17;
    const y = 25 + Math.sin(a) * 15;
    const front = Math.sin(a) > 0;
    g.ellipse(x, y, front ? 4 : 3, front ? 2.4 : 1.8, n % 2 ? P.leaf : P.leafDark);
    g.line(x - 2, y, x + 2, y, P.leafDeep);
    g.set(x - 1, y - 1, P.leafLight);
  }
  g.outline(P.ink);
  return g;
}

// -----------------------------------------------------------------------------
// Arm icons (16x16)
// -----------------------------------------------------------------------------

// Clé des Fées: a golden key wound with ivy
function cleIcon() {
  const g = new Img(16, 16);
  g.ring(5, 5, 3.5, 1.5, P.sun);
  g.thick(7, 7, 13, 13, 1, P.sun);
  g.rect(10, 12, 2, 3, P.sun);
  g.rect(12, 10, 3, 2, P.sun);
  g.shade(P.sun, P.sunLight, P.sunDark, 1);
  g.ellipse(9, 7, 1.8, 1, P.leaf);
  g.ellipse(4, 9, 1.6, 0.9, P.leaf);
  g.set(8, 10, P.leafDark);
  g.set(11, 9, P.leafDark);
  g.outline(P.ink);
  g.set(4, 3, P.white);
  return g;
}

// Bouclier-Feuille: a broad leaf as a shield
function bouclierIcon() {
  const g = new Img(16, 16);
  g.ellipse(8, 8, 5.5, 6.5, P.leaf);
  g.rect(7, 13, 2, 2, P.leafDark);
  g.shade(P.leaf, P.leafLight, P.leafDark, 1);
  g.line(8, 2, 8, 13, P.leafDeep);
  for (const y of [5, 8, 11]) {
    g.line(8, y, 5, y - 2, P.leafDark);
    g.line(8, y, 11, y - 2, P.leafDark);
  }
  g.outline(P.ink);
  g.set(5, 4, P.white);
  return g;
}

// -----------------------------------------------------------------------------

export const SHEETS = {
  tiles: {
    "brumes-floor": { img: sheet(FLOOR_TILES.map(floorTile), 8), frame: [32, 32], normal: "tile" },
    "brumes-walls": { img: wallSheet(), frame: [32, 32], normal: "sprite" },
  },
  props: {
    "brumes-props": { img: sheet(range(10).map(prop), 5), frame: [32, 48], normal: "sprite" },
    "brumes-pipe": { img: sheet(range(4).map(pipe), 4), frame: [32, 32], normal: "sprite" },
    "brumes-pylon": { img: sheet(range(2).map(pylon), 2), frame: [32, 96], normal: "sprite" },
    "brumes-goal": { img: goal(), frame: [64, 48], normal: "sprite" },
    "brumes-weeds": { img: sheet(range(7).map(weed), 7), frame: [16, 32], normal: "sprite" },
  },
  fx: {
    "brumes-cloud": { img: sheet(range(4).map(cloud), 4), frame: [64, 48] },
    "brumes-swirl": { img: sheet(range(4).map(swirl), 4), frame: [16, 16] },
    "methis-bubble": { img: sheet(range(2).map(healBubble), 2), frame: [16, 16] },
    "methis-cosy": { img: sheet(range(4).map(cosyBubble), 4), frame: [48, 48] },
    "methis-slash": { img: sheet(range(3).map(slash), 3), frame: [32, 32] },
    "cle-thorn": { img: sheet(range(2).map(thorn), 2), frame: [16, 16] },
    "cle-roots": { img: roots(), frame: [48, 16] },
    "bouclier-leaves": { img: sheet(range(4).map(leafShield), 4), frame: [48, 48] },
  },
  enemies: {
    // move 0-3, swell 4-7, burst 8-13
    pouffeur: {
      img: sheet(
        [
          ...range(4).map((f) => pouffeur(f)),
          ...range(4).map((k) => pouffeur(0, k)),
          ...range(6).map(pouffeurBoom),
        ],
        4,
      ),
      frame: [32, 32],
      normal: "sprite",
    },
    // move 0-3, exhale 4-7
    brumeux: {
      img: sheet([...range(4).map((f) => brumeux(f)), ...range(4).map((k) => brumeux(0, k))], 4),
      frame: [40, 40],
      normal: "sprite",
    },
    // float 0-1, inhale 2-4, blow 5-7
    souffleur: { img: sheet(range(8).map(souffleur), 4), frame: [64, 64], normal: "sprite" },
    // wobble 0-3, lay 4-6, roar 7
    "bulle-mere": { img: sheet(range(8).map(bulleMere), 4), frame: [96, 96], normal: "sprite" },
  },
  companions: {
    // idle 0-3, run 4-7, claw 8-10, cast 11
    methis: { img: sheet(range(12).map(methis), 4), frame: [32, 32], normal: "sprite" },
    // grow 0-3, idle 4-5, shoot 6, wilt 7-9
    "cle-turret": { img: sheet(range(10).map(turret), 5), frame: [32, 48], normal: "sprite" },
  },
  tools: {
    "tool-cle": { img: cleIcon(), frame: [16, 16] },
    "tool-bouclier": { img: bouclierIcon(), frame: [16, 16] },
  },
};
