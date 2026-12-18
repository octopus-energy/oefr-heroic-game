// Icons of Constantine's eight arms (16x16), shown in the HUD tool bar.
// The territories draw the icons of the tools they unlock (tool-<id>), this
// module draws the two Constantine starts with, and the stand-in used until a
// territory draws its own.

import { Img, P } from "./core.mjs";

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

// Arrosoir de Pluie: a blue watering can, drops falling from the rose
export function arrosoirIcon() {
  const g = new Img(16, 16);
  g.rect(3, 7, 7, 6, P.water);
  g.rect(4, 6, 5, 1, P.waterLight);
  g.ring(6.5, 6, 2.5, 1, P.waterDark);
  g.thick(10, 10, 13, 6, 0.8, P.water);
  g.rect(12, 4, 2, 3, P.waterLight);
  g.shade(P.water, P.waterLight, P.waterDark, 1);
  g.set(13, 9, P.waterLight);
  g.set(14, 11, P.waterLight);
  g.outline(P.ink);
  return g;
}

// Stand-in: a coloured gem with the arm number, until the real icon is drawn
export function placeholderIcon(color) {
  const g = new Img(16, 16);
  g.disc(8, 8, 5.5, color);
  g.disc(7, 7, 2.5, P.white);
  g.outline(P.ink);
  return g;
}
