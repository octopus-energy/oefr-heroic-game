// Tiny synthesiser for the sound effects: oscillators, noise, envelopes, a
// state-variable filter, echo and a small reverb, all on Float32Array buffers
// at 22050 Hz mono. Anything that varies over time takes a number or a
// function of (t seconds, u = 0..1 through the sound).

export const SR = 22050;

/** Seeded random numbers in [0, 1) (mulberry32), so every run writes the same files. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const len = (sec) => Math.max(1, Math.round(sec * SR));
export const buf = (sec) => new Float32Array(len(sec));
const at = (v, t, u) => (typeof v === "function" ? v(t, u) : v);

const NOTE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
/** "A4" -> 440, also "C#5", "Eb3". */
export function note(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  const semi = NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semi / 12);
}

// Rounded waveforms: the "soft" square and the organ keep a chiptune flavour
// without the harsh edges.
const WAVES = {
  sine: (p) => Math.sin(2 * Math.PI * p),
  tri: (p) => 4 * Math.abs(p - 0.5) - 1,
  saw: (p) => 2 * p - 1,
  soft: (p) => Math.tanh(3 * Math.sin(2 * Math.PI * p)) / Math.tanh(3),
  organ: (p) =>
    (Math.sin(2 * Math.PI * p) +
      0.5 * Math.sin(4 * Math.PI * p) +
      0.25 * Math.sin(6 * Math.PI * p)) /
    1.5,
};

/** An oscillator. `freq`, `gain` may vary; `env` shapes the amplitude. */
export function osc(sec, { freq, type = "sine", gain = 1, env, vibrato = 0, vibRate = 6 }) {
  const n = len(sec);
  const out = new Float32Array(n);
  const wave = WAVES[type];
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const u = i / n;
    const f = at(freq, t, u) * (1 + vibrato * Math.sin(2 * Math.PI * vibRate * t));
    ph += f / SR;
    ph -= Math.floor(ph);
    out[i] = wave(ph) * at(gain, t, u) * (env ? env(t, u) : 1);
  }
  return out;
}

/** White, pink or brown noise. */
export function noise(sec, r, { color = "white", gain = 1, env } = {}) {
  const n = len(sec);
  const out = new Float32Array(n);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let brown = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    let s = w;
    if (color === "pink") {
      b0 = 0.997 * b0 + 0.029591 * w;
      b1 = 0.985 * b1 + 0.032534 * w;
      b2 = 0.95 * b2 + 0.048056 * w;
      s = (b0 + b1 + b2 + 0.1848 * w) * 2.2;
    } else if (color === "brown") {
      brown = (brown + 0.04 * w) * 0.985;
      s = brown * 3.2;
    }
    const t = i / SR;
    out[i] = s * at(gain, t, i / n) * (env ? env(t, i / n) : 1);
  }
  return out;
}

/** Zavalishin state-variable filter: "lp", "hp" or "bp", with a moving cutoff. */
export function filter(x, { type = "lp", cut, q = Math.SQRT1_2 }) {
  const n = x.length;
  const out = new Float32Array(n);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fc = Math.min(SR * 0.45, Math.max(20, at(cut, t, i / n)));
    const g = Math.tan((Math.PI * fc) / SR);
    const k = 1 / at(q, t, i / n);
    const a1 = 1 / (1 + g * (g + k));
    const a2 = g * a1;
    const a3 = g * a2;
    const v3 = x[i] - s2;
    const v1 = a1 * s1 + a2 * v3;
    const v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    out[i] = type === "lp" ? v2 : type === "bp" ? v1 : x[i] - k * v1 - v2;
  }
  return out;
}

// --- Envelopes and curves (functions of t in seconds) -------------------------

/** Attack then exponential decay (time constant `d`). */
export const perc = (a, d) => (t) => (t < a ? t / a : Math.exp(-(t - a) / d));
/** Linear attack, hold, linear release, over `total` seconds. */
export const swell = (a, r, total) => (t) => Math.max(0, Math.min(1, t / a, (total - t) / r));
/** Exponential glide from f0 to f1 over `dur` seconds, then hold. */
export const glide = (f0, f1, dur) => (t) => f0 * (f1 / f0) ** Math.min(1, t / dur);

// --- Buffers -----------------------------------------------------------------

/** Adds `src` into `dst` at `offset` seconds (clipped to dst). */
export function mix(dst, src, offset = 0, gain = 1) {
  const o = Math.round(offset * SR);
  for (let i = 0; i < src.length && o + i < dst.length; i++)
    if (o + i >= 0) dst[o + i] += src[i] * gain;
  return dst;
}

/** Soft saturation: `k` = 1 barely warms, 4 growls. Keeps the peak at 1. */
export function drive(x, k) {
  const norm = Math.tanh(k);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / norm;
  return x;
}

export function scale(x, g) {
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}

