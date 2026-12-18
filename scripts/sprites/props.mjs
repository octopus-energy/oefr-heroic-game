// Props and decor that stand on the floor or hang on walls.

import { Img, P, hex, rng, withAlpha } from "./core.mjs";
import { ammonite } from "./tiles.mjs";

// Graine-Lumière: the seed Constantine defends during waves (32x48, 4 frames pulse)
export function lightSeed(k) {
  const g = new Img(32, 48);
  const pulse = [0, 1, 2, 1][k];
  // stone pedestal: two stacked drums with carved runes
  g.ellipse(16, 42, 12, 4.5, P.rimDark);
  g.rect(4, 37, 24, 5, P.rimDark);
  g.ellipse(16, 37, 12, 4.5, P.rim);
  g.ellipse(16, 36.5, 9, 3, P.rimLight);
  g.ellipse(16, 36.5, 7, 2.2, P.rim);
  for (const x of [7, 12, 20, 25]) g.rect(x, 39, 1, 2, P.dataDark);
  g.set(16, 40, P.dataLight);
  // sprout + glowing bulb (brighter on the pulse peak)
  g.rect(15, 26, 2, 10, P.leafDark);
  g.rect(15, 26, 1, 10, P.leaf);
  g.ellipse(11, 31, 4, 1.8, P.leaf);
  g.ellipse(21, 29, 4, 1.8, P.leaf);
  g.set(9, 30, P.leafLight);
  g.set(22, 28, P.leafLight);
  g.ellipse(16, 21, 5, 6, P.sunDark);
  g.ellipse(16, 20.5, 4.5, 5.5, P.sun);
  g.ellipse(15.5, 19.5, 3 + pulse * 0.3, 4 + pulse * 0.3, P.sunLight);
  g.ellipse(15, 18.5, 1.5, 2, P.white);
  g.outline(P.ink);
  const sp = [
    [6, 12],
    [26, 10],
    [24, 30],
    [7, 28],
  ][k];
  g.set(sp[0], sp[1], P.white);
  g.set(sp[0] + 1, sp[1], P.sunLight);
  return g;
}

// Small props 32x32: oil barrel, broken drill, coal pile, boulder, bush, seed crate
export function prop(i) {
  const g = new Img(32, 32);
  if (i === 0) {
    g.rect(9, 8, 14, 19, P.data);
    g.shade(P.data, P.dataLight, P.dataDark, 1);
    g.rect(9, 12, 14, 1, P.dataDark);
    g.rect(9, 21, 14, 1, P.dataDark);
    g.ellipse(16, 8, 7, 2, P.dataDark);
    g.rect(13, 14, 6, 5, P.ink);
    g.disc(16, 16.5, 1.6, P.sun);
    g.rect(20, 25, 5, 2, P.tar);
    g.rect(18, 27, 9, 2, P.tar);
  } else if (i === 1) {
    g.rect(13, 4, 6, 22, P.steel);
    g.shade(P.steel, P.steelLight, P.steelDark, 1);
    g.rect(11, 10, 10, 2, P.rustDark);
    g.rect(11, 20, 10, 2, P.rustDark);
    for (let y = 6; y < 26; y += 4) g.set(17, y, P.rust);
    g.ellipse(16, 27, 9, 2.5, P.tar);
    g.set(11, 26, P.teal);
  } else if (i === 2) {
    for (const [x, y, rr] of [
      [10, 22, 5],
      [20, 22, 6],
      [15, 16, 5],
      [25, 25, 3],
      [6, 26, 3],
    ])
      g.disc(x, y, rr, P.coalMid);
    g.shade(P.coalMid, P.coalLight, P.coal, 1);
    g.set(14, 19, P.ember);
    g.set(21, 24, P.ember);
  } else if (i === 3) {
    g.ellipse(16, 19, 11, 8, P.lilac);
    g.shade(P.lilac, P.white, hex("#6F6A96"), 2);
    g.line(12, 15, 15, 19, hex("#6F6A96"));
    g.ellipse(10, 14, 3, 1.5, P.leaf);
  } else if (i === 4) {
    for (const [x, y, rr] of [
      [10, 19, 6],
      [21, 19, 6],
      [16, 13, 7],
    ])
      g.disc(x, y, rr, P.leaf);
    g.shade(P.leaf, P.leafLight, P.leafDark, 2);
    g.disc(12, 14, 1.3, P.error);
    g.disc(20, 17, 1.3, P.error);
    g.disc(16, 21, 1.3, P.error);
  } else {
    g.rect(7, 12, 18, 14, P.wood);
    g.shade(P.wood, P.woodLight, P.woodDark, 1);
    g.rect(7, 18, 18, 1, P.woodDark);
    for (const [x, c] of [
      [10, P.sun],
      [14, P.primary],
      [18, P.leaf],
      [22, P.sunDark],
    ]) {
      g.disc(x, 11, 2, c);
    }
  }
  g.outline(P.ink);
  return g;
}

