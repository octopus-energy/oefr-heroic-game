// Purification, waves, the fossil army's generic sounds, the team and the interface.
import {
  bell,
  bloop,
  buf,
  echo,
  filter,
  glide,
  horn,
  mix,
  noise,
  note,
  osc,
  perc,
  pluck,
  reverb,
  rustle,
  scale,
  scatter,
  swell,
} from "./core.mjs";

// "Les méchants ne meurent pas : ils sont purifiés": chimes, leaves and a bloom.
const purify = (r, v) => {
  const out = buf(0.8);
  const notes = [
    ["C6", "E6", "G6"],
    ["D6", "F#6", "A6"],
  ][v];
  notes.forEach((n, i) => mix(out, bell(note(n), 0.5, 0.18), i * 0.05, 0.6));
  mix(out, rustle(0.5, r), 0.04, 0.25);
  mix(out, osc(0.4, { freq: glide(280, 560, 0.3), env: swell(0.1, 0.25, 0.4) }), 0, 0.3);
  return reverb(out, { wet: 0.22, tail: 0.4 });
};

// A boss turns back into nature: a two-octave arpeggio over a swelling chord, sparkles.
const purifyBoss = (r) => {
  const out = buf(2.2);
  ["C5", "E5", "G5", "C6", "E6", "G6", "C7"].forEach((n, i) =>
    mix(out, bell(note(n), 0.7, 0.25), i * 0.07, 0.55),
  );
  for (const n of ["C4", "G4", "C5", "E5"])
    mix(out, osc(1.8, { freq: note(n), type: "tri", env: swell(0.4, 1, 1.8) }), 0.3, 0.12);
  mix(out, rustle(1.4, r), 0.1, 0.3);
  for (const t of scatter(r, 9, 1.6, 0.08))
    mix(out, bell(note("C7") * (1 + r() * 0.6), 0.3, 0.08), 0.4 + t, 0.18);
  return reverb(out, { wet: 0.3, tail: 0.8 });
};

const drum = (r, sec = 0.3) => {
  const out = osc(sec, { freq: glide(130, 60, 0.12), env: perc(0.002, 0.08) });
  return mix(out, filter(noise(0.06, r, { env: perc(0.001, 0.02) }), { cut: 1200 }), 0, 0.5);
};

// A wave starts: a short horn call over a drum.
const waveStart = (r) => {
  const out = buf(0.8);
  mix(out, horn(note("G4"), 0.18), 0, 0.6);
  mix(out, horn(note("C5"), 0.5), 0.17, 0.7);
  mix(out, drum(r), 0, 0.8);
  mix(out, drum(r), 0.17, 0.6);
  return reverb(out, { wet: 0.15, tail: 0.3 });
};

const waveCleared = () => {
  const out = buf(0.9);
  ["C5", "E5", "G5", "C6"].forEach((n, i) => mix(out, pluck(note(n), 0.4, 0.12), i * 0.08, 0.7));
  mix(out, bell(note("E6"), 0.6, 0.25), 0.32, 0.5);
  return reverb(out, { wet: 0.18, tail: 0.3 });
};

// A palier: the jingle, then the chord held with a gentle vibrato.
const palier = (r) => {
  const out = buf(1.7);
  ["C5", "E5", "G5"].forEach((n, i) => mix(out, pluck(note(n), 0.3, 0.1), i * 0.09, 0.7));
  for (const n of ["C5", "E5", "G5", "C6"])
    mix(out, horn(note(n), 1.2, { vibrato: 0.008 }), 0.3, 0.22);
  mix(out, bell(note("C7"), 0.8, 0.3), 0.3, 0.25);
  mix(out, drum(r), 0.3, 0.6);
  return reverb(out, { wet: 0.22, tail: 0.5 });
};

