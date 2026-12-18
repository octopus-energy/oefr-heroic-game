// The Sanctuaire village in 3/4 view: l'Arbre-Mère, the gabled cottages, the
// Moulin-Chanteur, trees, the autotiled ground (paths, cobbles, tilled soil),
// post-and-rail fences, furniture and the hens. Light comes from the north-west.

import { Img, P, hex, rng, withAlpha } from "./core.mjs";

// Periodic hash in [0, 1): repeats every 32 px, so textures tile seamlessly
const hash = (x, y, s = 0) => {
  let h = ((x & 31) * 374761393 + (y & 31) * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// Darken the lower-right of every opaque pixel in a box, as if the sun stood
// north-west: a cheap volume on round masses (canopies, bushes, hay).
function volume(g, x0, y0, w, h, strength = 0.35) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (!g.alpha(x, y)) continue;
      const t = ((x - x0) / w + (y - y0) / h) / 2;
      g.mul(x, y, 1, 1, 1.12 - strength * t);
    }
  }
}

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

const GREEN = { deep: P.leafDeep, dark: P.leafDark, mid: P.leaf, light: P.leafLight };
const BLOSSOM = {
  deep: hex("#8E3F7E"),
  dark: hex("#C45FA8"),
  mid: hex("#EE8FCF"),
  light: hex("#FFD3F0"),
};

// A bushy canopy: a dark silhouette, then leaf bunches from top to bottom, so
// each lower bunch overlaps the one above and shows its lit top-left.
function canopy(g, r, blobs, pal, size = [3.5, 5.5]) {
  for (const [x, y, rr] of blobs) g.disc(x, y + 1.5, rr, pal.deep);
  const x0 = Math.min(...blobs.map(([x, , rr]) => x - rr));
  const x1 = Math.max(...blobs.map(([x, , rr]) => x + rr));
  const y0 = Math.min(...blobs.map(([, y, rr]) => y - rr));
  const y1 = Math.max(...blobs.map(([, y, rr]) => y + rr));
  const pts = [];
  for (let i = 0; i < 900 && pts.length < 140; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    if (blobs.some(([bx, by, rr]) => Math.hypot(x - bx, y - by) < rr - 2.5)) pts.push([x, y]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pts) {
    const s = size[0] + r() * (size[1] - size[0]);
    g.disc(x, y + 1, s, pal.dark);
    g.disc(x - 0.5, y - 0.3, s - 1.1, pal.mid);
    g.ellipse(x - s * 0.35, y - s * 0.45, s * 0.45, s * 0.3, pal.light);
  }
  volume(g, Math.floor(x0), Math.floor(y0), Math.ceil(x1 - x0), Math.ceil(y1 - y0), 0.42);
}

// A trunk with flared roots and bark lines, lit on its left
function trunk(g, cx, top, bottom, w) {
  g.rect(cx - w / 2, top, w, bottom - top, P.wood);
  g.thick(cx - w / 2, bottom - 4, cx - w / 2 - 6, bottom + 1, 2, P.wood);
  g.thick(cx + w / 2 - 1, bottom - 4, cx + w / 2 + 6, bottom + 1, 2, P.wood);
  g.thick(cx, bottom - 2, cx + 2, bottom + 2, 2, P.wood);
  for (let y = top; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      if (!g.is(x, y, P.wood)) continue;
      const t = (x - (cx - w / 2)) / w;
      if (t < 0.25) g.set(x, y, P.woodLight);
      else if (t > 0.7) g.set(x, y, P.woodDark);
    }
  }
  for (let y = top + 3; y < bottom - 2; y += 5)
    g.line(cx - 1 + (y % 3), y, cx + (y % 3), y + 3, P.woodDark);
}

// Village tree, 80x112: 0 oak, 1 apple tree, 2 cherry in blossom
export function tree(v) {
  const g = new Img(80, 112);
  const r = rng(v * 17 + 401);
  trunk(g, 40, 60, 104, 10);
  canopy(
    g,
    r,
    [
      [40, 36, 28],
      [18, 50, 16],
      [62, 50, 16],
      [28, 18, 16],
      [52, 18, 16],
      [40, 62, 14],
    ],
    v === 2 ? BLOSSOM : GREEN,
  );
  if (v === 1)
    for (let i = 0; i < 11; i++) {
      const x = 12 + r() * 56;
      const y = 12 + r() * 52;
      if (!g.alpha(Math.floor(x), Math.floor(y))) continue;
      g.disc(x, y, 1.6, P.error);
      g.set(x - 0.6, y - 0.6, P.pinkLight);
    }
  g.outline(P.ink);
  if (v === 2)
    for (let i = 0; i < 9; i++) g.set(12 + r() * 56, 98 + r() * 10, BLOSSOM.mid, "under");
  return g;
}

// L'Arbre-Mère, 128x176: frame 0 = Souche (stump, one green branch), frame 1 = Grand arbre
export function motherTree(stage) {
  const g = new Img(128, 176);
  const r = rng(stage + 99);
  const top = stage ? 70 : 118;
  // broad roots gripping the ground, then the trunk
  for (const [x1, y1] of [
    [30, 170],
    [46, 172],
    [84, 172],
    [100, 169],
  ])
    g.thick(64, 156, x1, y1, 3.2, P.wood);
  trunk(g, 64, top, 164, 26);
  // glowing heart hollow: Mère Nature
  g.ellipse(64, 144, 7, 10, P.woodDark);
  g.ellipse(64, 145, 4.6, 7.4, stage ? P.sun : withAlpha(P.sun, 140));
  g.ellipse(63, 142, 2, 3, stage ? P.sunLight : withAlpha(P.sunLight, 140));
  g.set(62, 140, P.white);
  if (stage === 0) {
    g.ellipse(64, 118, 13, 4, P.woodLight);
    g.ellipse(64, 118, 10, 2.6, P.dirtLight);
    for (let k = 0; k < 4; k++) g.ellipse(64, 118, 10 - k * 2.4, 2.6 - k * 0.6, P.dirtDark, "clip");
    g.ellipse(64, 118, 9, 2.2, P.dirtLight);
    // the last green branch
    g.thick(74, 122, 94, 96, 1.6, P.wood);
    g.thick(94, 96, 99, 84, 1, P.wood);
    canopy(
      g,
      r,
      [
        [96, 84, 8],
        [86, 98, 6],
      ],
      GREEN,
      [2.5, 3.5],
    );
  } else {
    // limbs reaching into the canopy
    g.thick(58, 84, 36, 62, 3, P.wood);
    g.thick(70, 84, 92, 60, 3, P.wood);
    canopy(
      g,
      r,
      [
        [64, 50, 40],
        [26, 66, 22],
        [102, 66, 22],
        [40, 24, 24],
        [88, 24, 24],
        [64, 14, 18],
        [64, 82, 20],
      ],
      GREEN,
      [4, 7],
    );
    // golden seeds of light hanging in the leaves
    for (let i = 0; i < 18; i++) {
      const x = 14 + r() * 100;
      const y = 10 + r() * 76;
      if (!g.alpha(Math.floor(x), Math.floor(y))) continue;
      g.disc(x, y, 1.8, P.sunDark);
      g.disc(x - 0.4, y - 0.4, 1.2, P.sun);
      g.set(x - 0.6, y - 0.8, P.sunLight);
    }
  }
  g.outline(P.ink);
  return g;
}

