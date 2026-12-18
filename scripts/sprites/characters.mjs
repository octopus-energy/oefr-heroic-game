// Constantine, le Gardien aux huit bras (Apprenti look: blue overalls, sprout).

import { Img, P, sheet, withAlpha } from "./core.mjs";

function eye(g, x, y, look = 0) {
  g.ellipse(x, y, 3, 3.2, P.white);
  g.ellipse(x + 0.5 + look, y + 0.5, 2, 2.3, P.eye);
  g.set(x - 1 + look, y - 1, P.white);
}

function squintEye(g, x, y, dir) {
  // ">" or "<"
  const s = dir;
  g.set(x - s, y - 2, P.eye);
  g.set(x, y - 1, P.eye);
  g.set(x + s, y, P.eye);
  g.set(x, y + 1, P.eye);
  g.set(x - s, y + 2, P.eye);
}

function lanceGraines(g, dir, cx, cy, kick) {
  // Seed launcher: a wooden tube with a leaf band, held by one tentacle.
  if (dir === "down") {
    const x = cx + 6;
    const y0 = cy + 6 + kick;
    g.rect(x, y0, 3, 9, P.wood);
    g.rect(x, y0, 1, 9, P.woodLight);
    g.rect(x + 2, y0, 1, 9, P.woodDark);
    g.rect(x, y0 + 3, 3, 2, P.leaf);
    g.rect(x - 1, y0 + 8, 5, 2, P.leafDark);
    g.ellipse(cx + 7.5, cy + 6 + kick, 2.5, 2, P.pink); // gripping tentacle
    return { x: x + 1, y: y0 + 11 };
  }
  if (dir === "up") {
    const x = cx + 6;
    const y1 = cy - 3 - kick;
    g.rect(x, y1 - 9, 3, 9, P.wood);
    g.rect(x, y1 - 9, 1, 9, P.woodLight);
    g.rect(x + 2, y1 - 9, 1, 9, P.woodDark);
    g.rect(x, y1 - 5, 3, 2, P.leaf);
    g.rect(x - 1, y1 - 10, 5, 2, P.leafDark);
    g.ellipse(cx + 7.5, y1, 2.5, 2, P.pink);
    return { x: x + 1, y: y1 - 12 };
  }
  // side (facing right)
  const y = cy + 4;
  const x0 = cx + 5 + kick;
  g.rect(x0, y, 10, 3, P.wood);
  g.rect(x0, y, 10, 1, P.woodLight);
  g.rect(x0, y + 2, 10, 1, P.woodDark);
  g.rect(x0 + 4, y, 2, 3, P.leaf);
  g.rect(x0 + 9, y - 1, 2, 5, P.leafDark);
  g.ellipse(x0 + 1, y + 1.5, 2.2, 2.5, P.pink);
  return { x: x0 + 12, y: y + 1 };
}

function muzzleSpark(g, x, y) {
  g.set(x, y, P.sunLight);
  g.set(x - 1, y, P.leafLight);
  g.set(x + 1, y, P.leafLight);
  g.set(x, y - 1, P.leafLight);
  g.set(x, y + 1, P.leafLight);
}

