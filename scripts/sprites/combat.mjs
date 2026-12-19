// Shots, impacts, the purification flower and the pickups (Sève, Éclat purifié,
// and the three field bonuses).

import { Img, P, hex, withAlpha } from "./core.mjs";

// Lance-Graines: a green seed pod launcher
export function lanceIcon() {
  const g = new Img(16, 16);
  g.thick(4, 11, 11, 4, 1.6, P.leafDark);
  g.thick(4, 11, 10, 5, 0.8, P.leaf);
  g.disc(12, 4, 2.2, P.wood);
  g.set(12, 3, P.woodLight);
  g.disc(3.5, 11.5, 2, P.leafDeep);
  g.set(13, 7, P.leafLight);
  g.set(14, 9, P.leaf);
  g.outline(P.ink);
  return g;
}

// Villains are purified, not killed: sparkle burst, then a flower sprouts.
export function purify(k) {
  const g = new Img(32, 32);
  if (k <= 3) {
    const r = 3 + k * 3.5;
    const a = 255 - k * 45;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + k * 0.3;
      const x = 16 + Math.cos(ang) * r;
      const y = 18 + Math.sin(ang) * r * 0.8;
      g.set(x, y, withAlpha(i % 2 ? P.white : P.leafLight, a));
      g.set(x + 1, y, withAlpha(P.leaf, a * 0.6));
      g.set(x, y + 1, withAlpha(P.leaf, a * 0.6));
    }
    if (k < 2) g.disc(16, 18, 4 - k * 1.5, withAlpha(P.white, 220));
  }
  if (k >= 2) {
    const h = Math.min(6, (k - 1) * 2);
    g.rect(16, 26 - h, 1, h, P.leafDark);
    if (k >= 3) {
      g.set(15, 24, P.leaf);
      g.set(14, 23, P.leafLight);
      g.set(17, 23, P.leaf);
      g.set(18, 22, P.leafLight);
    }
    if (k >= 4) {
      const r = k >= 5 ? 2.6 : 1.6;
      const fy = 26 - h - 1;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        g.disc(16.5 + Math.cos(a) * r, fy + Math.sin(a) * r, 1.3, P.primary);
      }
      g.disc(16.5, fy, 1.2, P.sun);
    }
    g.outline(P.ink);
    if (k >= 6) {
      g.set(10, 14 + (k % 2), P.white);
      g.set(23, 12 - (k % 2), P.sunLight);
    }
  }
  return g;
}

export function seedShot(k) {
  // Lance-Graines seed, glowing like a tear (4 rotations)
  const g = new Img(16, 16);
  g.disc(8, 8, 5.5, withAlpha(P.leafLight, 60));
  g.disc(8, 8, 4, withAlpha(P.leafLight, 90));
  const shapes = [
    [3, 2],
    [2.6, 2.6],
    [2, 3],
    [2.6, 2.6],
  ];
  const [rx, ry] = shapes[k];
  g.ellipse(8, 8, rx, ry, P.leaf);
  g.ellipse(7.5, 7.5, rx - 1, ry - 1, P.leafLight);
  g.set(7, 6, P.white);
  if (k === 1) g.set(10, 10, P.leafDark);
  if (k === 3) g.set(5, 10, P.leafDark);
  return g;
}

export function oilShot(k) {
  const g = new Img(16, 16);
  g.ellipse(8, 8 + k * 0.5, 3 - k * 0.3, 3 + k * 0.3, P.tar);
  g.set(7, 6, P.teal);
  g.set(8, 6, P.primary);
  g.outline(P.ink);
  return g;
}

export function sootPuff(k) {
  const g = new Img(16, 16);
  g.disc(8, 8, 3 + k * 1.5, withAlpha(P.smoke, 200 - k * 70));
  g.disc(6, 7, 2 + k, withAlpha(P.coalLight, 200 - k * 70));
  return g;
}