// ---------------------------------------------------------------------------
// Cottages, 112x128: a front gable in 3/4 view. The ridge runs away from the
// camera, so both roof planes show; the west one catches the sun.
// ---------------------------------------------------------------------------

const ROOFS = [
  { base: P.primary, light: P.pinkLight, dark: P.pinkDark },
  { base: P.data, light: P.dataLight, dark: P.dataDark },
  { base: hex("#3FA35A"), light: hex("#86D97E"), dark: hex("#23703E") },
];

// One roof plane: shingle courses run along the eave (parallel to the ridge),
// each course's lower edge in shadow. `side` -1 = west plane, 1 = east plane.
function roofPlane(g, roof, side, r) {
  const RIDGE = 56;
  const SPAN = 52;
  for (let i = 0; i < SPAN; i++) {
    const x = side < 0 ? RIDGE - 1 - i : RIDGE + i;
    const t = (i + 0.5) / SPAN;
    const yTop = 2 + 54 * t;
    const band = Math.floor(i / 6);
    const u = i % 6;
    for (let y = Math.round(yTop); y < Math.round(yTop + 30); y++) {
      const ly = (y - yTop + (band % 2) * 2.5) % 5;
      let c = roof.base;
      if (u === 5 || ly < 0.9) c = roof.dark;
      else if (u === 0) c = roof.light;
      g.set(x, y, c);
      if (c === roof.base && hash(x, y, 7) < 0.04) g.set(x, y, roof.dark);
    }
  }
  if (side > 0) g.mul(RIDGE, 0, SPAN, 90, 0.8);
  else g.mul(RIDGE - SPAN, 0, SPAN, 90, 1.06);
  // a few moss tufts on old shingles
  for (let k = 0; k < 3; k++) {
    const i = 8 + Math.floor(r() * 40);
    const x = side < 0 ? RIDGE - 1 - i : RIDGE + i;
    const y = 2 + 54 * (i / SPAN) + 6 + r() * 20;
    g.ellipse(x, y, 1.6, 1, P.leafDark, "clip");
  }
}

function window(g, x, y, shutter) {
  g.rect(x - 1, y - 1, 16, 14, P.woodDark);
  g.rect(x, y, 14, 12, P.sun);
  g.rect(x, y, 14, 5, P.sunLight);
  g.rect(x + 6, y, 2, 12, P.woodDark);
  g.rect(x, y + 5, 14, 1, P.woodDark);
  g.set(x + 2, y + 1, P.white);
  // shutters
  for (const sx of [x - 6, x + 15]) {
    g.rect(sx, y - 1, 5, 14, shutter);
    for (let k = 1; k < 13; k += 3) g.rect(sx, y + k, 5, 1, withAlpha(P.ink, 90));
  }
  // flower box
  g.rect(x - 2, y + 12, 18, 4, P.wood);
  g.rect(x - 2, y + 12, 18, 1, P.woodLight);
  for (let i = 0; i < 6; i++) {
    g.disc(x + i * 3, y + 11, 1.5, i % 2 ? P.leaf : [P.primary, P.white, P.sun][i % 3]);
  }
}

