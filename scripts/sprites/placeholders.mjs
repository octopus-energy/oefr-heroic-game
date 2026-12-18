// Stand-in art for slots a territory has not drawn yet. Each territory replaces
// its own; this module goes once nothing imports it.

import { Img, P, sheet } from "./core.mjs";

// A round critter, 2 frames (idle, step), 24x24
export function placeholderCompanion(color) {
  const frames = [0, 1].map((k) => {
    const g = new Img(24, 24);
    g.ellipse(12, 15 - k, 7, 6, color);
    g.disc(9, 13 - k, 1.2, P.ink);
    g.disc(15, 13 - k, 1.2, P.ink);
    g.rect(8, 20, 2, 2 + k, color);
    g.rect(14, 20, 2, 3 - k, color);
    g.outline(P.ink);
    return g;
  });
  return sheet(frames, 2);
}