function mushroom(g, x, y, h, cap, capLight) {
  g.rect(x, y - h, 2, h, hex("#C9C2E8"));
  g.ellipse(x + 1, y - h, 4, 2.4, cap);
  g.ellipse(x + 0.5, y - h - 0.8, 2.4, 1.2, capLight);
  g.set(x - 1, y - h, P.white);
}

export function decor(i) {
  const g = new Img(32, 32);
  const r = rng(i * 17 + 3);
  switch (i) {
    case 0: // torch sconce (the flame is a separate, unlit sprite)
      g.rect(12, 18, 8, 8, P.steelDark);
      g.rect(13, 19, 6, 6, P.steel);
      g.set(14, 20, P.steelLight);
      g.rect(15, 13, 2, 7, P.steelDark);
      g.ellipse(16, 12, 6, 2.6, P.steel);
      g.ellipse(16, 11.5, 4.5, 1.6, P.coal);
      g.set(13, 11, P.steelLight);
      g.set(17, 11, P.ember);
      break;
    case 1: // pipe with a red valve, leaking
      g.rect(11, 0, 10, 32, P.steelDark);
      g.rect(12, 0, 8, 32, P.steel);
      g.rect(13, 0, 2, 32, P.steelLight);
      g.rect(10, 5, 12, 3, P.steelDark);
      g.rect(10, 24, 12, 3, P.steelDark);
      g.ring(16, 15, 5, 1.5, P.error);
      g.line(12, 15, 20, 15, P.error);
      g.line(16, 11, 16, 19, P.error);
      g.disc(16, 15, 1.5, hex("#B02848"));
      for (const [x, y] of [
        [18, 3],
        [13, 21],
        [19, 28],
      ])
        g.set(x, y, P.rust);
      g.rect(15, 27, 2, 5, P.tar);
      break;
    case 2: // hanging chain
      for (let y = 0; y < 32; y += 5) {
        if ((y / 5) % 2) g.rect(15, y, 2, 6, P.steel);
        else g.ring(16, y + 3, 3, 1, P.steel);
      }
      g.rect(15, 0, 1, 32, P.steelLight, "clip");
      break;
    case 3: // wall grate breathing green gas
      g.rect(7, 9, 18, 14, P.steelDark);
      g.rect(8, 10, 16, 12, P.coal);
      g.rect(9, 15, 14, 6, withAlpha(P.gas, 120));
      for (let x = 9; x < 24; x += 3) g.rect(x, 10, 1, 12, P.steel);
      g.rect(7, 9, 18, 1, P.steelLight);
      break;
    case 4: // cobweb in a top-left corner
      for (let k = 0; k < 5; k++) {
        const a = (k / 4) * (Math.PI / 2);
        g.line(0, 0, Math.cos(a) * 22, Math.sin(a) * 22, withAlpha(P.lilac, 140));
      }
      for (const rr of [6, 11, 16]) {
        for (let k = 0; k < 40; k++) {
          const a = (k / 39) * (Math.PI / 2);
          g.set(
            Math.cos(a) * rr,
            Math.sin(a) * rr + Math.sin(k * 0.8) * 0.6,
            withAlpha(P.lilac, 110),
          );
        }
      }
      return g; // no outline
    case 5: // crate of confiscated fossil fuel, stencilled
      g.rect(5, 10, 22, 18, P.wood);
      g.shade(P.wood, P.woodLight, P.woodDark, 1);
      g.rect(5, 15, 22, 1, P.woodDark);
      g.rect(5, 21, 22, 1, P.woodDark);
      g.line(6, 11, 26, 27, P.woodDark);
      g.rect(5, 10, 22, 2, P.woodLight);
      g.rect(5, 10, 2, 18, P.woodDark);
      g.rect(25, 10, 2, 18, P.woodDark);
      g.disc(16, 18, 2.5, P.tar);
      g.set(16, 16, P.tar);
      break;
    case 6: // rusty oil drum
      g.rect(8, 7, 16, 20, P.rust);
      g.shade(P.rust, P.rustLight, P.rustDark, 1);
      g.rect(8, 12, 16, 1, P.rustDark);
      g.rect(8, 21, 16, 1, P.rustDark);
      g.ellipse(16, 7, 8, 2.5, P.rustDark);
      g.ellipse(16, 7, 6, 1.5, P.tar);
      g.set(13, 6, P.teal);
      g.rect(10, 7, 1, 8, P.tar);
      g.rect(9, 27, 7, 2, P.tar);
      break;
    case 7: // boulder with an ammonite fossil
      g.ellipse(16, 19, 12, 9, hex("#4A3E66"));
      g.shade(hex("#4A3E66"), P.rimLight, P.rimDark, 2);
      ammonite(g, 14, 18, 4.5);
      break;
    case 8: // fossil fish skeleton on the floor (flat decal)
      g.line(6, 16, 24, 16, withAlpha(P.lilac, 200));
      for (let x = 9; x < 22; x += 3) {
        g.line(x, 12, x + 1, 16, withAlpha(P.lilac, 170));
        g.line(x, 20, x + 1, 16, withAlpha(P.lilac, 170));
      }
      g.ellipse(25, 16, 3, 3, withAlpha(P.lilac, 200));
      g.set(26, 15, P.ink);
      g.line(3, 13, 6, 16, withAlpha(P.lilac, 170));
      g.line(3, 19, 6, 16, withAlpha(P.lilac, 170));
      return g;
    case 9: // rubble and pebbles
      for (let k = 0; k < 7; k++) {
        const x = 5 + r() * 22;
        const y = 12 + r() * 14;
        const rr = 1 + r() * 2.2;
        g.ellipse(x, y, rr, rr * 0.8, P.rim);
        g.set(x - rr * 0.4, y - rr * 0.4, P.rimLight);
      }
      break;
    case 10: // teal glowing mushrooms
      mushroom(g, 9, 26, 5, P.lichen, P.lichenLight);
      mushroom(g, 16, 27, 8, P.lichen, P.lichenLight);
      mushroom(g, 22, 26, 4, P.lichen, P.lichenLight);
      break;
    case 11: // pink glowing mushrooms
      mushroom(g, 10, 27, 7, P.primary, P.pinkLight);
      mushroom(g, 19, 26, 5, P.primary, P.pinkLight);
      break;
    case 12: // rift crystals
      for (const [x, h, w] of [
        [11, 12, 3],
        [16, 18, 4],
        [21, 10, 3],
      ]) {
        for (let y = 0; y < h; y++) {
          const ww = y < 3 ? Math.ceil((y + 1) * (w / 3)) : w;
          g.rect(x - ww / 2, 27 - h + y, ww, 1, P.data);
        }
      }
      g.shade(P.data, P.dataLight, P.dataDark, 1);
      g.rect(15, 12, 1, 8, P.white);
      break;
    case 13: // snapped pipe on the floor
      g.rect(4, 17, 22, 7, P.steel);
      g.shade(P.steel, P.steelLight, P.steelDark, 1);
      g.ellipse(26, 20.5, 2.5, 4, P.steelDark);
      g.ellipse(26, 20.5, 1.5, 2.8, P.tar);
      g.rect(9, 17, 2, 7, P.rustDark);
      break;
    case 14: // glossy tar puddle (flat decal)
      g.ellipse(16, 18, 13, 6, P.tar);
      g.ellipse(9, 16, 4, 3, P.tar);
      g.ellipse(15, 16.5, 7, 2, P.tarLight);
      g.line(10, 16, 14, 15, P.data);
      g.line(15, 15, 18, 15, P.teal);
      g.line(19, 20, 22, 20, withAlpha(P.primary, 200));
      return g;
    case 15: // candles left by Mère Nature's gardeners
      for (const [x, h] of [
        [11, 7],
        [16, 10],
        [21, 5],
      ]) {
        g.rect(x - 1, 27 - h, 3, h, P.dirtLight);
        g.rect(x + 1, 27 - h, 1, h, P.dirt);
        g.set(x, 26 - h, P.ink);
        g.set(x, 25 - h, P.sun);
        g.set(x - 1, 27 - h + 2, P.sunLight);
      }
      g.ellipse(16, 27, 9, 2, P.dirt);
      break;
  }
  g.outline(P.ink);
  return g;
}