export function house(v) {
  const g = new Img(112, 128);
  const r = rng(v + 301);
  const roof = ROOFS[v];
  const timber = v !== 2;
  const wall = timber ? P.plaster : P.wood;
  const shutter = [P.leafDark, P.wood, P.dataDark][v];
  // facade and gable wall
  g.rect(14, 76, 84, 44, wall);
  g.poly(
    [
      [56, 33],
      [13, 77],
      [99, 77],
    ],
    wall,
  );
  if (timber) {
    for (const x of [14, 54, 94]) g.rect(x, 76, 4, 44, P.woodDark);
    g.rect(14, 76, 84, 3, P.woodDark);
    g.rect(14, 90, 84, 3, P.woodDark);
    g.rect(54, 38, 4, 40, P.woodDark);
    g.thick(56, 62, 34, 76, 1, P.woodDark);
    g.thick(56, 62, 78, 76, 1, P.woodDark);
    for (let i = 0; i < 60; i++) {
      const x = 15 + Math.floor(r() * 82);
      const y = 40 + Math.floor(r() * 78);
      if (g.is(x, y, P.plaster)) g.set(x, y, P.plasterDark);
    }
  } else {
    // vertical planks
    for (let x = 14; x < 99; x++) {
      for (let y = 34; y < 120; y++) {
        if (!g.is(x, y, P.wood)) continue;
        if ((x - 14) % 7 === 0) g.set(x, y, P.woodDark);
        else if ((x - 14) % 7 === 1) g.set(x, y, P.woodLight);
        else if (hash(x, y, 3) < 0.05) g.set(x, y, P.woodDark);
      }
    }
  }
  // round gable window
  g.disc(56, 56, 6, P.woodDark);
  g.disc(56, 56, 4.4, P.sun);
  g.rect(55, 52, 2, 9, P.woodDark);
  g.rect(52, 55, 9, 2, P.woodDark);
  g.set(54, 54, P.sunLight);
  // the eave throws a band of shadow on the top of the facade
  g.mul(14, 76, 84, 4, 0.72);
  window(g, 24, 94, shutter);
  window(g, 74, 94, shutter);
  // door, arched, with a step
  g.rect(48, 98, 16, 22, P.woodDark);
  g.ellipse(56, 98, 8, 4, P.woodDark);
  g.rect(50, 99, 12, 21, P.wood);
  g.ellipse(56, 99, 6, 3, P.wood);
  for (const x of [53, 56, 59]) g.rect(x, 97, 1, 23, P.woodDark);
  g.rect(50, 106, 12, 1, P.woodDark);
  g.disc(60, 110, 1, P.sun);
  g.rect(54, 101, 4, 3, P.sunLight);
  // stone foundation and doorstep
  for (let x = 12; x < 100; x += 6) {
    g.ellipse(x + 3, 121, 3.4, 2.4, r() < 0.5 ? P.rock : P.rockLight);
    g.set(x + 2, 120, P.plaster);
  }
  g.rect(44, 120, 24, 4, P.rockLight);
  g.rect(44, 123, 24, 1, P.rockDark);
  // roof: two planes, a ridge cap, barge boards along the gable
  roofPlane(g, roof, -1, r);
  roofPlane(g, roof, 1, r);
  // chimney of field stones on the east plane, behind the ridge
  g.rect(78, 6, 12, 26, P.rock);
  for (let y = 9; y < 32; y += 5) g.rect(78, y, 12, 1, P.rockDark);
  for (let y = 6; y < 32; y += 5) g.set(78 + ((y * 7) % 11), y + 2, P.rockDark);
  g.rect(78, 6, 3, 26, P.rockLight);
  g.rect(76, 3, 16, 4, P.rockDark);
  g.rect(76, 3, 16, 1, P.rockLight);
  g.rect(79, 4, 10, 2, P.ink);
  g.rect(54, 1, 4, 33, roof.dark);
  g.rect(55, 1, 1, 33, roof.light);
  for (const s of [-1, 1]) {
    g.thick(56, 32, 56 + s * 52, 86, 1.6, P.woodDark);
    g.thick(56, 31, 56 + s * 52, 85, 0.6, s < 0 ? P.woodLight : P.wood);
  }
  g.outline(P.ink);
  g.faceFrom = 78;
  return g;
}

// ---------------------------------------------------------------------------
// Moulin-Chanteur (wind turbine as a singing mill), 96x176, 4 frames rotation.
// The tallest building of the village: a stone tower with a wooden gallery,
// a shingled cap and four lattice sails.
// ---------------------------------------------------------------------------

// Half width of the mill tower at row y: it widens towards its foot
const half = (y) => 14 + ((y - 48) * 10) / 120;

export function windmill(k) {
  const g = new Img(96, 176);
  // tower of dressed stone
  for (let y = 48; y < 168; y++) {
    const hw = half(y);
    for (let x = Math.round(48 - hw); x < Math.round(48 + hw); x++) {
      const row = Math.floor((y - 48) / 8);
      const seam = (y - 48) % 8 === 0 || (x + row * 6) % 13 === 0;
      g.set(x, y, seam ? P.plasterDark : hash(x, y, 5) < 0.05 ? P.rockLight : P.plaster);
    }
  }
  // round tower: lit on the west, shaded on the east
  for (let y = 48; y < 168; y++) {
    const hw = half(y);
    for (let x = Math.round(48 - hw); x < Math.round(48 + hw); x++) {
      const t = (x - (48 - hw)) / (2 * hw);
      g.mul(x, y, 1, 1, 1.1 - 0.5 * t * t);
    }
  }
  // arched windows and door, glowing
  for (const [y, h] of [
    [70, 12],
    [112, 12],
  ]) {
    g.rect(44, y, 9, h, P.woodDark);
    g.ellipse(48.5, y, 4.5, 3, P.woodDark);
    g.rect(45, y + 1, 7, h - 1, P.sun);
    g.ellipse(48.5, y + 1, 3.5, 2, P.sun);
    g.rect(45, y + 1, 3, 3, P.sunLight);
  }
  g.rect(40, 146, 17, 22, P.woodDark);
  g.ellipse(48.5, 146, 8.5, 5, P.woodDark);
  g.rect(42, 147, 13, 21, P.wood);
  g.ellipse(48.5, 147, 6.5, 4, P.wood);
  for (const x of [45, 48, 51]) g.rect(x, 144, 1, 24, P.woodDark);
  g.disc(52, 158, 1, P.sun);
  g.rect(36, 166, 25, 3, P.rockLight);
  // wooden gallery around the tower: only its front half shows
  for (let y = 92; y < 106; y++) {
    for (let x = 14; x < 82; x++) {
      const dx = (x + 0.5 - 48) / 34;
      if (Math.abs(dx) > 1) continue;
      const front = 96 + 6 * Math.sqrt(1 - dx * dx);
      if (y >= front - 2 && y < front + 2) g.set(x, y, y < front ? P.woodLight : P.wood);
      else if (y >= front + 2 && y < front + 4) g.set(x, y, P.woodDark);
    }
  }
  for (let x = 16; x <= 80; x += 6) {
    const dx = (x + 0.5 - 48) / 34;
    const front = 96 + 6 * Math.sqrt(Math.max(0, 1 - dx * dx));
    g.rect(x, front - 9, 1, 8, P.woodDark);
  }
  for (let x = 14; x < 82; x++) {
    const dx = (x + 0.5 - 48) / 34;
    if (Math.abs(dx) > 1) continue;
    g.set(x, 96 + 6 * Math.sqrt(1 - dx * dx) - 9, P.wood);
  }
  // shingled cap, Coral primary
  for (let y = 22; y < 52; y++) {
    const hw = 3 + (y - 22) * 0.62;
    for (let x = Math.round(48 - hw); x < Math.round(48 + hw); x++) {
      const row = Math.floor((y - 22) / 4);
      const tab = (x + row * 2) % 5 === 0;
      let c = (y - 22) % 4 === 3 || tab ? P.pinkDark : P.primary;
      if ((y - 22) % 4 === 0 && !tab) c = P.pinkLight;
      g.set(x, y, c);
      const t = (x - (48 - hw)) / (2 * hw);
      g.mul(x, y, 1, 1, 1.12 - 0.45 * t);
    }
  }
  g.ellipse(48, 52, 23, 3.5, P.woodDark);
  g.ellipse(48, 51, 22, 2.5, P.wood);
  g.rect(47, 14, 2, 8, P.steelDark);
  g.disc(48, 13, 2.4, P.sun);
  g.set(47, 12, P.sunLight);
  // sails: a spar and a lattice of sailcloth, a sixteenth of a turn per frame
  const hub = [48, 46];
  for (let y = 0; y < 176; y++) {
    for (let x = 0; x < 96; x++) {
      const dx = x + 0.5 - hub[0];
      const dy = y + 0.5 - hub[1];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + (k / 4) * (Math.PI / 2) + 0.35;
        const along = dx * Math.cos(a) + dy * Math.sin(a);
        const across = -dx * Math.sin(a) + dy * Math.cos(a);
        if (along < 0 || along > 44) continue;
        if (Math.abs(across) < 1.3) g.set(x, y, P.woodDark);
        else if (along > 11 && across > 1.3 && across < 11) {
          const frame = across > 9.8 || across < 2.4 || (along - 11) % 5.5 < 1;
          g.set(x, y, frame ? P.wood : across < 6 ? P.white : P.lilac);
        }
      }
    }
  }
  g.disc(hub[0], hub[1], 4, P.woodDark);
  g.disc(hub[0], hub[1], 2.6, P.wood);
  g.disc(hub[0] - 0.5, hub[1] - 0.5, 1.2, P.sun);
  g.outline(P.ink);
  // musical note (it sings)
  const ny = 6 - (k % 2);
  g.rect(86, ny, 1, 6, P.primary);
  g.rect(84, ny + 5, 2, 2, P.primary);
  g.rect(87, ny, 3, 1, P.primary);
  return g;
}

