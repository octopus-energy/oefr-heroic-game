// Procedural sound effects for "Constantine et le Sanctuaire Vivant".
// Every sound is synthesised in code (scripts/sfx/*.mjs, on the small synth in
// scripts/sfx/core.mjs) and written as 22050 Hz mono 16-bit WAV files to
// public/assets/sfx/.
//
// Usage: pnpm sfx  (node scripts/generate-sfx.mjs, then oxfmt)
//   Also writes src/sfx.gen.ts (the sound table the game loads), and prints
//   each sound's length, peak and loudness so levels can be checked by eye.
//
// Levels: each sound is scaled to its `level`, the loudest 50 ms RMS in dBFS,
// without letting its peak pass -1 dBFS. One-shots sit around -16, frequent
// ones (shots, steps) lower, ambience loops at -27. Music sits at -20 here, its
// loudest note, and is turned down at playback (CHANNELS in src/sfx.ts).

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SOUNDS as COMPANIONS } from "./sfx/companions.mjs";
import { edges, rng, SR } from "./sfx/core.mjs";
import { SOUNDS as GAME } from "./sfx/game.mjs";
import { SOUNDS as MUSIC } from "./sfx/music.mjs";
import { SOUNDS as PLAYER } from "./sfx/player.mjs";
import { SOUNDS as TERRITORIES } from "./sfx/territories.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/assets/sfx");
const TABLE_TS = join(ROOT, "src/sfx.gen.ts");
const PEAK = 10 ** (-1 / 20);

const SOUNDS = [...PLAYER, ...GAME, ...COMPANIONS, ...TERRITORIES, ...MUSIC];

const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

/** Loudest RMS over 50 ms windows: how loud the sound feels at its strongest. */
function loudness(x) {
  const w = Math.round(0.05 * SR);
  const hop = Math.round(0.01 * SR);
  let best = 0;
  for (let s = 0; s + w <= Math.max(x.length, w); s += hop) {
    let sum = 0;
    for (let i = s; i < s + w; i++) sum += (x[i] ?? 0) ** 2;
    best = Math.max(best, Math.sqrt(sum / w));
  }
  return best;
}

const peakOf = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Drops the silent end of a reverb or echo tail (under -54 dBFS), with a short fade. */
function trim(x) {
  let end = x.length;
  while (end > 1 && Math.abs(x[end - 1]) < 0.002) end--;
  return edges(x.slice(0, Math.min(x.length, end + Math.round(0.01 * SR))), 0, 10);
}

const rms = (x, from, to) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += x[i] ** 2;
  return Math.sqrt(sum / (to - from));
};

function wav(x) {
  const data = Buffer.alloc(x.length * 2);
  for (let i = 0; i < x.length; i++)
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** A stable seed per key and variant. */
const seed = (key, v) =>
  [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) + v;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const rows = [];
let bytes = 0;
const warnings = [];
for (const s of SOUNDS) {
  const variants = s.variants ?? 1;
  for (let v = 0; v < variants; v++) {
    const raw = s.render(rng(seed(s.key, v)), v);
    let x = s.loop ? raw : edges(raw);
    const g = Math.min(10 ** (s.level / 20) / loudness(x), PEAK / peakOf(x));
    for (let i = 0; i < x.length; i++) x[i] *= g;
    if (!s.loop) x = trim(x);
    const file = variants > 1 ? `${s.key}-${v + 1}.wav` : `${s.key}.wav`;
    const out = wav(x);
    writeFileSync(join(OUT, file), out);
    bytes += out.length;
    const got = db(loudness(x));
    if (got < s.level - 1.5)
      warnings.push(`${file}: peak-limited to ${got.toFixed(1)} dB (asked ${s.level})`);
    let seam = "";
    if (s.loop) {
      // the jump from the last sample to the first, against the typical step between samples
      let step = 0;
      for (let i = 1; i < x.length; i++) step += Math.abs(x[i] - x[i - 1]);
      const jump = Math.abs(x[0] - x[x.length - 1]) / (step / (x.length - 1));
      // and the loudness across the seam, against the change between any two
      // neighbouring 250 ms windows of the loop (busy loops vary a lot by nature)
      const w = Math.round(0.25 * SR);
      const win = Array.from({ length: Math.floor(x.length / w) }, (_, k) =>
        rms(x, k * w, k * w + w),
      );
      const across = Math.abs(db(win[0] / win[win.length - 1]));
      const inside = Math.max(...win.slice(1).map((r, k) => Math.abs(db(r / win[k]))));
      seam = `seam jump ${jump.toFixed(1)}x, ${across.toFixed(1)} dB (inside up to ${inside.toFixed(1)})`;
      if (across > inside + 1)
        warnings.push(`${file}: loudness changes more at the seam than inside`);
      if (jump > 4) warnings.push(`${file}: loop seam jumps ${jump.toFixed(1)}x the usual step`);
    }
    rows.push(
      `${file.padEnd(24)} ${(x.length / SR).toFixed(2).padStart(5)} s  peak ${db(peakOf(x)).toFixed(1).padStart(5)}  loud ${got.toFixed(1).padStart(5)} dB  ${seam}`,
    );
  }
}

const table = SOUNDS.map((s) => `  "${s.key}": [${s.variants ?? 1}, ${Boolean(s.loop)}],`).join(
  "\n",
);
writeFileSync(
  TABLE_TS,
  `// Generated by scripts/generate-sfx.mjs (\`pnpm sfx\`): do not edit.
// key: [variants (files <key>-1.wav... when more than one), loops]
export const SFX = {
${table}
} as const;

export type SfxKey = keyof typeof SFX;
`,
);

console.log(rows.join("\n"));
console.log(`\n${rows.length} files, ${(bytes / 1024).toFixed(0)} KB in public/assets/sfx`);
if (warnings.length) console.log(`\n${warnings.join("\n")}`);
