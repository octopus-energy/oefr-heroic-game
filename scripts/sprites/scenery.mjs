// Sanctuaire scenery: the Fleurs-Soleil, the pond, the field, plants,
// critters and the Brèches. The buildings and trees are in village.mjs.

import { Img, P, hex, rng, withAlpha } from "./core.mjs";

// Fleur-Soleil (solar panel flower), 2 frames sway
export function sunFlower(k) {
  const g = new Img(32, 48);
  const sw = k ? 1 : 0;
  g.thick(16, 44, 16 + sw, 22, 0.8, P.leafDark);
  g.ellipse(11, 34, 5, 2, P.leaf);
  g.ellipse(21, 30, 5, 2, P.leaf);
  const hx = 16 + sw;
  const hy = 15;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.ellipse(hx + Math.cos(a) * 7, hy + Math.sin(a) * 7, 2.6, 2.6, i % 2 ? P.sun : P.sunDark);
  }
  g.disc(hx, hy, 6, P.dataDark);
  // photovoltaic grid in the heart
  for (let x = -4; x <= 4; x += 3) g.line(hx + x, hy - 5, hx + x, hy + 5, P.data, "clip");
  for (let y = -4; y <= 4; y += 3) g.line(hx - 5, hy + y, hx + 5, hy + y, P.data, "clip");
  g.set(hx - 3, hy - 3, P.dataLight);
  g.set(hx - 2, hy - 3, P.white);
  g.outline(P.ink);
  g.shadow(16, 45, 6, 1.5);
  return g;
}

// Pond water area inside the rim: a rounded rectangle open to the north
function inPond(x, y) {
  const dx = Math.max(0, Math.abs(x + 0.5 - 96) - 70);
  const dy = Math.max(0, y + 0.5 - 92);
  return Math.hypot(dx, dy) < 22 && y >= 0;
}

// Pond rim, 192x128: stones on the W, S and E banks; the cliff closes the north.
export function pondRim() {
  const g = new Img(192, 128);
  const r = rng(501);
  // bank: everything near the water's edge that is not water
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 192; x++) {
      if (inPond(x, y)) continue;
      const dx = Math.max(0, Math.abs(x + 0.5 - 96) - 70);
      const dy = Math.max(0, y + 0.5 - 92);
      if (Math.hypot(dx, dy) < 30) g.set(x, y, P.dirtDark);
    }
  }
  for (let a = 0; a < 140; a++) {
    const t = a / 139;
    // walk the rim: down the west side, along the south, up the east side
    let x;
    let y;
    if (t < 0.3) [x, y] = [96 - 70 - 26, (t / 0.3) * 92];
    else if (t > 0.7) [x, y] = [96 + 70 + 26, ((1 - t) / 0.3) * 92];
    else {
      const ang = Math.PI - ((t - 0.3) / 0.4) * Math.PI;
      [x, y] = [96 + Math.cos(ang) * 96, 92 + Math.sin(ang) * 26];
    }
    const rr = 3 + r() * 1.5;
    g.ellipse(x, y, rr, rr * 0.8, r() < 0.5 ? P.lilac : hex("#8C86B4"));
    g.set(x - 1, y - 1, P.white);
  }
  // wet inner lip, and the shadow the cliff throws on the water
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 192; x++) if (inPond(x, y) && !inPond(x, y + 2)) g.set(x, y, P.waterDark);
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 192; x++) if (inPond(x, y)) g.set(x, y, withAlpha(P.ink, 120 - y * 12));
  for (let i = 0; i < 6; i++) g.ellipse(20 + r() * 150, 100 + r() * 20, 2, 1.4, P.leaf, "under");
  return g;
}

// Raised field bed, 192x128: wooden frame with a visible front plank
export function fieldBed() {
  const g = new Img(192, 128);
  g.rect(4, 4, 184, 112, P.dirtDark);
  for (let y = 10; y < 112; y += 12) {
    g.rect(8, y, 176, 6, P.woodDark);
    g.rect(8, y, 176, 1, P.dirt);
  }
  // frame
  g.rect(0, 0, 192, 5, P.wood);
  g.rect(0, 0, 192, 1, P.woodLight);
  g.rect(0, 0, 5, 116, P.wood);
  g.rect(187, 0, 5, 116, P.wood);
  g.rect(0, 0, 1, 116, P.woodLight);
  // front plank (the face)
  g.rect(0, 114, 192, 12, P.woodDark);
  g.rect(0, 114, 192, 2, P.woodLight);
  for (let x = 30; x < 192; x += 32) g.rect(x, 116, 1, 10, P.ink);
  for (const x of [2, 94, 186]) g.rect(x, 117, 2, 2, P.steel);
  g.outline(P.ink);
  g.faceFrom = 114;
  return g;
}

