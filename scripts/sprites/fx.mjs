// Particle textures, flames, the blob shadow and the contact-shadow gradient.

import { Img, P, withAlpha } from "./core.mjs";

// Torch flame: 16x16, 4 frames, drawn unlit and additive-ish
export function flame(k) {
  const g = new Img(16, 16);
  const sway = [0, 1, 0, -1][k];
  const h = [0, 1, -1, 0][k];
  g.ellipse(8 + sway * 0.5, 10, 4, 5 + h * 0.5, withAlpha(P.ember, 230));
  g.ellipse(8 + sway, 7 - h, 2.6, 4.5, P.sunDark);
  g.ellipse(8 + sway * 0.6, 9, 2.4, 3, P.sun);
  g.ellipse(8, 10, 1.4, 2, P.sunLight);
  g.set(8 + sway * 2, 2 - h, withAlpha(P.ember, 200));
  return g;
}

// Small particle and effect textures, 16x16
export function fxFrame(i) {
  const g = new Img(16, 16);
  const soft = (r, c, a = 255) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const t = Math.hypot(x + 0.5 - 8, y + 0.5 - 8) / r;
        if (t < 1) g.set(x, y, withAlpha(c, a * (1 - t) * (1 - t)));
      }
    }
  };
  switch (i) {
    case 0: // soft dot
      soft(7, P.white);
      break;
    case 1: // spark
      g.rect(7, 6, 2, 4, P.white);
      g.rect(6, 7, 4, 2, P.white);
      break;
    case 2: // dust mote
      g.rect(7, 7, 2, 2, withAlpha(P.white, 200));
      break;
    case 3: // smoke puff
      soft(7.5, P.smoke, 200);
      break;
    case 4: // tar droplet
      g.rect(7, 6, 2, 4, P.tar);
      g.set(7, 6, P.teal);
      break;
    case 5: // ripple
      g.ring(8, 8, 5, 1, withAlpha(P.white, 160));
      break;
    case 6: // leaf
      g.ellipse(8, 8, 3, 1.6, P.leaf);
      g.set(7, 7, P.leafLight);
      break;
    case 7: // petal
      g.ellipse(8, 8, 2, 1.3, P.primary);
      g.set(7, 8, P.pinkLight);
      break;
    case 8: // seed husk (the Lance-Graines' spent casing), horizontal
      g.rect(6, 7, 4, 2, P.woodLight);
      g.rect(6, 8, 4, 1, P.wood);
      g.set(9, 7, P.leaf);
      g.outline(P.ink);
      break;
    case 9: // seed husk, vertical
      g.rect(7, 6, 2, 4, P.woodLight);
      g.rect(8, 6, 1, 4, P.wood);
      g.set(7, 6, P.leaf);
      g.outline(P.ink);
      break;
    case 10: // ember
      g.rect(7, 7, 2, 2, P.ember);
      g.set(7, 7, P.emberLight);
      break;
    case 11: // bubble
      g.ring(8, 8, 2.5, 1, withAlpha(P.tarLight, 230));
      g.set(7, 6, P.teal);
      break;
    case 12: // twinkle
      g.rect(7, 4, 1, 7, withAlpha(P.white, 220));
      g.rect(4, 7, 7, 1, withAlpha(P.white, 220));
      g.set(7, 7, P.white);
      break;
    case 13: // gas puff
      soft(7.5, P.gas, 170);
      break;
  }
  return g;
}

// Soft blob shadow cast by every actor and prop (32x16)
export function blobShadow() {
  const g = new Img(32, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 32; x++) {
      const t = Math.hypot((x + 0.5 - 16) / 15, (y + 0.5 - 8) / 7);
      if (t < 1) g.set(x, y, withAlpha(P.ink, 190 * Math.min(1, (1 - t) * 1.8)));
    }
  }
  return g;
}

// Vertical shadow gradient for the floor at the foot of walls (8x32)
export function gradient() {
  const g = new Img(8, 32);
  for (let y = 0; y < 32; y++)
    g.rect(0, y, 8, 1, withAlpha(P.ink, 220 * Math.pow(1 - y / 32, 1.8)));
  return g;
}