// Wave 20: the territory is freed. A fanfare over a pad, timpani and sparkles.
const liberation = (r) => {
  const out = buf(3.6);
  const tune = [
    ["G4", 0, 0.16],
    ["C5", 0.16, 0.16],
    ["E5", 0.32, 0.16],
    ["G5", 0.48, 0.5],
    ["E5", 1.0, 0.16],
    ["G5", 1.16, 0.16],
    ["C6", 1.32, 1.4],
  ];
  for (const [n, t, d] of tune) mix(out, horn(note(n), d + 0.08), t, 0.55);
  for (const [n, t, d] of tune) mix(out, horn(note(n) / 2, d + 0.08), t, 0.2);
  for (const n of ["C4", "G4", "E5"])
    mix(out, osc(2.4, { freq: note(n), type: "tri", env: swell(0.3, 1.2, 2.4) }), 1.3, 0.12);
  for (const t of [0, 0.48, 1.0, 1.32]) mix(out, drum(r, 0.4), t, 0.7);
  for (const t of scatter(r, 14, 2, 0.06))
    mix(out, bell(note("G6") * (1 + r()), 0.3, 0.07), 1.3 + t, 0.15);
  mix(out, rustle(1.6, r), 1.32, 0.2);
  return reverb(out, { wet: 0.25, tail: 0.6 });
};

// Game over: gentle and a little sad, a falling minor line, never grim.
const gameOver = () => {
  const out = buf(2.6);
  [
    ["E5", 0],
    ["D5", 0.3],
    ["C5", 0.6],
    ["A4", 0.9],
  ].forEach(([n, t]) =>
    mix(
      out,
      osc(0.6, { freq: note(n), type: "tri", vibrato: 0.006, env: perc(0.02, 0.3) }),
      t,
      0.5,
    ),
  );
  for (const n of ["A3", "C4", "E4"])
    mix(out, osc(1.5, { freq: note(n), env: swell(0.2, 1.1, 1.5) }), 1.0, 0.18);
  return reverb(filter(out, { cut: 3000 }), { wet: 0.32, tail: 0.6 });
};

// A fissure opens: a low gooey rumble and a few bubbles climbing out.
const spawnFissure = (r) => {
  const out = filter(noise(0.6, r, { color: "brown", env: swell(0.1, 0.3, 0.6) }), { cut: 300 });
  scale(out, 0.8);
  for (const [i, t] of [0.12, 0.25, 0.36].entries())
    mix(out, bloop(140 + i * 40, 320 + i * 60, 0.1), t, 0.6);
  return out;
};

// The fossil monsters spit: a goofy "blorp".
const enemyShot = (r, v) => {
  const k = [1, 0.85][v];
  const out = osc(0.12, {
    freq: (t) => glide(330 * k, 160 * k, 0.09)(t) * (1 + 0.15 * Math.sin(2 * Math.PI * 40 * t)),
    env: perc(0.004, 0.04),
  });
  return mix(out, filter(noise(0.04, r, { env: perc(0.001, 0.01) }), { cut: 1500 }), 0, 0.3);
};

const enemyHit = (r) => {
  const out = osc(0.07, { freq: glide(240, 140, 0.05), type: "tri", env: perc(0.001, 0.02) });
  return mix(out, filter(noise(0.03, r, { env: perc(0.001, 0.008) }), { cut: 1600 }), 0, 0.6);
};

// A boss climbs out: a deep goofy "bwaaah" sagging down, over a swelling roll.
const bossArrival = (r) => {
  const out = buf(1.9);
  const bwah = filter(
    osc(1.3, {
      freq: (t) => glide(110, 72, 1.1)(t) * (1 + 0.03 * Math.sin(2 * Math.PI * 7 * t)),
      type: "saw",
      env: swell(0.08, 0.5, 1.3),
    }),
    { cut: glide(900, 300, 1.2), q: 1.5 },
  );
  mix(out, bwah, 0.3, 0.8);
  mix(out, filter(noise(0.5, r, { env: swell(0.45, 0.05, 0.5) }), { cut: 2500 }), 0, 0.25);
  for (const t of [0.3, 0.75]) mix(out, drum(r, 0.5), t, 0.9);
  return reverb(out, { wet: 0.3, tail: 0.6 });
};