// Plants, 16x32, bottom aligned: wheat (3 sway), grass tuft (3 sway),
// reeds (2 sway), flowers (pink, yellow, white), lily pads (2), signpost
export function plant(i) {
  const g = new Img(16, 32);
  const sway = [0, 1, 2, 1, 0, 1, 2, 0, 1][i] ?? 0;
  const lean = (sway - 1) * 1;
  if (i <= 2) {
    for (const [x, h] of [
      [5, 16],
      [8, 19],
      [11, 15],
    ]) {
      g.line(x, 31, x + lean, 31 - h, P.wheatDark);
      g.ellipse(x + lean, 31 - h + 1, 1.4, 3, P.wheat);
      g.set(x + lean, 31 - h - 1, P.wheatLight);
    }
  } else if (i <= 5) {
    for (const [x, h] of [
      [5, 6],
      [7, 9],
      [9, 7],
      [11, 5],
    ])
      g.line(x, 31, x + lean, 31 - h, h > 6 ? P.grassDark : P.grass);
    g.set(7 + lean, 22, P.grassLight);
  } else if (i <= 7) {
    for (const [x, h] of [
      [5, 18],
      [9, 22],
      [12, 15],
    ]) {
      g.line(x, 31, x + (i - 6), 31 - h, P.leafDark);
      g.rect(x + (i - 6) - 1, 31 - h, 2, 5, P.woodDark);
    }
  } else if (i <= 10) {
    const petal = [P.primary, P.sun, P.white][i - 8];
    g.line(8, 31, 8, 22, P.leafDark);
    g.ellipse(6, 27, 2, 1, P.leaf);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      g.disc(8 + Math.cos(a) * 2, 20 + Math.sin(a) * 2, 1.2, petal);
    }
    g.set(8, 20, i === 9 ? P.sunDark : P.sun);
  } else if (i <= 12) {
    g.ellipse(8, 27, 6, 3.5, P.leafDark);
    g.ellipse(8, 26.5, 5.5, 3, P.leaf);
    g.line(8, 27, 13, 25, P.leafDark);
    if (i === 12) {
      g.disc(7, 25, 2, P.pinkLight);
      g.set(7, 25, P.sun);
    }
  } else {
    // signpost pointing to the Faille Noire
    g.rect(7, 12, 2, 20, P.woodDark);
    g.rect(1, 12, 14, 7, P.wood);
    g.rect(1, 12, 14, 1, P.woodLight);
    g.rect(3, 15, 7, 1, P.woodDark);
    g.set(13, 15, P.tar);
  }
  g.outline(P.ink);
  return g;
}

// Critters, 8x8: butterflies (pink, yellow, blue) x 2 wing frames, bird x 2
export function critter(i) {
  const g = new Img(8, 8);
  const open = i % 2 === 0;
  if (i < 6) {
    const c = [P.primary, P.sun, P.waterLight][Math.floor(i / 2)];
    g.rect(4, 2, 1, 5, P.ink);
    if (open) {
      g.ellipse(2, 3, 2, 2, c);
      g.ellipse(6, 3, 2, 2, c);
      g.set(2, 5, c);
      g.set(6, 5, c);
    } else {
      g.ellipse(3, 3, 1, 2, c);
      g.ellipse(5, 3, 1, 2, c);
    }
  } else {
    g.rect(3, 4, 2, 1, P.ink);
    if (open) {
      g.line(0, 2, 3, 4, P.ink);
      g.line(7, 2, 4, 4, P.ink);
    } else {
      g.line(0, 5, 3, 4, P.ink);
      g.line(7, 5, 4, 4, P.ink);
    }
  }
  return g;
}

// Brèche: the standing stone arch that leads from the village into a territory
// of the Faille Noire (64x80). Frame 0 open (a dark mouth; the swirl is a
// separate sprite, tinted per territory), frame 1 sealed by brambles until the
// previous territory is freed.
// The Brèche's mouth: under a round arch centred at (32, 30), down to the sill
const inMouth = (x, y) =>
  x >= 19 && x < 45 && y < 75 && (y >= 30 || Math.hypot(x + 0.5 - 32, y + 0.5 - 30) < 13);

// The west arch faces into the plaza. Its far pillar recedes up and right;
// the east arch mirrors the finished stonework and vortex together.
const ARCH = { width: 0.625, height: 0.8, slope: 0.45 };