// Hanging banner of the fossil armies (32x48, 2 sway frames)
export function banner(k) {
  const g = new Img(32, 48);
  const sw = k ? 1 : 0;
  g.rect(4, 2, 24, 3, P.woodDark);
  g.rect(4, 2, 24, 1, P.wood);
  for (let y = 5; y < 42; y++) {
    const off = Math.round(((y - 5) / 37) * sw);
    g.rect(8 + off, y, 16, 1, P.tarLight);
  }
  for (let x = 0; x < 16; x++) {
    const notch = Math.abs(x - 7.5) < 4 ? Math.round(4 - Math.abs(x - 7.5)) : 0;
    g.rect(8 + sw + x, 42, 1, 2 - Math.min(2, notch), P.tarLight);
  }
  g.shade(P.tarLight, hex("#5A4880"), P.tar, 1);
  g.rect(9, 6, 1, 35, P.rust, "clip");
  g.rect(22 + sw, 6, 1, 35, P.rust, "clip");
  // oil drop emblem
  g.ellipse(16 + sw * 0.5, 25, 4, 4.5, P.tarDark);
  g.rect(15 + sw * 0.5, 17, 2, 5, P.tarDark);
  g.set(16, 16, P.tarDark);
  g.set(14 + sw * 0.5, 23, P.teal);
  g.outline(P.ink);
  return g;
}

