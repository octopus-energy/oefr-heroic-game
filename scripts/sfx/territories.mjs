// The four territories: ambience loops, traps, and the sounds of each fossil family.
import {
  bell,
  bloop,
  buf,
  echo,
  filter,
  glide,
  loopify,
  mix,
  noise,
  osc,
  perc,
  reverb,
  scatter,
  squelch,
  swell,
} from "./core.mjs";

/** Overhang rendered past the loop and crossfaded into its start. */
const SEAM = 1;

/**
 * Slow amplitude waves that complete whole cycles over the loop, so they never
 * jump at the seam, which sits on a crest where the level is flat.
 */
const waves = (loop, cycles, depth) => (t) =>
  1 - depth + depth * (0.5 + 0.5 * Math.cos((2 * Math.PI * cycles * t) / loop));

/** A loop of `loop` seconds; `draw(out, total)` fills `total` = loop + SEAM seconds. */
function ambience(loop, draw) {
  const out = buf(loop + SEAM);
  draw(out, loop + SEAM);
  return loopify(reverb(out, { wet: 0.25, tail: 0 }).slice(0, out.length), SEAM);
}

// Marais de Goudron: bubbling tar, frogs, dripping.
const ambGoudron = (r) =>
  ambience(6, (out, sec) => {
    mix(
      out,
      filter(noise(sec, r, { color: "brown", env: waves(6, 2, 0.3) }), { cut: 260 }),
      0,
      0.6,
    );
    for (const t of scatter(r, 22, sec - 0.2, 0.1))
      mix(out, bloop(90 + r() * 80, 220 + r() * 180, 0.09 + r() * 0.06), t, 0.25 + r() * 0.25);
    // a frog: two or three pulses of a croak
    for (const t of [0.8, 3.4, 4.1]) {
      const n = 2 + Math.floor(r() * 2);
      for (let k = 0; k < n; k++) {
        const croak = filter(
          osc(0.09, {
            freq: 170 + r() * 30,
            type: "saw",
            gain: (u) => 0.5 + 0.5 * Math.sin(2 * Math.PI * 60 * u),
            env: swell(0.01, 0.04, 0.09),
          }),
          { type: "bp", cut: 650, q: 2 },
        );
        mix(out, croak, t + k * 0.12, 0.35);
      }
    }
    for (const t of scatter(r, 5, sec - 0.5, 0.6))
      mix(
        out,
        echo(bloop(1400 + r() * 700, 2400 + r() * 500, 0.05), {
          delay: 0.11,
          feedback: 0.3,
          wet: 0.4,
          tail: 0.3,
        }),
        t,
        0.14,
      );
  });

// Plaines Brumeuses: wind through the grass, and the hiss of leaking gas.
const ambBrumes = (r) =>
  ambience(6, (out, sec) => {
    const wind = filter(noise(sec, r, { color: "pink", env: waves(6, 3, 0.5) }), {
      type: "bp",
      cut: (t) => 500 + 350 * Math.sin((2 * Math.PI * 2 * t) / 6),
      q: 0.9,
    });
    mix(out, wind, 0, 0.7);
    for (const t of [0.6, 2.7, 4.4]) {
      const d = 0.7 + r() * 0.5;
      mix(
        out,
        filter(noise(d, r, { env: swell(0.25, 0.35, d) }), { type: "hp", cut: 4500 }),
        t,
        0.18,
      );
    }
  });

// Mines de Cendres: a deep rumble, crackling embers, drips and distant pickaxes.
const ambCendres = (r) =>
  ambience(6, (out, sec) => {
    mix(
      out,
      filter(noise(sec, r, { color: "brown", env: waves(6, 1, 0.3) }), { cut: 140 }),
      0,
      0.9,
    );
    for (const t of scatter(r, 50, sec, 0.02))
      mix(
        out,
        filter(noise(0.008, r, { env: perc(0.0005, 0.002) }), { type: "hp", cut: 2500 }),
        t,
        0.12 + r() * 0.2,
      );
    for (const t of scatter(r, 3, sec - 0.5, 1.2)) mix(out, bloop(1300, 2100, 0.05), t, 0.12);
    // two strikes of a pickaxe far away in the galleries
    for (const t0 of [1.2, 4.0])
      for (const k of [0, 0.42]) {
        const tink = mix(bell(1250, 0.3, 0.05), bell(2030, 0.3, 0.03), 0, 0.5);
        mix(out, filter(tink, { cut: 2500 }), t0 + k, 0.12);
      }
  });

