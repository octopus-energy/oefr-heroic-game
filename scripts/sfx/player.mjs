// Constantine, the Graine-Lumière and the pickups.
import {
  bell,
  bloop,
  buf,
  echo,
  filter,
  glide,
  mix,
  noise,
  note,
  osc,
  perc,
  pluck,
  reverb,
  scale,
  squelch,
  swell,
} from "./core.mjs";

// The Lance-Graines fires every 0.24 s: a soft woody "pfup", never a bang.
const shot = (r, v) => {
  const k = [1, 0.9, 1.1][v];
  const out = osc(0.1, { freq: glide(560 * k, 190 * k, 0.06), env: perc(0.002, 0.025) });
  mix(
    out,
    filter(noise(0.05, r, { env: perc(0.001, 0.012) }), { type: "bp", cut: 1900 * k, q: 1.2 }),
    0,
    0.5,
  );
  return filter(out, { cut: 3500 });
};

// A seed taps the wall or the floor: a little wooden "tok".
const seedImpact = (r, v) => {
  const k = [1, 1.15][v];
  const out = osc(0.08, { freq: glide(950 * k, 480 * k, 0.025), env: perc(0.001, 0.022) });
  return mix(
    out,
    filter(noise(0.03, r, { env: perc(0.001, 0.008) }), { type: "bp", cut: 2600, q: 1.5 }),
    0,
    0.4,
  );
};

// Constantine is hit: a cute "oof", a falling two-tone with a soft thump.
const hurt = (r) => {
  const out = osc(0.3, {
    freq: (t) => (t < 0.08 ? note("G4") : glide(note("G4"), note("C4"), 0.2)(t - 0.08)),
    type: "tri",
    vibrato: 0.02,
    vibRate: 18,
    env: perc(0.005, 0.12),
  });
  mix(out, filter(noise(0.1, r, { env: perc(0.002, 0.03) }), { cut: 700 }), 0, 1.2);
  return out;
};

const step = (r, v) => {
  const out = filter(noise(0.05, r, { env: perc(0.002, 0.012) }), { cut: 700 + v * 150 });
  return mix(out, osc(0.05, { freq: 110 + v * 12, env: perc(0.002, 0.015) }), 0, 0.5);
};

// Sticky steps on tar or mud: a short squelch, pulled out of the goo.
const stepSticky = (r, v) => squelch(0.14, r, 350 + v * 80, 1300, 150);

// The Graine-Lumière is hit: a cracked crystal "tink" over a low thud.
const seedHit = (r) => {
  const out = bell(note("E6"), 0.4, 0.12);
  mix(out, bell(note("F6"), 0.4, 0.1), 0, 0.5);
  mix(out, osc(0.15, { freq: glide(160, 90, 0.1), env: perc(0.002, 0.05) }), 0, 0.8);
  mix(out, filter(noise(0.05, r, { env: perc(0.001, 0.01) }), { type: "hp", cut: 3000 }), 0, 0.3);
  return out;
};

// Low life: a soft heartbeat of two falling chimes, twice, with a tremolo.
const seedLow = () => {
  const out = buf(1);
  for (const t0 of [0, 0.45]) {
    mix(out, bell(note("A5"), 0.5, 0.25), t0, 0.8);
    mix(out, bell(note("E5"), 0.5, 0.3), t0 + 0.16, 0.8);
  }
  for (let i = 0; i < out.length; i++)
    out[i] *= 0.8 + 0.2 * Math.sin((2 * Math.PI * 9 * i) / 22050);
  return out;
};

// Sève: tiny and bright, it is picked up a lot.
const seve = () => {
  const out = buf(0.2);
  mix(out, pluck(note("C6"), 0.12, 0.04));
  mix(out, pluck(note("G6"), 0.15, 0.05), 0.045);
  return out;
};

const eclat = () => {
  const out = buf(0.5);
  ["E6", "G#6", "B6", "E7"].forEach((n, i) => mix(out, bell(note(n), 0.3, 0.12), i * 0.045, 0.7));
  return echo(out, { delay: 0.09, feedback: 0.3, wet: 0.35, tail: 0.3 });
};

// Rosée heals: a water drop, then a warm chord swelling up.
const rosee = (r) => {
  const out = buf(0.7);
  mix(out, bloop(500, 1500, 0.1));
  for (const n of ["C5", "E5", "G5", "C6"])
    mix(out, osc(0.6, { freq: note(n), env: swell(0.15, 0.35, 0.6) }), 0.06, 0.25);
  mix(
    out,
    filter(noise(0.6, r, { env: swell(0.2, 0.3, 0.6) }), { type: "hp", cut: 6000 }),
    0.06,
    0.08,
  );
  return reverb(out, { wet: 0.2, tail: 0.3 });
};

// Rayon doubles the damage: a rising bright sweep onto a major chord.
const rayon = () => {
  const out = filter(
    osc(0.3, { freq: glide(300, 1200, 0.25), type: "saw", env: swell(0.02, 0.1, 0.3) }),
    { cut: glide(800, 4000, 0.25) },
  );
  scale(out, 0.35);
  const full = buf(0.7);
  mix(full, out);
  ["G5", "B5", "D6"].forEach((n) => mix(full, bell(note(n), 0.45, 0.2), 0.22, 0.5));
  return full;
};

// Brise speeds Constantine up: an airy whoosh with rising blips.
const brise = (r) => {
  const out = filter(noise(0.5, r, { env: swell(0.1, 0.3, 0.5) }), {
    type: "bp",
    cut: glide(600, 3500, 0.4),
    q: 1.5,
  });
  scale(out, 0.6);
  ["D6", "A6", "D7"].forEach((n, i) => mix(out, pluck(note(n), 0.15, 0.04), 0.1 + i * 0.07, 0.5));
  return out;
};

// key, render(r, variant), loudness target in dBFS (max 50 ms RMS), variants
export const SOUNDS = [
  { key: "shot", level: -24, variants: 3, render: shot },
  { key: "seed-impact", level: -25, variants: 2, render: seedImpact },
  { key: "hurt", level: -15, render: hurt },
  { key: "step", level: -30, variants: 3, render: step },
  { key: "step-sticky", level: -27, variants: 2, render: stepSticky },
  { key: "seed-hit", level: -17, render: seedHit },
  { key: "seed-low", level: -16, render: seedLow },
  { key: "pickup-seve", level: -21, render: seve },
  { key: "pickup-eclat", level: -17, render: eclat },
  { key: "pickup-rosee", level: -16, render: rosee },
  { key: "pickup-rayon", level: -16, render: rayon },
  { key: "pickup-brise", level: -17, render: brise },
];
