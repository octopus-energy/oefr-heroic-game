// Les armées fossiles, their projectiles' residues (mud, tar) and Mazoutor.

import { Img, P, rng, withAlpha } from "./core.mjs";

// A lump of oily mud, shaded, with a tar fleck
function mudBall(g, x, y, r) {
  g.disc(x, y, r, P.mudDark);
  g.disc(x - 0.5, y - 0.5, r - 0.6, P.mud);
  g.set(x - 1, y - 1, P.mudLight);
  g.set(x + 0.5, y + 0.3, P.tar);
}

// Pétrole: les Visqueux, living tar puddles.
// throwK = -1: move frame f. throwK 0-3: throw (scoop, wind-up, release, recover).
export function visqueux(f, throwK = -1) {
  const g = new Img(32, 32);
  const throwing = throwK >= 0;
  const sq = throwing ? [1, -1, 0, 1][throwK] : [0, 1, 0, -1][f];
  g.ellipse(16, 24, 11 + sq, 4.5 - sq * 0.5, P.tar);
  g.ellipse(16, 19 + sq * 0.6, 7.5 - sq * 0.5, 6.5 - sq, P.tar);
  // drips
  g.rect(8 - sq, 25, 2, 2 + (f % 2), P.tar);
  g.rect(23 + sq, 25, 2, 2 + ((f + 1) % 2), P.tar);
  // throwing pseudopod (faces right, the sprite is flipped for left)
  if (throwing) {
    const [x0, y0, x1, y1] = [
      [21, 20, 25, 23],
      [18, 15, 12, 7],
      [21, 17, 28, 13],
      [21, 20, 26, 23],
    ][throwK];
    g.thick(x0, y0 + sq * 0.6, x1, y1, throwK === 3 ? 1 : 1.4, P.tar);
  }
  g.shade(P.tar, P.tarLight, P.tarDark, 1);
  // oil-slick sheen
  const top = 13 + sq;
  g.set(11, top + 3, P.primary);
  g.set(12, top + 2, P.primary);
  g.set(13, top + 1, P.data);
  g.set(14, top + 1, P.teal);
  g.set(6 - sq, 23, P.data);
  g.set(7 - sq, 22, P.teal);
  // angry eyes
  const ey = 19 + sq;
  g.ellipse(13, ey, 2.2, 2.4, P.white);
  g.ellipse(19, ey, 2.2, 2.4, P.white);
  g.rect(13, ey, 1, 1, P.error);
  g.rect(19, ey, 1, 1, P.error);
  g.line(10, ey - 3, 14, ey - 1, P.tarDark);
  g.line(22, ey - 3, 18, ey - 1, P.tarDark);
  if (throwK === 2) {
    // shouting as it lets go
    g.ellipse(16, ey + 4.5, 2, 1.6, P.tarDark);
    g.set(16, ey + 3, P.white);
  } else {
    // grumpy mouth with a tooth
    g.rect(14, ey + 4, 4, 1, P.tarDark);
    g.set(15, ey + 3, P.tarDark);
    g.set(16, ey + 5, P.white);
  }
  if (throwK === 0) mudBall(g, 26, 22, 2.5);
  if (throwK === 1) mudBall(g, 11, 5, 3);
  g.outline(P.ink);
  if (throwK === 2) {
    // mud spray left behind by the release
    g.set(30, 11, P.mud);
    g.set(29, 9, P.mudLight);
    g.set(31, 13, P.mudDark);
  }
  return g;
}

// Thrown mud glob, 16x16, 2 wobble frames
export function mudGlob(k) {
  const g = new Img(16, 16);
  if (k === 0) mudBall(g, 8, 8, 3.4);
  else {
    g.ellipse(8, 8.5, 3.9, 2.9, P.mudDark);
    g.ellipse(7.5, 8, 3.3, 2.3, P.mud);
    g.set(6, 7, P.mudLight);
    g.set(9, 8, P.tar);
  }
  g.set(k ? 3 : 4, k ? 9 : 10, P.mud); // trailing drip
  g.outline(P.ink);
  g.set(7, 6, P.teal); // oil sheen
  return g;
}