// Port Rouillé: oily water lapping, creaking metal, and a foghorn far out at sea.
const ambRouille = (r) =>
  ambience(8, (out, sec) => {
    mix(
      out,
      filter(noise(sec, r, { color: "pink", env: waves(8, 4, 0.7) }), { cut: 700 }),
      0,
      0.55,
    );
    for (const t of scatter(r, 10, sec - 0.2, 0.25))
      mix(out, filter(bloop(200 + r() * 200, 500 + r() * 300, 0.1), { cut: 1200 }), t, 0.2);
    // a rusty creak: a slow sawtooth through a resonant band, wavering
    for (const t of [1.5, 5.6]) {
      const d = 0.7;
      const f0 = 90 + r() * 40;
      const creak = filter(
        osc(d, {
          freq: (u) =>
            f0 * (1 + 0.2 * Math.sin(2 * Math.PI * 3 * u) + 0.1 * Math.sin(2 * Math.PI * 17 * u)),
          type: "saw",
          env: swell(0.15, 0.25, d),
        }),
        { type: "bp", cut: glide(700, 1000, d), q: 7 },
      );
      mix(out, creak, t, 0.22);
    }
    const horn = filter(
      osc(2.2, { freq: 98, type: "saw", vibrato: 0.004, vibRate: 3, env: swell(0.8, 0.9, 2.2) }),
      { cut: 380 },
    );
    mix(out, horn, 3.0, 0.3);
  });

// --- Traps -------------------------------------------------------------------

// Marais: a tar puddle bubbles up from the floor.
const tarBubble = (r) => {
  const out = buf(0.75);
  mix(out, squelch(0.3, r, 200, 600, 90), 0, 0.6);
  mix(out, bloop(80, 220, 0.25), 0.05, 1);
  for (const t of [0.3, 0.42, 0.55])
    mix(out, bloop(180 + r() * 100, 380 + r() * 200, 0.08), t, 0.5);
  return out;
};

// Plaines: a gas cloud puffs out with a hiss...
const gasHiss = (r) => {
  const out = filter(noise(0.9, r, { env: swell(0.12, 0.5, 0.9) }), { type: "hp", cut: 3500 });
  return mix(out, filter(noise(0.15, r, { env: perc(0.005, 0.04) }), { cut: 800 }), 0, 0.8);
};

// ...and breathing it turns the controls around: a woozy "wah-wooo".
const woozyPitch = (t) =>
  520 * 2 ** ((-5 * Math.min(1, t / 0.8)) / 12) * (1 + 0.04 * Math.sin(2 * Math.PI * 5 * t));
const woozy = () => {
  const sec = 0.95;
  const f = woozyPitch;
  const out = osc(sec, { freq: f, type: "tri", env: swell(0.04, 0.35, sec) });
  mix(
    out,
    osc(sec, { freq: (t) => f(t) * 1.012, type: "tri", env: swell(0.04, 0.35, sec) }),
    0,
    0.7,
  );
  mix(out, osc(sec, { freq: (t) => f(t) * 1.5, env: swell(0.04, 0.35, sec) }), 0, 0.2);
  return reverb(out, { wet: 0.25, tail: 0.3 });
};

// Mines: a chimney glows hotter and hotter...
const chimneyGlow = (r) => {
  const out = filter(noise(1, r, { color: "pink", env: swell(0.8, 0.05, 1) }), {
    cut: glide(200, 1400, 0.95),
    q: 1.2,
  });
  for (const t of scatter(r, 14, 1, 0.03))
    mix(
      out,
      filter(noise(0.008, r, { env: perc(0.0005, 0.002) }), { type: "hp", cut: 2500 }),
      t,
      0.2 + t * 0.3,
    );
  return out;
};

// ...then bursts into flame: a soft "whoomph" and a crackling tail.
const fireBurst = (r) => {
  const out = filter(noise(0.8, r, { color: "pink", env: perc(0.01, 0.2) }), {
    cut: glide(3000, 400, 0.5),
  });
  mix(out, osc(0.3, { freq: glide(110, 50, 0.25), env: perc(0.005, 0.1) }), 0, 0.9);
  for (const t of scatter(r, 12, 0.6, 0.02))
    mix(
      out,
      filter(noise(0.008, r, { env: perc(0.0005, 0.002) }), { type: "hp", cut: 2500 }),
      0.15 + t,
      0.3,
    );
  return out;
};

// Port: a splat of oil on the screen, wet and slappy, with drips.
const oilSplash = (r) => {
  const out = filter(noise(0.12, r, { env: perc(0.002, 0.03) }), { cut: 1600 });
  mix(out, squelch(0.25, r, 250, 700, 100), 0.02, 0.8);
  const full = buf(0.55);
  mix(full, out);
  for (const t of [0.25, 0.38, 0.47])
    mix(full, bloop(700 + r() * 300, 1100 + r() * 300, 0.05), t, 0.3);
  return full;
};

// Constantine skids on oil: a cartoon "wheee" slide.
const slip = (r) => {
  const out = osc(0.45, { freq: glide(380, 950, 0.35), type: "tri", env: swell(0.02, 0.15, 0.45) });
  return mix(
    out,
    filter(noise(0.45, r, { env: swell(0.05, 0.3, 0.45) }), { type: "bp", cut: 2000, q: 1 }),
    0,
    0.2,
  );
};