function constantine(
  dir,
  { bob = 0, phase = 0, squash = 0, kick = null, flash = false, hurt = 0 } = {},
) {
  const g = new Img(32, 32);
  const cx = 16;
  const cy = 12 + bob + squash;
  const rx = 9.5 + squash * 0.5;
  const ry = 8.5 - squash * 0.5;

  // Tentacles (five visible, fanning out, wiggling with phase)
  for (const i of [0, 4, 1, 3, 2]) {
    const len = i === 2 ? 10 : i === 0 || i === 4 ? 8 : 9;
    const side = dir === "side" ? -1.2 : 0;
    const baseX = cx - 8 + i * 4 + (dir === "side" ? -1 : 0);
    for (let k = 0; k <= len; k++) {
      const t = k / len;
      const wig = Math.sin(phase * (Math.PI / 2) + i * 1.4) * 1.6 * t;
      const x = baseX + (i - 2) * 0.9 * t + wig + side * t * (i + 1) * 0.4;
      const w = k < len - 3 ? 3 : k < len - 1 ? 2 : 1;
      g.rect(Math.round(x - w / 2 + 0.5), cy + 4 + k - squash, w, 1, P.pink);
    }
  }

  g.ellipse(cx, cy, rx, ry, P.pink);
  g.shade(P.pink, P.pinkLight, P.pinkDark, 2);
  g.ellipse(cx - 4, cy - 4.5, 2.2, 1.4, P.pinkLight, "clip"); // gloss

  // Sprout: Mère Nature's mark
  const top = Math.floor(cy - ry);
  g.rect(cx, top - 2, 1, 3, P.leafDark);
  g.set(cx - 1, top - 3, P.leaf);
  g.set(cx - 2, top - 3, P.leafLight);
  g.set(cx - 2, top - 2, P.leaf);
  g.set(cx + 1, top - 2, P.leaf);
  g.set(cx + 2, top - 3, P.leafLight);

  // Apprentice overalls (Coral data colour)
  if (dir === "down") {
    g.rect(cx - 5, cy + 5, 10, 4, P.data);
    g.rect(cx - 5, cy + 5, 10, 1, P.dataLight);
    g.rect(cx - 5, cy + 8, 10, 1, P.dataDark);
    g.rect(cx - 2, cy + 6, 4, 2, P.dataDark); // pocket
    g.set(cx - 1, cy + 6, P.leaf); // seed peeking out
    g.set(cx - 5, cy + 5, P.sun);
    g.set(cx + 4, cy + 5, P.sun);
  } else if (dir === "up") {
    g.line(cx - 5, cy + 2, cx + 3, cy + 6, P.data);
    g.line(cx + 4, cy + 2, cx - 4, cy + 6, P.data);
    g.rect(cx - 5, cy + 6, 10, 3, P.data);
    g.rect(cx - 5, cy + 8, 10, 1, P.dataDark);
  } else {
    g.rect(cx - 2, cy + 5, 9, 4, P.data);
    g.rect(cx - 2, cy + 5, 9, 1, P.dataLight);
    g.rect(cx - 2, cy + 8, 9, 1, P.dataDark);
    g.set(cx + 6, cy + 5, P.sun);
  }

  // Face
  if (dir === "down") {
    if (hurt) {
      squintEye(g, cx - 4, cy + 0, 1);
      squintEye(g, cx + 3, cy + 0, -1);
      g.ellipse(cx, cy + 4, 1.5, 1.5, P.eye);
    } else {
      eye(g, cx - 4.5, cy + 0.5);
      eye(g, cx + 4.5, cy + 0.5);
      g.set(cx - 2, cy + 3, P.eye);
      g.set(cx + 1, cy + 3, P.eye);
      g.rect(cx - 1, cy + 4, 2, 1, P.eye);
    }
    g.rect(cx - 7, cy - 5, 2, 1, P.eye);
    g.rect(cx + 5, cy - 5, 2, 1, P.eye);
  } else if (dir === "side") {
    eye(g, cx + 1.5, cy + 0.5, 1);
    g.ellipse(cx + 7.2, cy + 0.5, 1.6, 3, P.white);
    g.ellipse(cx + 7.6, cy + 1, 1, 2.2, P.eye);
    g.rect(cx + 3, cy + 3, 2, 1, P.eye);
    g.set(cx + 2, cy + 2, P.eye);
    g.rect(cx - 1, cy - 5, 2, 1, P.eye);
    g.rect(cx + 6, cy - 5, 2, 1, P.eye);
  }

  let tip = null;
  if (kick !== null) tip = lanceGraines(g, dir, cx, cy, kick);

  g.outline(P.ink);
  if (flash && tip) muzzleSpark(g, tip.x, tip.y);
  if (hurt) {
    // white flash overlay for the hit frame
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++)
        if (g.alpha(x, y)) g.set(x, y, withAlpha(P.white, hurt === 1 ? 110 : 40));
  }
  return g;
}

export function constantineSheet() {
  const frames = [];
  const dirs = ["down", "up", "side"];
  // rows 0-2: idle (down, up, side)
  for (const d of dirs)
    for (const b of [0, 0, 1, 1]) frames.push(constantine(d, { bob: b, phase: b }));
  // rows 3-5: walk
  for (const d of dirs)
    for (let f = 0; f < 4; f++) frames.push(constantine(d, { bob: f % 2 ? -1 : 0, phase: f }));
  // rows 6-8: shoot (anticipation, fire, recoil, settle)
  const shoot = [
    { squash: 1, kick: -1 },
    { squash: 0, kick: 1, flash: true },
    { squash: -1, kick: -2 },
    { squash: 0, kick: 0 },
  ];
  for (const d of dirs) for (const s of shoot) frames.push(constantine(d, { ...s, phase: 1 }));
  // row 9: hurt
  frames.push(constantine("down", { hurt: 1, squash: 1 }));
  frames.push(constantine("down", { hurt: 2, bob: -1 }));
  frames.push(constantine("down", { hurt: 2 }));
  frames.push(constantine("down", {}));
  return sheet(frames, 4);
}