// A strong attack lands in one second: a clear double "bwip", readable over everything.
const telegraph = () => {
  const out = buf(0.5);
  for (const t of [0, 0.18])
    mix(
      out,
      osc(0.12, { freq: glide(note("E5"), note("A5"), 0.05), type: "tri", env: perc(0.004, 0.05) }),
      t,
      0.8,
    );
  return out;
};

const uiClick = () => osc(0.04, { freq: 1300, type: "tri", env: perc(0.001, 0.01) });
const uiConfirm = () => {
  const out = buf(0.18);
  mix(out, pluck(note("E6"), 0.08, 0.025));
  mix(out, pluck(note("B6"), 0.12, 0.035), 0.06);
  return out;
};
const uiDeny = () => {
  const out = buf(0.25);
  mix(
    out,
    filter(osc(0.1, { freq: note("C4"), type: "soft", env: perc(0.003, 0.04) }), { cut: 1200 }),
  );
  mix(
    out,
    filter(osc(0.14, { freq: note("A3"), type: "soft", env: perc(0.003, 0.05) }), { cut: 1000 }),
    0.09,
  );
  return out;
};

// A new team order: Constantine's "hep!" whistle.
const order = () =>
  osc(0.3, {
    freq: (t) => (t < 0.1 ? glide(900, 1400, 0.08)(t) : glide(1400, 1100, 0.1)(t - 0.1)),
    env: swell(0.01, 0.12, 0.3),
  });

// Assaut d'équipe: a whoosh rising onto a chord stab, a drum and a chime.
const assault = (r) => {
  const out = buf(1.3);
  mix(
    out,
    filter(noise(0.4, r, { env: swell(0.35, 0.05, 0.4) }), {
      type: "bp",
      cut: glide(400, 3000, 0.35),
      q: 1.2,
    }),
    0,
    0.5,
  );
  for (const n of ["C5", "G5", "C6", "E6"]) mix(out, horn(note(n), 0.5), 0.38, 0.25);
  mix(out, drum(r, 0.5), 0.38, 1);
  mix(out, bell(note("G6"), 0.8, 0.3), 0.4, 0.4);
  return reverb(out, { wet: 0.22, tail: 0.5 });
};

// A purified champion joins the team: a harp glissando onto a chord of chimes.
const companionJoin = () => {
  const out = buf(1.5);
  ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6"].forEach((n, i) =>
    mix(out, pluck(note(n), 0.5, 0.15), i * 0.035, 0.45),
  );
  for (const n of ["C6", "E6", "G6"]) mix(out, bell(note(n), 1, 0.4), 0.34, 0.35);
  return echo(reverb(out, { wet: 0.25, tail: 0.4 }), {
    delay: 0.15,
    feedback: 0.25,
    wet: 0.2,
    tail: 0.3,
  });
};

export const SOUNDS = [
  { key: "purify", level: -16, variants: 2, render: purify },
  { key: "purify-boss", level: -13, render: purifyBoss },
  { key: "wave-start", level: -15, render: waveStart },
  { key: "wave-cleared", level: -15, render: waveCleared },
  { key: "palier", level: -14, render: palier },
  { key: "liberation", level: -13, render: liberation },
  { key: "game-over", level: -16, render: gameOver },
  { key: "spawn-fissure", level: -21, render: spawnFissure },
  { key: "enemy-shot", level: -22, variants: 2, render: enemyShot },
  { key: "enemy-hit", level: -22, render: enemyHit },
  { key: "boss-arrival", level: -13, render: bossArrival },
  { key: "telegraph", level: -17, render: telegraph },
  { key: "ui-click", level: -22, render: uiClick },
  { key: "ui-confirm", level: -19, render: uiConfirm },
  { key: "ui-deny", level: -19, render: uiDeny },
  { key: "order", level: -18, render: order },
  { key: "assault", level: -13, render: assault },
  { key: "companion-join", level: -14, render: companionJoin },
];