// Constantine is stuck in goo: a stretchy, sagging squelch.
const slow = (r) => {
  const out = squelch(0.4, r, 600, 250, 160);
  return mix(
    out,
    osc(0.4, {
      freq: glide(220, 110, 0.35),
      vibrato: 0.05,
      vibRate: 12,
      env: swell(0.02, 0.2, 0.4),
    }),
    0,
    0.4,
  );
};

// Standing in fire: a short sizzle.
const burn = (r) =>
  filter(
    noise(0.25, r, {
      env: (t) => perc(0.005, 0.08)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 70 * t)),
    }),
    {
      type: "hp",
      cut: 3000,
    },
  );

// --- Families ----------------------------------------------------------------

const petroleSquelch = (r, v) => squelch(0.25, r, 260 + v * 60, 900, 110);

// Gaz: a cartoon bubble pop with a fizzy tail.
const gazPop = (r) => {
  const out = bloop(380, 1300, 0.07);
  mix(
    out,
    filter(noise(0.01, r, { env: perc(0.0005, 0.003) }), { type: "hp", cut: 1500 }),
    0.05,
    0.5,
  );
  const full = buf(0.3);
  mix(full, out);
  mix(
    full,
    filter(noise(0.22, r, { env: perc(0.01, 0.06) }), { type: "hp", cut: 5000 }),
    0.06,
    0.25,
  );
  return full;
};

// Charbon: stone grinding against stone...
const charbonGrind = (r) => {
  const sec = 0.3;
  const rough = Array.from({ length: 40 }, () => 0.4 + r() * 0.6);
  const out = filter(
    noise(sec, r, {
      color: "brown",
      env: (t) => swell(0.02, 0.1, sec)(t) * rough[Math.floor((t / sec) * 39)],
    }),
    { type: "bp", cut: 600, q: 1.5 },
  );
  return mix(out, osc(sec, { freq: 80, env: swell(0.02, 0.1, sec) }), 0, 0.4);
};

// ...and a sooty "kof kof".
const charbonCough = (r) => {
  const out = buf(0.45);
  for (const t of [0, 0.2]) {
    mix(
      out,
      filter(noise(0.14, r, { env: perc(0.004, 0.035) }), { type: "bp", cut: 950, q: 1.2 }),
      t,
      1,
    );
    mix(
      out,
      osc(0.1, { freq: glide(200, 150, 0.08), type: "tri", env: perc(0.004, 0.03) }),
      t,
      0.4,
    );
  }
  return out;
};

// Huile: a soft metallic clank...
const huileClank = (r) => {
  const out = buf(0.35);
  for (const [f, g, d] of [
    [520, 1, 0.08],
    [1340, 0.5, 0.05],
    [2210, 0.3, 0.035],
    [3110, 0.15, 0.025],
  ])
    mix(out, osc(0.35, { freq: f * (0.98 + r() * 0.04), env: perc(0.001, d) }), 0, g);
  mix(out, osc(0.1, { freq: glide(140, 80, 0.06), env: perc(0.001, 0.03) }), 0, 0.6);
  return out;
};

// ...and a puff of steam.
const huileSteam = (r) => {
  const out = filter(noise(0.6, r, { env: swell(0.05, 0.4, 0.6) }), { type: "hp", cut: 2500 });
  return mix(out, osc(0.5, { freq: 1800, env: swell(0.05, 0.3, 0.5) }), 0.02, 0.04);
};

export const SOUNDS = [
  { key: "amb-goudron", level: -27, loop: true, render: ambGoudron },
  { key: "amb-brumes", level: -27, loop: true, render: ambBrumes },
  { key: "amb-cendres", level: -27, loop: true, render: ambCendres },
  { key: "amb-rouille", level: -27, loop: true, render: ambRouille },
  { key: "tar-bubble", level: -17, render: tarBubble },
  { key: "gas-hiss", level: -19, render: gasHiss },
  { key: "woozy", level: -15, render: woozy },
  { key: "chimney-glow", level: -19, render: chimneyGlow },
  { key: "fire-burst", level: -14, render: fireBurst },
  { key: "oil-splash", level: -15, render: oilSplash },
  { key: "slip", level: -18, render: slip },
  { key: "slow", level: -18, render: slow },
  { key: "burn", level: -20, render: burn },
  { key: "petrole-squelch", level: -19, variants: 2, render: petroleSquelch },
  { key: "gaz-pop", level: -19, render: gazPop },
  { key: "charbon-grind", level: -20, render: charbonGrind },
  { key: "charbon-cough", level: -18, render: charbonCough },
  { key: "huile-clank", level: -19, render: huileClank },
  { key: "huile-steam", level: -20, render: huileSteam },
];