// ---------------------------------------------------------------------------
// Ground overlays, autotiled on the grass: dirt paths, the cobbled plaza and
// tilled garden soil. Per kind: 16 frames (mask N=1 E=2 S=4 W=8, set when that
// neighbour is the same ground) then 4 inner-corner grass nubs (NE SE SW NW).
// Open sides get a ragged edge that matches from one tile to the next.
// ---------------------------------------------------------------------------

export const GROUNDS = ["path", "cobble", "soil"];

// Old field stones in staggered rows, sunk in packed earth
function cobbleTexture() {
  const g = new Img(32, 32).rect(0, 0, 32, 32, P.earth);
  const r = rng(6 * 977);
  for (let i = 0; i < 30; i++) g.set(r() * 32, r() * 32, r() < 0.5 ? P.dirtDark : P.rockDark);
  for (let row = 0; row < 4; row++) {
    const cy = row * 8 + 4;
    let x = row % 2 ? -3 : 1;
    while (x < 32) {
      const w = 6 + Math.floor(r() * 4);
      const tone = r();
      const base = tone < 0.3 ? P.rockLight : tone < 0.8 ? P.rock : hex("#9A8670");
      for (const ox of [0, -32, 32]) {
        const cx = x + w / 2 + ox;
        const ry = 2.9 + r() * 0.4;
        g.ellipse(cx, cy + 0.5, w / 2, ry, P.rockDark);
        g.ellipse(cx, cy - 0.2, w / 2 - 0.6, ry - 0.6, base);
        g.ellipse(cx - 1, cy - 1.4, w / 2 - 2, 1, P.rockLight);
        g.set(cx - w / 2 + 1.5, cy - 1.8, hex("#D8CBB4"));
      }
      x += w + 1;
    }
  }
  return g;
}

function dirtTexture() {
  const g = new Img(32, 32).rect(0, 0, 32, 32, P.dirt);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const h = hash(x, y, 11);
      if (h < 0.05) g.set(x, y, P.dirtDark);
      else if (h < 0.1) g.set(x, y, P.dirtLight);
    }
  for (const [x, y] of [
    [6, 9],
    [22, 5],
    [14, 22],
    [27, 26],
  ]) {
    g.ellipse(x, y, 1.6, 1.1, P.dirtLight);
    g.set(x, y + 1, P.dirtDark);
  }
  return g;
}

// Furrows across the bed: a lit ridge, then a shaded trough
function soilTexture() {
  const g = new Img(32, 32);
  const rows = [P.mudLight, P.mudLight, P.mud, P.mud, P.mud, P.earth, P.earth, P.mudDark];
  for (let y = 0; y < 32; y++) g.rect(0, y, 32, 1, rows[y % 8]);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) if (hash(x, y, 13) < 0.06) g.set(x, y, P.mudDark);
  return g;
}

const EDGE = { path: P.dirtDark, cobble: P.rockDark, soil: P.mudDark };

// How far the grass reaches in from an open side, periodic over a tile
const inset = (t, ph) =>
  3 +
  Math.round(
    Math.sin((t / 32) * Math.PI * 4 + ph) * 1.2 + Math.sin((t / 32) * Math.PI * 6 + ph * 2) * 0.8,
  );

