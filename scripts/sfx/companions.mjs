// Shield impacts and the companions' voices.
import {
  bell,
  bloop,
  buf,
  filter,
  glide,
  mix,
  noise,
  note,
  osc,
  perc,
  scatter,
  swell,
} from "./core.mjs";

// Méthis's Nuage douillet: a soft puff, then a shimmering chord.
const methisShield = (r) => {
  const out = filter(noise(0.15, r, { env: perc(0.005, 0.04) }), { cut: glide(3000, 400, 0.1) });
  mix(out, osc(0.15, { freq: glide(180, 90, 0.1), env: perc(0.002, 0.05) }), 0, 0.8);
  const full = buf(0.7);
  mix(full, out);
  for (const n of ["D5", "A5", "D6"])
    mix(
      full,
      osc(0.55, {
        freq: note(n),
        gain: (t) => 0.75 + 0.25 * Math.sin(2 * Math.PI * 12 * t),
        env: swell(0.05, 0.4, 0.55),
      }),
      0.05,
      0.25,
    );
  return full;
};

// A hit glances off the shield: "tink-boing".
const glance = () => {
  const out = bell(1800, 0.3, 0.06);
  mix(out, osc(0.3, { freq: 600, vibrato: 0.12, vibRate: 22, env: perc(0.005, 0.08) }), 0, 0.5);
  return out;
};

const splash = (r) => {
  const sec = 0.45;
  const bright = 1.4;
  const out = filter(noise(sec, r, { env: perc(0.003, sec * 0.18) }), {
    cut: glide(4000 * bright, 700, sec * 0.6),
  });
  for (const t of scatter(r, 5, sec * 0.6, 0.04))
    mix(out, bloop(300 + r() * 400 * bright, 900 + r() * 900 * bright, 0.07), 0.05 + t, 0.4);
  return out;
};

// Sol, the little sun dog: "wouf-wouf".
const solBark = () => {
  const out = buf(0.4);
  for (const [t, f] of [
    [0, 420],
    [0.17, 470],
  ]) {
    const raw = osc(0.12, { freq: glide(f, f * 0.7, 0.1), type: "saw", env: perc(0.006, 0.04) });
    mix(out, filter(raw, { type: "bp", cut: 900, q: 2 }), t, 1);
    mix(out, filter(raw, { type: "bp", cut: 2300, q: 3 }), t, 0.4);
  }
  return out;
};

// Méthis, the cloud cat: a purr...
const methisPurr = (r) => {
  const out = filter(
    noise(1, r, {
      env: (t) => swell(0.15, 0.3, 1)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 24 * t)),
    }),
    { cut: 380 },
  );
  return mix(out, osc(1, { freq: 52, env: swell(0.15, 0.3, 1) }), 0, 0.3);
};

// ...and a meow.
const methisMeow = () => {
  const raw = osc(0.45, {
    freq: (t) => (t < 0.15 ? glide(600, 820, 0.15)(t) : glide(820, 540, 0.3)(t - 0.15)),
    type: "saw",
    vibrato: 0.01,
    env: swell(0.04, 0.2, 0.45),
  });
  const out = filter(raw, {
    type: "bp",
    cut: (t) => (t < 0.15 ? glide(700, 1500, 0.15)(t) : glide(1500, 900, 0.3)(t - 0.15)),
    q: 3,
  });
  return mix(out, filter(raw, { cut: 1200 }), 0, 0.2);
};

// Tiède, the warm mole: three sniffs and a happy grunt.
const tiedeSnuffle = (r) => {
  const out = buf(0.65);
  for (const [i, t] of [0, 0.12, 0.22].entries())
    mix(
      out,
      filter(noise(0.08, r, { env: perc(0.01, 0.025) }), { type: "bp", cut: 1800 + i * 300, q: 2 }),
      t,
      0.8,
    );
  mix(
    out,
    filter(osc(0.2, { freq: glide(150, 120, 0.2), type: "saw", env: swell(0.02, 0.1, 0.2) }), {
      cut: 600,
    }),
    0.38,
    0.6,
  );
  return out;
};

// Ondine, the sea otter: quick chirps...
const ondineChirp = () => {
  const out = buf(0.38);
  for (const [i, t] of [0, 0.1, 0.2].entries())
    mix(
      out,
      osc(0.08, { freq: glide(1500 + i * 150, 3000 + i * 200, 0.06), env: perc(0.004, 0.025) }),
      t,
      0.7,
    );
  return out;
};

export const SOUNDS = [
  { key: "methis-shield", level: -16, render: methisShield },
  { key: "shield-glance", level: -17, render: glance },
  { key: "sol-bark", level: -16, render: solBark },
  { key: "methis-purr", level: -19, render: methisPurr },
  { key: "methis-meow", level: -16, render: methisMeow },
  { key: "tiede-snuffle", level: -17, render: tiedeSnuffle },
  { key: "ondine-chirp", level: -17, render: ondineChirp },
  { key: "ondine-splash", level: -17, render: splash },
];