// Mud landing splash, 32x32, 4 frames
export function mudSplat(k) {
  const g = new Img(32, 32);
  const r = 3 + k * 3.2;
  const a = 255 - k * 50;
  g.ellipse(16, 18, 4 + k * 2.2, 2 + k * 0.8, withAlpha(P.mudDark, 255 - k * 30));
  if (k < 3) g.ellipse(15.5, 17.5, 3 + k * 2, 1.4 + k * 0.6, P.mud);
  for (let i = 0; i < 7; i++) {
    // droplets thrown up and out
    const ang = Math.PI + (i / 6) * Math.PI + (i % 2 ? 0.15 : -0.1);
    const x = 16 + Math.cos(ang) * r * 1.2;
    const y = 17 + Math.sin(ang) * r * 0.9 + k * k * 0.6;
    g.disc(x, y, Math.max(0.6, 1.8 - k * 0.35), withAlpha(i % 3 ? P.mud : P.mudLight, a));
  }
  if (k === 0) g.disc(16, 16, 2.5, P.mudLight);
  if (k < 2) g.outline(P.ink);
  return g;
}

// Sticky mud puddle left on the floor, 32x16: slows Constantine down
export function mudPuddle() {
  const g = new Img(32, 16);
  const r = rng(13);
  g.ellipse(16, 8, 13.5, 5.5, withAlpha(P.mudDark, 235));
  g.ellipse(15, 7.5, 11.5, 4.2, withAlpha(P.mud, 235));
  for (let k = 0; k < 4; k++) g.disc(6 + r() * 20, 5 + r() * 5, 1.2 + r() * 1.3, P.mudLight);
  // pebbles and a bubble
  g.set(9, 9, P.mudDark);
  g.set(21, 6, P.mudDark);
  g.ring(19, 9, 1.6, 0.8, P.mudLight);
  g.line(10, 6, 13, 5, withAlpha(P.teal, 180));
  g.line(14, 5, 16, 5, withAlpha(P.primary, 150));
  return g;
}

export function tarTrail() {
  const g = new Img(32, 16);
  const r = rng(7);
  g.ellipse(16, 8, 13, 4.5, withAlpha(P.tar, 220));
  for (let k = 0; k < 4; k++) g.disc(5 + r() * 22, 5 + r() * 6, 2 + r() * 2, withAlpha(P.tar, 220));
  g.line(8, 6, 13, 5, withAlpha(P.data, 200));
  g.line(14, 5, 17, 5, withAlpha(P.teal, 200));
  g.line(18, 10, 22, 10, withAlpha(P.primary, 160));
  return g;
}

// Mazoutor, le Troll du Pétrole: huge, slow, sticky, vain (gold crown)
export function mazoutor(f) {
  const g = new Img(64, 64);
  const b = f ? -1 : 0;
  g.ellipse(32, 42, 23, 17, P.tar);
  g.ellipse(32, 24 + b, 15, 12, P.tar);
  g.ellipse(9, 42 + b, 6, 10, P.tar);
  g.ellipse(55, 42 - b, 6, 10, P.tar);
  g.rect(18, 54, 8, 6, P.tar);
  g.rect(38, 54, 8, 6, P.tar);
  for (const x of [14, 22, 41, 50]) g.rect(x, 55, 2, 3 + ((x + f) % 3), P.tar);
  g.shade(P.tar, P.tarLight, P.tarDark, 2);
  // belly sheen
  g.line(20, 38, 26, 34, P.primary);
  g.line(27, 34, 31, 33, P.data);
  g.line(32, 33, 35, 33, P.teal);
  // crown
  const cy = 11 + b;
  g.rect(22, cy, 20, 4, P.sun);
  for (const x of [22, 28, 34, 40]) g.rect(x, cy - 3, 2, 3, P.sun);
  g.rect(22, cy + 3, 20, 1, P.sunDark);
  g.disc(32, cy + 1.5, 1.5, P.error);
  g.set(24, cy + 1, P.sunLight);
  // face
  g.ellipse(25, 22 + b, 3, 2.5, P.sun);
  g.ellipse(39, 22 + b, 3, 2.5, P.sun);
  g.rect(25, 22 + b, 2, 2, P.error);
  g.rect(38, 22 + b, 2, 2, P.error);
  g.line(20, 17 + b, 28, 20 + b, P.tarDark);
  g.line(44, 17 + b, 36, 20 + b, P.tarDark);
  const mh = f ? 6 : 5;
  g.rect(23, 28 + b, 18, mh, P.tarDark);
  for (let x = 24; x < 40; x += 3) g.rect(x, 28 + b, 2, 2, P.white);
  g.rect(28, 28 + b + mh - 2, 8, 2, P.error);
  g.outline(P.ink);
  return g;
}