/** Short fades at both ends, so a one-shot never clicks. */
export function edges(x, inMs = 2, outMs = 12) {
  const a = Math.round((inMs / 1000) * SR);
  const b = Math.round((outMs / 1000) * SR);
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
  for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** Feedback echo; the buffer grows by `tail` seconds. */
export function echo(x, { delay = 0.12, feedback = 0.35, wet = 0.3, tail = 0.4 }) {
  const out = new Float32Array(x.length + len(tail));
  out.set(x);
  const d = len(delay);
  const tap = new Float32Array(out.length);
  for (let i = 0; i < out.length; i++) {
    const back = i >= d ? tap[i - d] : 0;
    tap[i] = (i < x.length ? x[i] : 0) + back * feedback;
    out[i] += back * wet;
  }
  return out;
}

/** A small Freeverb (4 damped combs, 2 allpasses): a soft room around the sound. */
export function reverb(x, { size = 0.78, damp = 0.35, wet = 0.25, tail = 0.8 } = {}) {
  const n = x.length + len(tail);
  const out = new Float32Array(n);
  const combs = [557, 593, 641, 677].map((d) => ({ d, buf: new Float32Array(d), i: 0, lp: 0 }));
  const alls = [277, 211].map((d) => ({ d, buf: new Float32Array(d), i: 0 }));
  for (let i = 0; i < n; i++) {
    const inp = (i < x.length ? x[i] : 0) * 0.3;
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp = y * (1 - damp) + c.lp * damp;
      c.buf[c.i] = inp + c.lp * size;
      c.i = (c.i + 1) % c.d;
      s += y;
    }
    for (const a of alls) {
      const y = a.buf[a.i];
      a.buf[a.i] = s + y * 0.5;
      a.i = (a.i + 1) % a.d;
      s = y - s;
    }
    out[i] = (i < x.length ? x[i] : 0) + s * wet;
  }
  return out;
}

/**
 * Seamless loop: renders `extra` seconds more than the loop, and crossfades
 * that overhang into the start (equal power), so the seam is inaudible.
 */
export function loopify(x, extra) {
  const f = len(extra);
  const n = x.length - f;
  const out = x.slice(0, n);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    out[i] = x[i] * Math.sin((k * Math.PI) / 2) + x[n + i] * Math.cos((k * Math.PI) / 2);
  }
  return out;
}

/**
 * Seamless loop for music: everything rendered past `sec` (release and reverb
 * tails of the last bars) is added back onto the start, where it would ring
 * on the next pass. Exact for a piece that repeats, unlike a crossfade.
 */
export function fold(x, sec) {
  const n = len(sec);
  const out = x.slice(0, n);
  for (let i = n; i < x.length; i++) out[i % n] += x[i];
  return out;
}

// --- Voices shared by the sound modules ---------------------------------------

/** A soft plucked note (harp, music box). */
export const pluck = (freq, sec = 0.4, decay = 0.12) =>
  filter(
    mix(
      osc(sec, { freq, type: "tri", env: perc(0.003, decay) }),
      osc(sec, { freq: freq * 2, env: perc(0.002, decay * 0.5) }),
      0,
      0.3,
    ),
    { cut: Math.min(8000, freq * 6) },
  );

/** A round chime: a few gently inharmonic partials, each with its own decay. */
export function bell(freq, sec = 0.6, decay = 0.25) {
  const out = buf(sec);
  [
    [1, 1, 1],
    [2.01, 0.4, 0.6],
    [3.02, 0.18, 0.4],
    [4.17, 0.08, 0.3],
  ].forEach(([ratio, g, d]) =>
    mix(out, osc(sec, { freq: freq * ratio, env: perc(0.002, decay * d) }), 0, g),
  );
  return out;
}

/** A soft brass-like note: rounded square through a lowpass that opens on attack. */
export const horn = (freq, sec, { vibrato = 0.006 } = {}) =>
  filter(osc(sec, { freq, type: "soft", vibrato, vibRate: 5.5, env: swell(0.03, 0.12, sec) }), {
    cut: (t) => freq * (2 + 4 * Math.min(1, t / 0.06)),
  });

/** Water drop or bubble: a sine sweeping up, very short. */
export const bloop = (f0, f1, sec = 0.08) =>
  osc(sec, { freq: glide(f0, f1, sec * 0.8), env: perc(0.003, sec * 0.35) });

/** Leaves rustling: highpassed noise with a fluttering amplitude. */
export function rustle(sec, r, cut = 3500) {
  const flutter = Array.from({ length: 8 }, () => [8 + r() * 20, r() * 6]);
  return filter(
    noise(sec, r, {
      env: (t) =>
        swell(0.05, sec * 0.6, sec)(t) *
        (0.5 + (0.5 * flutter.reduce((s, [f, p]) => s + Math.sin(2 * Math.PI * f * t + p), 0)) / 4),
    }),
    { type: "hp", cut },
  );
}

/** A gooey squelch: resonant bandpassed noise sweeping up, over a sagging tone. */
export function squelch(sec, r, f0 = 300, f1 = 1000, low = 120) {
  const out = filter(noise(sec, r, { env: perc(0.01, sec * 0.3) }), {
    type: "bp",
    cut: glide(f0, f1, sec * 0.7),
    q: 5,
  });
  return mix(
    out,
    osc(sec, { freq: glide(low, low * 0.6, sec), env: perc(0.005, sec * 0.25) }),
    0,
    0.5,
  );
}

/** Times for `count` events spread at random over `sec`, at least `gap` apart. */
export function scatter(r, count, sec, gap = 0.1) {
  const times = [];
  for (let tries = 0; times.length < count && tries < count * 50; tries++) {
    const t = r() * sec;
    if (times.every((o) => Math.abs(o - t) > gap)) times.push(t);
  }
  return times.toSorted((a, b) => a - b);
}