function groundTile(tex, kind, mask) {
  const g = new Img(32, 32);
  const open = [!(mask & 1), !(mask & 2), !(mask & 4), !(mask & 8)];
  const R = 8;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      // signed distance into the ground from the nearest open edge
      let m = Infinity;
      if (open[0]) m = Math.min(m, y + 0.5 - inset(x, 1));
      if (open[2]) m = Math.min(m, 31.5 - y - inset(x, 2));
      if (open[3]) m = Math.min(m, x + 0.5 - inset(y, 3));
      if (open[1]) m = Math.min(m, 31.5 - x - inset(y, 4));
      // round the outer corners
      for (const [a, b, cx, cy] of [
        [0, 3, R + 3, R + 3],
        [0, 1, 29 - R, R + 3],
        [2, 1, 29 - R, 29 - R],
        [2, 3, R + 3, 29 - R],
      ]) {
        if (!open[a] || !open[b]) continue;
        const inX = cx < 16 ? x + 0.5 < cx : x + 0.5 > cx;
        const inY = cy < 16 ? y + 0.5 < cy : y + 0.5 > cy;
        if (inX && inY) m = Math.min(m, R - Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
      }
      if (m < -1.2) {
        if (m > -3.5 && hash(x, y, 17) < 0.18) g.set(x, y, P.grassLight);
        continue;
      }
      if (m < 0) g.set(x, y, P.grassDark);
      else if (m < 1.2) g.set(x, y, EDGE[kind]);
      else {
        const i = (y * 32 + x) * 4;
        g.set(x, y, [tex.d[i], tex.d[i + 1], tex.d[i + 2], 255]);
        // grass blades creeping over the edge
        if (m < 3 && hash(x, y, 19) < 0.12) g.set(x, y, P.grass);
      }
    }
  }
  return g;
}

// Grass filling the corner where two ground sides meet but the diagonal is lawn
function groundNub(kind, k) {
  const g = new Img(32, 32);
  const [cx, cy] = [
    [32, 0],
    [32, 32],
    [0, 32],
    [0, 0],
  ][k];
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - 4 - inset(x + y, k);
      if (d < 1) g.set(x, y, hash(x, y, 23) < 0.15 ? P.grassLight : P.grass);
      else if (d < 2.2) g.set(x, y, P.grassDark);
      else if (d < 3.4) g.set(x, y, EDGE[kind]);
    }
  return g;
}

export function groundFrames() {
  const textures = { path: dirtTexture(), cobble: cobbleTexture(), soil: soilTexture() };
  const frames = [];
  for (const kind of GROUNDS) {
    for (let m = 0; m < 16; m++) frames.push(groundTile(textures[kind], kind, m));
    for (let k = 0; k < 4; k++) frames.push(groundNub(kind, k));
  }
  return frames;
}

// ---------------------------------------------------------------------------
// Post-and-rail fence, 32x48, autotiled by mask (N=1 E=2 S=4 W=8). The post
// stands at the middle of its tile, its feet on row 42 of the frame.
// ---------------------------------------------------------------------------

export function fence(mask) {
  const g = new Img(32, 48);
  const rail = (x0, x1, y) => {
    g.rect(x0, y, x1 - x0, 3, P.wood);
    g.rect(x0, y, x1 - x0, 1, P.woodLight);
    g.rect(x0, y + 2, x1 - x0, 1, P.woodDark);
  };
  // a fence running north recedes: its rails close up into one board
  if (mask & 1) {
    g.rect(14, 0, 4, 28, P.wood);
    g.rect(14, 0, 1, 28, P.woodLight);
    g.rect(17, 0, 1, 28, P.woodDark);
  }
  for (const [bit, x0, x1] of [
    [8, 0, 15],
    [2, 17, 32],
  ])
    if (mask & bit) {
      rail(x0, x1, 25);
      rail(x0, x1, 33);
    }
  // the post, its top rounded and lit
  g.rect(13, 19, 6, 23, P.wood);
  g.rect(13, 19, 2, 23, P.woodLight);
  g.rect(17, 19, 2, 23, P.woodDark);
  g.ellipse(16, 19, 3, 1.6, P.woodLight);
  g.set(16, 26, P.woodDark);
  g.set(15, 34, P.woodDark);
  g.outline(P.ink);
  return g;
}

// ---------------------------------------------------------------------------
// Furniture, 32x48, feet on row 44: barrels, planters, crates, hay, mailbox,
// scarecrow, stump, bushes, garden crops, sacks, watering can.
// ---------------------------------------------------------------------------

function barrelBody(g, x0, y0, w, h) {
  g.rect(x0, y0, w, h, P.wood);
  for (let x = x0; x < x0 + w; x += 4) g.rect(x, y0, 1, h, P.woodDark);
  for (const y of [y0 + 3, y0 + h - 5]) {
    g.rect(x0 - 1, y, w + 2, 2, P.steelDark);
    g.rect(x0 - 1, y, w + 2, 1, P.steel);
  }
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0 - 1; x < x0 + w + 1; x++) {
      const t = (x - x0) / w;
      g.mul(x, y, 1, 1, 1.12 - 0.45 * t * t);
    }
}

function bloom(g, x, y, petal, heart = P.sun) {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    g.disc(x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.4, 1.2, petal);
  }
  g.set(x, y, heart);
}

export const FURNITURE = [
  "barrel",
  "planterPink",
  "planterBlue",
  "crates",
  "hay",
  "mailbox",
  "scarecrow",
  "stump",
  "berryBush",
  "cabbage",
  "pumpkin",
  "sprouts",
  "sacks",
  "wateringCan",
  "flowerBush",
  "logs",
];

