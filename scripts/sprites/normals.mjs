// Normal maps, so Phaser lights shade every sprite in fake 3D.
// Sprites: a rounded dome from the distance to the silhouette edge, plus detail
// from brightness. Tiles: height from brightness (seams sink, rims rise).
// Faces: same, tilted towards the camera (vertical walls in 3/4 view).
// Overlays: like tiles, but cut out over the ground below, so they neither wrap
// nor slope down to their transparent edge.

import { Img, sheet } from "./core.mjs";

function normalOf(img, mode = "sprite") {
  const { w, h } = img;
  const d = img.d;
  const out = new Img(w, h);
  const H = new Float32Array(w * h);
  const lum = (i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const solid = (i) => d[i * 4 + 3] > 40;
  if (mode === "sprite") {
    const D = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        D[i] = !solid(i) ? 0 : x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 1e9;
      }
    }
    const relax = (x, y, nx, ny, cost) => {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
      const i = y * w + x;
      D[i] = Math.min(D[i], D[ny * w + nx] + cost);
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        relax(x, y, x - 1, y, 1);
        relax(x, y, x, y - 1, 1);
        relax(x, y, x - 1, y - 1, 1.41);
        relax(x, y, x + 1, y - 1, 1.41);
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        relax(x, y, x + 1, y, 1);
        relax(x, y, x, y + 1, 1);
        relax(x, y, x + 1, y + 1, 1.41);
        relax(x, y, x - 1, y + 1, 1.41);
      }
    }
    const R = 5;
    for (let i = 0; i < w * h; i++) {
      if (!D[i]) continue;
      const t = Math.min(D[i], R) / R;
      H[i] = 1 - (1 - t) * (1 - t) + lum(i) * 0.3;
    }
  } else {
    for (let i = 0; i < w * h; i++) H[i] = lum(i);
  }
  const wrap = mode === "tile" || mode === "face";
  const at = (x, y, fallback) => {
    if (wrap) return H[((y + h) % h) * w + ((x + w) % w)];
    if (mode === "overlay") {
      const cx = Math.min(w - 1, Math.max(0, x));
      const cy = Math.min(h - 1, Math.max(0, y));
      return solid(cy * w + cx) ? H[cy * w + cx] : fallback;
    }
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    return H[y * w + x];
  };
  const s = mode === "sprite" ? 2.4 : 3.2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mode === "sprite" && !solid(i)) {
        out.set(x, y, [128, 128, 255, 255]);
        continue;
      }
      let nx = -(at(x + 1, y, H[i]) - at(x - 1, y, H[i])) * s;
      let ny = (at(x, y + 1, H[i]) - at(x, y - 1, H[i])) * s;
      let nz = 1;
      // faces stand vertical in 3/4 view: tilt them towards the camera
      if (mode === "face" || (img.faceFrom !== undefined && y >= img.faceFrom)) ny -= 1.2;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      out.set(x, y, [(nx * 0.5 + 0.5) * 255, (ny * 0.5 + 0.5) * 255, (nz * 0.5 + 0.5) * 255, 255]);
    }
  }
  return out;
}

export function normalSheet(img, mode) {
  return sheet(
    img.frames.map((f) => normalOf(f, f.nmode ?? mode)),
    img.cols,
  );
}