function projectArch(face, k) {
  const arch = new Img(64, 80);
  for (let x = -19; x <= 19; x++) {
    const sx = Math.floor(32 + (x + 0.5) / ARCH.width);
    for (let y = 0; y < 64; y++) {
      const sy = Math.floor((y + 0.5) / ARCH.height);
      if (!face.alpha(sx, sy)) continue;
      const px = 37 + x;
      const py = 8 + y - Math.round(x * ARCH.slope);
      const i = (sy * face.w + sx) * 4;
      arch.set(px, py, face.d.subarray(i, i + 4));
      // Extrude the exposed edges back into the wall, with lighter capstones.
      const top = sy < 28 && !face.alpha(sx, sy - 3);
      const side = sy >= 28 && sy % 8 < 2 ? P.stone : P.rimDark;
      for (let d = 1; d <= 10; d++)
        arch.set(px - d, py - Math.round(d / 2), top ? P.rimLight : side, "under");
    }
  }
  arch.rect(36, 12, 2, 5, k ? P.rimDark : P.sunLight);
  arch.rect(35, 14, 4, 1, k ? P.rimDark : P.sun);
  arch.outline(P.ink);
  return arch;
}

export function riftGate(k) {
  const g = new Img(64, 80);
  const rand = rng(71);
  const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
  // the mouth first, so the stones overlap its edge
  for (let y = 0; y < 80; y++)
    for (let x = 0; x < 64; x++)
      if (inMouth(x, y)) g.set(x, y, y > 66 ? P.stoneSeam : k ? P.tarDark : P.ink);
  // pillars: stacked blocks, each a little offset like rough masonry
  for (const x0 of [6, 45]) {
    for (let y = 26; y < 75; y += 8) {
      // alternate rows jut out a pixel, like rough masonry
      const w = 13 + (((y / 8) | 0) % 2);
      const x = x0 - (w - 13) * (x0 < 32 ? 1 : 0);
      g.rect(x, y, w, 7, P.rim);
      g.rect(x, y, w, 1, P.rimLight);
      g.rect(x, y + 7, w, 1, P.rimDark);
    }
  }
  // the arch: wedge stones around the top of the mouth
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 30);
      if (y > 30 || d < 13 || d > 26) continue;
      const a = Math.atan2(y + 0.5 - 30, x + 0.5 - 32);
      const seam = Math.abs(((a / Math.PI) * 7) % 1) < 0.08;
      g.set(x, y, seam ? P.rimDark : d > 24 ? P.rimLight : d < 15 ? P.rimDark : P.rim);
    }
  }
  // keystone with a rune of the Graine-Lumière
  g.rect(28, 2, 8, 11, P.rimLight);
  g.rect(29, 3, 6, 9, P.rim);
  // moss and lichen in the joints
  for (let i = 0; i < 14; i++) {
    const x = between(4, 59);
    const y = between(10, 74);
    if (g.alpha(x, y) && !inMouth(x, y)) g.set(x, y, i % 3 ? P.leafDark : P.lichen);
  }
  // a stone sill at the foot
  g.rect(16, 74, 32, 3, P.rimDark);
  g.rect(16, 74, 32, 1, P.rim);
  if (k) {
    // brambles of Mère Nature woven across the mouth
    for (let i = 0; i < 9; i++) {
      const y0 = 22 + i * 6;
      g.thick(19, y0 + between(-3, 3), 44, y0 + between(-6, 6), 0.8, P.leafDeep);
    }
    for (let i = 0; i < 26; i++) {
      const x = between(19, 44);
      const y = between(20, 72);
      if (inMouth(x, y)) g.set(x, y, i % 4 ? P.leafDark : P.error);
    }
  }
  return projectArch(g, k);
}

// The swirl inside an open Brèche (32x48, 4 frames), white so the game tints
// it with the territory's colour and adds it over the dark mouth.
export function riftSwirl(k) {
  const g = new Img(32, 48);
  const cx = 16;
  const cy = 26;
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 32; x++) {
      const offset = x + 0.5 - cx;
      const dx = offset / (13 * ARCH.width);
      const dy = (y + 0.5 - cy + offset * ARCH.slope) / (21 * ARCH.height);
      const d = Math.hypot(dx, dy);
      if (d > 1) continue;
      // two spiral arms (half-turn symmetric), an eighth of a turn per frame
      const a = Math.atan2(dy, dx) + d * 7 - (k * Math.PI) / 4;
      const arm = (Math.cos(a * 2) + 1) / 2;
      const glow = (1 - d) * 0.6 + arm * (1 - d * 0.7) * 0.6;
      const v = Math.round(Math.min(1, glow) * 4) / 4;
      if (v > 0) g.set(x, y, withAlpha(P.white, Math.round(v * 230)));
    }
  }
  return g;
}