export function furniture(name) {
  const g = new Img(32, 48);
  const r = rng(FURNITURE.indexOf(name) * 31 + 7);
  switch (name) {
    case "barrel":
      barrelBody(g, 9, 24, 14, 20);
      g.ellipse(16, 24, 7, 2.4, P.woodDark);
      g.ellipse(16, 24, 6, 1.6, hex("#2B6CB0"));
      g.set(14, 24, P.waterLight);
      break;
    case "planterPink":
    case "planterBlue": {
      barrelBody(g, 8, 32, 16, 12);
      g.ellipse(16, 32, 8, 2.4, P.earth);
      const petals =
        name === "planterPink" ? [P.primary, P.white, P.pinkLight] : [P.dataLight, P.sun, P.white];
      for (let i = 0; i < 9; i++) g.ellipse(8 + r() * 16, 22 + r() * 9, 2.6, 1.6, P.leaf);
      for (let i = 0; i < 9; i++) g.ellipse(8 + r() * 16, 24 + r() * 8, 2, 1.2, P.leafDark);
      for (let i = 0; i < 8; i++) bloom(g, 9 + r() * 14, 18 + r() * 11, petals[i % 3]);
      break;
    }
    case "crates":
      for (const [x, y, w, h] of [
        [3, 30, 16, 14],
        [16, 32, 13, 12],
        [8, 18, 14, 12],
      ]) {
        g.rect(x, y, w, h, P.wood);
        g.rect(x, y, w, 2, P.woodLight);
        g.rect(x, y + h - 1, w, 1, P.woodDark);
        g.rect(x, y, 1, h, P.woodLight);
        g.rect(x + w - 1, y, 1, h, P.woodDark);
        g.thick(x + 1, y + h - 2, x + w - 2, y + 2, 0.5, P.woodDark);
      }
      // apples spilling from the top crate
      for (let i = 0; i < 5; i++) g.disc(10 + i * 2.5, 18, 1.5, i % 2 ? P.error : P.sun);
      break;
    case "hay":
      g.rect(3, 26, 26, 18, P.wheat);
      g.ellipse(16, 26, 13, 3, P.wheatLight);
      for (let i = 0; i < 40; i++) {
        const x = 4 + r() * 24;
        const y = 27 + r() * 16;
        g.line(x, y, x + 1 + r() * 2, y - 1, r() < 0.5 ? P.wheatDark : P.wheatLight);
      }
      for (const x of [9, 22]) g.rect(x, 24, 2, 20, P.woodDark);
      volume(g, 3, 23, 26, 21, 0.3);
      for (let i = 0; i < 6; i++) g.line(4 + r() * 24, 44, 5 + r() * 24, 41, P.wheatDark);
      break;
    case "mailbox":
      g.rect(15, 26, 3, 18, P.woodDark);
      g.rect(15, 26, 1, 18, P.wood);
      g.rect(8, 16, 17, 11, P.dataDark);
      g.ellipse(16.5, 16, 8.5, 4, P.data);
      g.rect(8, 16, 17, 1, P.dataLight);
      g.rect(8, 22, 3, 4, P.ink);
      g.rect(23, 10, 2, 10, P.steelDark);
      g.rect(23, 10, 5, 4, P.error);
      // a letter waiting
      g.rect(10, 21, 6, 4, P.white);
      g.line(10, 21, 13, 23, P.lilac);
      g.line(15, 21, 13, 23, P.lilac);
      break;
    case "scarecrow":
      g.rect(15, 16, 2, 28, P.woodDark);
      g.rect(5, 20, 22, 2, P.woodDark);
      // shirt and patched trousers
      g.rect(10, 19, 12, 11, P.data);
      g.rect(5, 19, 6, 4, P.data);
      g.rect(21, 19, 6, 4, P.data);
      g.rect(14, 23, 3, 3, P.sun);
      g.rect(11, 29, 10, 6, P.wood);
      g.rect(3, 22, 3, 3, P.wheat);
      g.rect(26, 22, 3, 3, P.wheat);
      // sack head and straw hat
      g.disc(16, 13, 5, P.plaster);
      g.set(14, 13, P.ink);
      g.set(18, 13, P.ink);
      g.line(14, 16, 18, 16, P.woodDark);
      g.ellipse(16, 9, 9, 2.4, P.wheat);
      g.ellipse(16, 6, 5, 3.4, P.wheat);
      g.rect(11, 8, 10, 1, P.error);
      g.shade(P.data, P.dataLight, P.dataDark, 1);
      // a crow resting on the arm, friend of the garden
      g.disc(25, 18, 2, P.ink);
      g.set(27, 18, P.sun);
      break;
    case "stump":
      g.rect(7, 32, 18, 12, P.wood);
      g.thick(7, 42, 3, 44, 1.4, P.wood);
      g.thick(24, 42, 29, 44, 1.4, P.wood);
      g.shade(P.wood, P.woodLight, P.woodDark, 1);
      g.ellipse(16, 32, 9, 3.4, P.woodLight);
      g.ring(16, 32, 5, 1, P.wood);
      g.set(16, 32, P.woodDark);
      // an axe left in the block
      g.thick(19, 31, 26, 20, 0.7, P.woodDark);
      g.poly(
        [
          [16, 31],
          [21, 27],
          [23, 32],
        ],
        P.steelLight,
      );
      break;
    case "berryBush":
    case "flowerBush": {
      const pal =
        name === "berryBush"
          ? GREEN
          : { deep: P.leafDeep, dark: P.leafDark, mid: P.leaf, light: P.leafLight };
      canopy(
        g,
        r,
        [
          [16, 34, 11],
          [9, 38, 7],
          [23, 38, 7],
          [16, 27, 8],
        ],
        pal,
        [2.5, 4],
      );
      for (let i = 0; i < 9; i++) {
        const x = 7 + r() * 18;
        const y = 22 + r() * 18;
        if (!g.alpha(Math.floor(x), Math.floor(y))) continue;
        if (name === "berryBush") {
          g.disc(x, y, 1.2, P.dataDark);
          g.set(x - 0.5, y - 0.5, P.dataLight);
        } else bloom(g, x, y, i % 2 ? P.lilac : P.white, P.pinkLight);
      }
      break;
    }
    case "cabbage":
      g.ellipse(16, 40, 9, 4, P.leafDark);
      for (const [x, y] of [
        [10, 38],
        [22, 38],
        [16, 41],
      ])
        g.ellipse(x, y, 5, 3, P.leaf);
      g.disc(16, 36, 5, hex("#B7E68A"));
      g.disc(15, 35, 3, hex("#DDF7B2"));
      g.line(16, 33, 16, 39, P.leaf);
      break;
    case "pumpkin":
      g.thick(4, 42, 28, 40, 0.8, P.leafDark);
      g.ellipse(8, 40, 4, 2, P.leaf);
      g.ellipse(25, 38, 4, 2, P.leaf);
      g.ellipse(16, 38, 9, 6, P.sunDark);
      for (const x of [11, 16, 21]) g.ellipse(x, 38, 2.4, 5.6, hex("#F7B03C"));
      g.ellipse(14, 35, 2, 1.4, P.sunLight);
      g.rect(15, 30, 2, 3, P.woodDark);
      volume(g, 7, 32, 18, 12, 0.3);
      break;
    case "sprouts":
      for (const x of [8, 16, 24]) {
        g.line(x, 44, x - 3, 34, P.leafDark);
        g.line(x, 44, x, 31, P.leaf);
        g.line(x, 44, x + 3, 35, P.leafDark);
        g.set(x, 31, P.leafLight);
        g.ellipse(x, 44, 2, 1, P.sunDark);
      }
      break;
    case "sacks":
      for (const [x, y] of [
        [10, 34],
        [22, 35],
        [16, 26],
      ]) {
        g.ellipse(x, y, 7, 8, P.plasterDark);
        g.ellipse(x - 1, y - 1, 5.5, 6.5, P.plaster);
        g.rect(x - 2, y - 9, 4, 2, P.woodDark);
      }
      g.rect(12, 33, 6, 1, P.wheatDark);
      g.ellipse(16, 18, 3, 1.6, P.wheat);
      break;
    case "wateringCan":
      g.ellipse(13, 36, 8, 7, P.steel);
      g.rect(5, 36, 16, 8, P.steel);
      g.shade(P.steel, P.steelLight, P.steelDark, 1);
      g.thick(20, 38, 28, 30, 1.2, P.steelDark);
      g.ellipse(28, 29, 2, 1.4, P.steelDark);
      g.ring(13, 30, 5, 1.2, P.steelDark);
      g.rect(7, 40, 12, 1, withAlpha(P.ink, 90));
      break;
    case "logs":
      for (const [x, y] of [
        [9, 38],
        [22, 38],
        [15.5, 29],
      ]) {
        g.disc(x, y, 6.5, P.woodDark);
        g.disc(x, y, 5.5, P.woodLight);
        g.ring(x, y, 3.5, 1, P.wood);
        g.set(x, y, P.wood);
      }
      break;
    default:
      throw new Error(`unknown furniture ${name}`);
  }
  g.outline(P.ink);
  return g;
}

