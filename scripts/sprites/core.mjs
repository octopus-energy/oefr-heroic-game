// Palette, a tiny RGBA raster with PNG output, a seeded RNG and sheet packing.
// Coral tokens first in the palette (resources/design-system/tokens.json), then
// custom colours for nature and for each fossil family.

import { deflateSync } from "node:zlib";

export const hex = (h, a = 255) => {
  const n = parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length === 9 ? parseInt(h.slice(7), 16) : a];
};

export const P = {
  // Coral
  ink: hex("#100030"), // colors.background.base.900: outlines
  white: hex("#F0FFFF"), // colors.contents.base.900
  lilac: hex("#A49FC8"), // colors.contents.primary.900
  primary: hex("#F050F8"), // colors.background.primary.500
  data: hex("#5840FF"), // colors.background.data.100
  error: hex("#FF3E68"), // colors.background.actions.error.500
  // Constantine (Coral mascot pink)
  pink: hex("#FF47D7"),
  pinkLight: hex("#FF9BEA"),
  pinkDark: hex("#C42AA6"),
  eye: hex("#150F2D"),
  dataLight: hex("#8F80FF"),
  dataDark: hex("#3A28B8"),
  // Nature
  leaf: hex("#4FD16B"),
  leafLight: hex("#A6F57E"),
  leafDark: hex("#23874A"),
  leafDeep: hex("#145C3A"),
  wood: hex("#A8683A"),
  woodLight: hex("#D69A5E"),
  woodDark: hex("#6E3F22"),
  sun: hex("#FFD23F"),
  sunLight: hex("#FFF4B0"),
  sunDark: hex("#E89A1C"),
  grass: hex("#5DBB4C"),
  grassLight: hex("#86D95F"),
  grassDark: hex("#3F9440"),
  dirt: hex("#C99A5B"),
  dirtLight: hex("#E2B977"),
  dirtDark: hex("#9A7040"),
  water: hex("#3E8FD8"),
  waterLight: hex("#8FD0FF"),
  waterDark: hex("#2B6CB0"),
  // Pétrole: les Visqueux
  tar: hex("#261B36"),
  tarLight: hex("#43335E"),
  tarDark: hex("#130C1F"),
  teal: hex("#3DE0C8"),
  // Boue: the oily mud the Visqueux throw
  mud: hex("#7A5236"),
  mudLight: hex("#A8784E"),
  mudDark: hex("#4E321F"),
  // Gaz: les Pouffeurs
  gas: hex("#B7D45A"),
  gasLight: hex("#E2F28A"),
  gasDark: hex("#7C9A33"),
  gasDeep: hex("#4F6B22"),
  // Charbon: les Golems de Suie
  coal: hex("#25232C"),
  coalMid: hex("#3E3C49"),
  coalLight: hex("#686675"),
  ember: hex("#FF7A2A"),
  emberLight: hex("#FFD34E"),
  smoke: hex("#8A879B"),
  // Fioul: les Rouilleux
  rust: hex("#A4532B"),
  rustLight: hex("#D8803E"),
  rustDark: hex("#6A2F1A"),
  steel: hex("#7C7F95"),
  steelLight: hex("#B5B8CC"),
  steelDark: hex("#4A4C60"),
  // Faille Noire stone (purple-tinted, Coral night)
  stone: hex("#2D2343"),
  stoneB: hex("#33284B"),
  stoneSeam: hex("#1A1229"),
  stoneLight: hex("#3D3159"),
  rim: hex("#5E4D7D"),
  rimLight: hex("#8E7BB0"),
  rimDark: hex("#3A2E54"),
  brick: hex("#3E2F5A"),
  brickB: hex("#47376A"),
  brickLight: hex("#5A4882"),
  brickDark: hex("#33264C"),
  // Wall caps: the dark top of the wall mass, edged with rounded rim stones
  capDeep: hex("#150E22"),
  capMid: hex("#20172F"),
  // Floor slabs
  slabLight: hex("#43365F"),
  slabDark: hex("#211833"),
  lichen: hex("#2FA89A"),
  lichenLight: hex("#7AF0D8"),
  // Sanctuaire village
  plaster: hex("#F3E3C3"),
  plasterDark: hex("#D2BC94"),
  rock: hex("#8A7A6A"),
  rockLight: hex("#B4A48E"),
  rockDark: hex("#5C4E44"),
  earth: hex("#6E4A32"),
  wheat: hex("#F2C14E"),
  wheatLight: hex("#FFE58A"),
  wheatDark: hex("#C28A2A"),
};

export const withAlpha = (c, a) => [c[0], c[1], c[2], a];