// Dais under the Graine-Lumière: a raised ring of carved stone (96x64)
export function dais() {
  const g = new Img(96, 64);
  g.ellipse(48, 36, 44, 22, P.rimDark); // side of the step
  g.ellipse(48, 32, 44, 22, P.rim);
  g.ellipse(48, 32, 40, 19, P.stoneLight);
  g.ellipse(48, 32, 37, 17, P.stone);
  g.ellipse(48, 32, 24, 11, P.stoneSeam);
  g.ellipse(48, 32, 23, 10, P.stoneB);
  // runes around the ring, glowing faintly
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const x = 48 + Math.cos(a) * 31;
    const y = 32 + Math.sin(a) * 14;
    g.rect(x - 1, y - 1, 3, 1, P.dataDark);
    g.rect(x, y - 1, 1, 3, P.dataDark);
    if (k % 3 === 0) g.set(x, y, P.dataLight);
  }
  // lit rim stones
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    const x = 48 + Math.cos(a) * 42;
    const y = 32 + Math.sin(a) * 20.5;
    g.ellipse(x, y, 2.6, 1.8, a > Math.PI ? P.rimLight : P.rim);
  }
  g.outline(P.ink);
  return g;
}

// Lantern post, 16x48
export function lantern() {
  const g = new Img(16, 48);
  g.rect(7, 14, 2, 32, P.woodDark);
  g.rect(7, 14, 1, 32, P.wood);
  g.rect(4, 44, 8, 3, P.woodDark);
  g.rect(3, 4, 10, 2, P.steelDark);
  g.rect(4, 6, 8, 9, P.steelDark);
  g.rect(5, 7, 6, 7, P.sun);
  g.rect(5, 7, 6, 3, P.sunLight);
  g.rect(7, 7, 2, 7, withAlpha(P.white, 160));
  g.rect(6, 2, 4, 2, P.steelDark);
  g.outline(P.ink);
  return g;
}