// ---------------------------------------------------------------------------
// Large furniture, 64x80, feet on row 74: the well, a woodshed, a bench, two
// market stalls, the hen house and a hay cart.
// ---------------------------------------------------------------------------

export const BIG_FURNITURE = [
  "well",
  "woodshed",
  "bench",
  "stallCoral",
  "stallData",
  "coop",
  "cart",
];

// Striped awning seen from above and in front
function awning(g, y0, colour, dark) {
  for (let y = y0; y < y0 + 14; y++)
    for (let x = 4; x < 60; x++) {
      const stripe = Math.floor((x - 4) / 7) % 2 === 0;
      g.set(x, y, stripe ? colour : P.white);
    }
  g.mul(4, y0, 56, 3, 1.1);
  // scalloped front edge
  for (let x = 4; x < 60; x++) {
    const stripe = Math.floor((x - 4) / 7) % 2 === 0;
    const k = (x - 4) % 7;
    const h = 3 - Math.abs(k - 3) * 0.6;
    for (let j = 0; j < h; j++) g.set(x, y0 + 14 + j, stripe ? dark : P.lilac);
  }
}

export function bigFurniture(name) {
  const g = new Img(64, 80);
  const r = rng(BIG_FURNITURE.indexOf(name) * 53 + 11);
  switch (name) {
    case "well": {
      // posts and the little roof
      for (const x of [14, 47]) {
        g.rect(x, 22, 4, 36, P.woodDark);
        g.rect(x, 22, 1, 36, P.wood);
      }
      g.thick(16, 34, 48, 34, 1, P.woodDark);
      g.line(32, 34, 32, 50, P.woodDark);
      g.rect(28, 48, 8, 7, P.wood);
      g.rect(28, 48, 8, 1, P.woodLight);
      g.rect(28, 51, 8, 1, P.steelDark);
      g.poly(
        [
          [32, 6],
          [6, 26],
          [58, 26],
        ],
        P.primary,
      );
      for (let y = 8; y < 26; y += 4) g.rect(6, y, 52, 1, P.pinkDark, "clip");
      g.mul(32, 0, 32, 30, 0.82);
      g.thick(32, 6, 6, 26, 0.8, P.woodDark);
      g.thick(32, 6, 58, 26, 0.8, P.woodDark);
      // stone ring with dark water inside
      g.ellipse(32, 62, 22, 8, P.rock);
      g.rect(10, 62, 44, 12, P.rock);
      g.ellipse(32, 74, 22, 5, P.rock);
      for (let y = 62; y < 78; y += 4)
        for (let x = 10 + ((y / 4) % 2) * 3; x < 54; x += 6) g.rect(x, y, 1, 4, P.rockDark, "clip");
      for (let y = 64; y < 78; y += 4) g.rect(10, y, 44, 1, P.rockDark, "clip");
      g.ellipse(32, 61, 18, 5.5, P.rockLight);
      g.ellipse(32, 61, 15, 4, P.waterDark);
      g.ellipse(30, 60, 5, 1.2, P.water);
      volume(g, 10, 56, 44, 22, 0.3);
      // the bucket hangs above the water, in front of the far rim
      g.rect(28, 48, 8, 7, P.wood);
      g.rect(28, 48, 8, 1, P.woodLight);
      g.ellipse(18, 70, 3, 1.4, P.leafDark);
      break;
    }
    case "woodshed": {
      // a lean-to roof over stacked logs
      g.poly(
        [
          [2, 16],
          [62, 16],
          [62, 30],
          [2, 30],
        ],
        P.woodDark,
      );
      for (let x = 2; x < 62; x += 5) g.rect(x, 16, 4, 14, P.wood);
      for (let x = 2; x < 62; x += 5) g.rect(x, 16, 4, 1, P.woodLight);
      g.mul(2, 26, 60, 4, 0.75);
      for (const x of [4, 57]) g.rect(x, 30, 3, 44, P.woodDark);
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 6; i++) {
          const x = 11 + i * 8.4 + (row % 2) * 4;
          const y = 68 - row * 9;
          if (x > 54) continue;
          g.disc(x, y, 4.6, P.woodDark);
          g.disc(x, y, 3.8, r() < 0.5 ? P.woodLight : P.dirtLight);
          g.ring(x, y, 2.4, 0.8, P.wood);
        }
      }
      g.rect(30, 74, 4, 2, P.woodDark);
      break;
    }
    case "bench":
      // backrest, seat and legs: a bench facing the camera
      for (const x of [8, 53]) g.rect(x, 50, 3, 24, P.woodDark);
      for (const y of [46, 53]) {
        g.rect(6, y, 52, 5, P.wood);
        g.rect(6, y, 52, 1, P.woodLight);
        g.rect(6, y + 4, 52, 1, P.woodDark);
      }
      g.rect(5, 62, 54, 6, P.woodLight);
      g.rect(5, 66, 54, 2, P.wood);
      g.rect(5, 68, 54, 1, P.woodDark);
      for (const x of [10, 50]) g.rect(x, 68, 3, 6, P.woodDark);
      break;
    case "stallCoral":
    case "stallData": {
      const [c, dark] = name === "stallCoral" ? [P.primary, P.pinkDark] : [P.data, P.dataDark];
      for (const x of [6, 55]) g.rect(x, 24, 3, 50, P.woodDark);
      awning(g, 12, c, dark);
      // counter with baskets of produce
      g.rect(4, 52, 56, 22, P.wood);
      g.rect(4, 52, 56, 3, P.woodLight);
      for (let x = 4; x < 60; x += 7) g.rect(x, 56, 1, 18, P.woodDark);
      g.rect(4, 73, 56, 1, P.woodDark);
      const produce =
        name === "stallCoral"
          ? [P.error, P.sun, P.leaf, P.sunDark]
          : [P.dataLight, P.wheat, P.leafLight, P.primary];
      for (let i = 0; i < 4; i++) {
        const bx = 12 + i * 13;
        g.ellipse(bx, 52, 6, 3, P.woodDark);
        for (let k = 0; k < 6; k++) g.disc(bx - 4 + r() * 8, 48 + r() * 3, 1.8, produce[i]);
      }
      // a little sign
      g.rect(24, 60, 16, 7, P.plaster);
      g.rect(27, 62, 10, 1, P.woodDark);
      g.rect(27, 64, 7, 1, P.woodDark);
      break;
    }
    case "coop": {
      // wooden hen house on stilts, a ramp down to the yard
      g.poly(
        [
          [32, 6],
          [4, 28],
          [60, 28],
        ],
        P.wheat,
      );
      for (let y = 9; y < 28; y += 3) g.rect(4, y, 56, 1, P.wheatDark, "clip");
      g.mul(32, 0, 32, 30, 0.8);
      g.thick(32, 6, 4, 28, 0.8, P.woodDark);
      g.thick(32, 6, 60, 28, 0.8, P.woodDark);
      g.rect(8, 28, 48, 28, P.error);
      for (let x = 8; x < 56; x += 6) g.rect(x, 28, 1, 28, hex("#C42E52"));
      g.rect(8, 28, 48, 3, hex("#A0263F"));
      g.rect(24, 38, 14, 18, P.ink);
      g.ellipse(31, 38, 7, 4, P.ink);
      g.rect(10, 36, 9, 7, P.woodDark);
      g.rect(11, 37, 7, 5, P.sun);
      for (const x of [10, 52]) g.rect(x, 56, 3, 18, P.woodDark);
      g.thick(31, 56, 44, 74, 2, P.wood);
      for (let t = 0; t < 1; t += 0.2) g.set(32 + t * 12, 58 + t * 16, P.woodDark);
      g.ellipse(18, 66, 6, 2, P.wheatLight);
      g.ellipse(18, 65, 3, 1, P.wheat);
      g.disc(17, 64, 1.2, P.white);
      break;
    }
    case "cart":
      g.rect(6, 44, 52, 16, P.wood);
      g.rect(6, 44, 52, 2, P.woodLight);
      for (let x = 6; x < 58; x += 8) g.rect(x, 46, 1, 14, P.woodDark);
      // hay heaped in the cart
      g.ellipse(32, 42, 24, 9, P.wheat);
      for (let i = 0; i < 40; i++) {
        const x = 10 + r() * 44;
        const y = 34 + r() * 10;
        if (g.is(Math.floor(x), Math.floor(y), P.wheat))
          g.line(x, y, x + 2, y - 1, r() < 0.5 ? P.wheatLight : P.wheatDark);
      }
      for (const x of [16, 48]) {
        g.disc(x, 64, 9, P.woodDark);
        g.disc(x, 64, 7, P.wood);
        g.disc(x, 64, 2, P.woodDark);
        for (let a = 0; a < 6; a++)
          g.line(x, 64, x + Math.cos(a) * 6.5, 64 + Math.sin(a) * 6.5, P.woodDark);
      }
      g.thick(58, 54, 63, 70, 1, P.woodDark);
      break;
    default:
      throw new Error(`unknown furniture ${name}`);
  }
  g.outline(P.ink);
  return g;
}

// Hen, 16x16: two walking frames, two pecking frames
export function hen(k) {
  const g = new Img(16, 16);
  const peck = k >= 2;
  const step = k % 2;
  g.ellipse(8, 9, 5, 3.6, P.white);
  g.ellipse(4, 7, 2, 2.6, P.white); // tail
  g.ellipse(9, 10, 3, 1.6, P.lilac); // wing
  const [hx, hy] = peck ? [12, 10 + step] : [12, 5];
  g.disc(hx, hy, 2.4, P.white);
  g.set(hx, hy - 3, P.error);
  g.set(hx - 1, hy - 3, P.error);
  g.set(hx + 1, hy + 1, P.error);
  g.set(hx + 2, hy, P.sun);
  g.set(hx + 3, hy, P.sunDark);
  g.set(hx, hy - 1, P.ink);
  if (peck) g.ellipse(10, 7, 2, 2, P.white);
  g.line(7, 12, 7 - step, 14, P.sunDark);
  g.line(9, 12, 9 + step, 14, P.sunDark);
  g.outline(P.ink);
  return g;
}