export class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
  }

  alpha(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[(y * this.w + x) * 4 + 3];
  }

  is(x, y, c) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    const i = (y * this.w + x) * 4;
    const d = this.d;
    return d[i] === c[0] && d[i + 1] === c[1] && d[i + 2] === c[2] && d[i + 3] === 255;
  }

  // mode: "normal" | "clip" (only over opaque pixels) | "under" (only on empty pixels)
  set(x, y, c, mode = "normal") {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const d = this.d;
    if (mode === "clip" && d[i + 3] === 0) return;
    if (mode === "under" && d[i + 3] !== 0) return;
    const a = c[3] / 255;
    if (a <= 0) return;
    if (a >= 1) {
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
      return;
    }
    const da = d[i + 3] / 255;
    const oa = a + da * (1 - a);
    for (let k = 0; k < 3; k++) d[i + k] = (c[k] * a + d[i + k] * da * (1 - a)) / oa;
    d[i + 3] = oa * 255;
  }

  clear(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4);
  }

  rect(x, y, w, h, c, mode) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, mode);
    return this;
  }

  ellipse(cx, cy, rx, ry, c, mode) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c, mode);
      }
    }
    return this;
  }

  disc(cx, cy, r, c, mode) {
    return this.ellipse(cx, cy, r, r, c, mode);
  }

  // Fill a polygon given as [[x, y], ...] (even-odd rule, pixel centres)
  poly(pts, c, mode) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const py = y + 0.5;
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        if (y0 <= py !== y1 <= py) xs.push(x0 + ((py - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, c, mode);
    }
    return this;
  }

  ring(cx, cy, r, w, c) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r && d >= r - w) this.set(x, y, c);
      }
    }
    return this;
  }

  line(x0, y0, x1, y1, c, mode) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c, mode);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  thick(x0, y0, x1, y1, r, c, mode) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      this.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, c, mode);
    }
    return this;
  }

  // Shade a flat colour region: light on top/left edges, dark on bottom/right.
  shade(base, light, dark, depth = 2) {
    const marks = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!this.is(x, y, base)) continue;
        let isDark = this.alpha(x + 1, y) === 0;
        for (let k = 1; k <= depth; k++) if (this.alpha(x, y + k) === 0) isDark = true;
        const isLight = this.alpha(x, y - 1) === 0 || this.alpha(x - 1, y) === 0;
        if (isDark) marks.push([x, y, dark]);
        else if (isLight && light) marks.push([x, y, light]);
      }
    }
    for (const [x, y, c] of marks) this.set(x, y, c);
    return this;
  }

  outline(c = P.ink) {
    const marks = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.alpha(x, y) !== 0) continue;
        if (
          this.alpha(x - 1, y) > 96 ||
          this.alpha(x + 1, y) > 96 ||
          this.alpha(x, y - 1) > 96 ||
          this.alpha(x, y + 1) > 96
        )
          marks.push([x, y]);
      }
    }
    for (const [x, y] of marks) this.set(x, y, c);
    return this;
  }

  // Multiply the colour of a region (darken < 1 < brighten)
  mul(x, y, w, h, f) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const k = (j * this.w + i) * 4;
        for (let c = 0; c < 3; c++) this.d[k + c] = Math.min(255, this.d[k + c] * f);
      }
    }
    return this;
  }

  shadow(cx, cy, rx, ry, a = 0x66) {
    return this.ellipse(cx, cy, rx, ry, withAlpha(P.ink, a), "under");
  }

  blit(src, dx, dy, { flipX = false, scale = 1 } = {}) {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const sx = flipX ? src.w - 1 - x : x;
        const i = (y * src.w + sx) * 4;
        const a = src.d[i + 3];
        if (!a) continue;
        const c = [src.d[i], src.d[i + 1], src.d[i + 2], a];
        for (let j = 0; j < scale; j++)
          for (let k = 0; k < scale; k++) this.set(dx + x * scale + k, dy + y * scale + j, c);
      }
    }
    return this;
  }

  png() {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) {
      raw[y * (this.w * 4 + 1)] = 0;
      Buffer.from(this.d.buffer, y * this.w * 4, this.w * 4).copy(raw, y * (this.w * 4 + 1) + 1);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0);
    ihdr.writeUInt32BE(this.h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw, { level: 9 })),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sheet(frames, cols) {
  const fw = frames[0].w;
  const fh = frames[0].h;
  const rows = Math.ceil(frames.length / cols);
  const img = new Img(fw * cols, fh * rows);
  frames.forEach((f, i) => img.blit(f, (i % cols) * fw, Math.floor(i / cols) * fh));
  img.frames = frames;
  img.cols = cols;
  return img;
}

// Palette swap: a copy of `img` (and of its frames, for sheets) where every
// pixel of colour `from` becomes `to`. Pairs: [[from, to], ...], alpha kept.
// Lets a territory reskin a shared sheet (walls, floor) without redrawing it.
const rgbKey = (c) => (c[0] << 16) | (c[1] << 8) | c[2];

export function recolor(img, pairs) {
  const map = new Map(pairs.map(([a, b]) => [rgbKey(a), b]));
  const swap = (src) => {
    const out = new Img(src.w, src.h);
    out.d.set(src.d);
    for (let i = 0; i < out.d.length; i += 4) {
      const to = map.get((out.d[i] << 16) | (out.d[i + 1] << 8) | out.d[i + 2]);
      if (!to || out.d[i + 3] === 0) continue;
      out.d[i] = to[0];
      out.d[i + 1] = to[1];
      out.d[i + 2] = to[2];
    }
    if (src.nmode) out.nmode = src.nmode;
    return out;
  };
  return img.frames ? sheet(img.frames.map(swap), img.cols) : swap(img);
}