export function seedImpact(k) {
  const g = new Img(16, 16);
  const r = 1 + k * 1.8;
  const a = 255 - k * 50;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const x = 8 + Math.cos(ang) * r;
    const y = 8 + Math.sin(ang) * r;
    g.set(x, y, withAlpha(i % 2 ? P.leaf : P.leafLight, a));
    if (k < 2) g.set(x + 1, y, withAlpha(P.leafDark, a));
  }
  if (k === 0) g.disc(8, 8, 2.5, P.white);
  if (k === 1) g.ring(8, 8, 3.5, 1, withAlpha(P.leafLight, 200));
  return g;
}

export function muzzle(k) {
  const g = new Img(16, 16);
  const r = [3, 5, 4][k];
  if (k < 2) g.disc(8, 8, r - 1, withAlpha(P.sunLight, 230));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + k;
    g.thick(
      8,
      8,
      8 + Math.cos(a) * r,
      8 + Math.sin(a) * r,
      0.6,
      withAlpha(P.leafLight, 230 - k * 60),
    );
  }
  if (k === 0) g.disc(8, 8, 1.5, P.white);
  return g;
}

export function pickup(kind, k) {
  const g = new Img(16, 16);
  const b = [0, -1, -1, 0][k];
  if (kind === "seve") {
    g.ellipse(8, 9 + b, 3.5, 4, P.sunDark);
    g.ellipse(8, 6 + b, 2, 3, P.sunDark);
    g.shade(P.sunDark, P.sun, hex("#B86A10"), 1);
    g.set(7, 7 + b, P.sunLight);
  } else if (kind === "eclat") {
    g.line(8, 3 + b, 11, 8 + b, P.lilac);
    for (let y = 0; y < 9; y++) {
      const w = y < 4 ? y : 8 - y;
      g.rect(8 - w, 3 + y + b, w * 2 + 1, 1, y < 4 ? P.white : P.lilac);
    }
    g.rect(8, 8 + b, 4, 4 - (k % 2), P.data, "clip");
  } else if (kind === "rosee") {
    // Rosée: heals
    g.disc(8, 10 + b, 3.5, P.water);
    g.rect(7, 4 + b, 2, 3, P.water);
    g.set(8, 3 + b, P.water);
    g.shade(P.water, P.waterLight, P.waterDark, 1);
    g.set(7, 8 + b, P.white);
  } else if (kind === "rayon") {
    // Rayon: double damage
    g.disc(8, 8 + b, 3, P.sun);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (k % 2) * 0.4;
      g.set(8 + Math.cos(a) * 5.5, 8 + b + Math.sin(a) * 5.5, P.sunDark);
    }
    g.set(7, 7 + b, P.sunLight);
  } else if (kind === "brise") {
    // Brise: speed
    const c = hex("#9FF2E4");
    g.line(3, 6 + b, 10, 6 + b, c);
    g.line(10, 6 + b, 12, 4 + b, c);
    g.line(4, 9 + b, 12, 9 + b, P.white);
    g.line(12, 9 + b, 13, 11 + b, P.white);
    g.line(3, 12 + b, 9, 12 + b, c);
  }
  g.outline(P.ink);
  // sparkle
  const sp = [
    [3, 3],
    [12, 2],
    [13, 12],
    [2, 11],
  ][k];
  g.set(sp[0], sp[1], P.white);
  return g;
}

// Mouse crosshair, centred on pixel (7, 7): four ticks around a pink seed-dot.
// Frame 1, while the trigger is held, draws the ticks in tighter and warmer.
export function crosshair(k) {
  const g = new Img(16, 16);
  const near = 3 - k; // gap between the centre and a tick
  const tick = k ? P.pinkLight : P.white;
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]) {
    for (let i = 0; i < 3; i++) g.set(7 + dx * (near + i), 7 + dy * (near + i), tick);
    // a darker inner end gives the ticks a little bevel, like the HUD pips
    g.set(7 + dx * near, 7 + dy * near, k ? P.primary : P.lilac);
  }
  g.set(7, 7, k ? P.sun : P.primary);
  return g.outline(P.ink);
}
