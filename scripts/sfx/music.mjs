// Background music: looping tunes written as note tables and played on the
// synth in core.mjs. A tune renders a few seconds past its loop, then folds
// that overhang back onto its start, so the last chord's release and the
// reverb ring on into the next pass.
import {
  bell,
  buf,
  drive,
  echo,
  filter,
  fold,
  glide,
  horn,
  mix,
  noise,
  note,
  osc,
  perc,
  pluck,
  reverb,
  rng,
  swell,
} from "./core.mjs";

/** Rendered past the loop for release and reverb tails, then folded onto its start. */
const OVERHANG = 4;

/** A tune's layer gains; one place to hook in when balancing layers one at a time. */
const gains = (mix) => mix;

/** Each territory tier's loudest-window level: a little louder as layers pile up, not by much. */
const TIER_LEVELS = [-22, -20.5, -19];

// --- Voices ------------------------------------------------------------------

/**
 * A warm pad note: two detuned triangles and a quiet saw, through a lowpass
 * whose cutoff breathes with `cut(t)` (t in the tune's own time, so the sweep
 * stays continuous across notes).
 */
function pad(freq, sec, start, cut) {
  const out = buf(sec);
  const env = swell(1.2, 1.6, sec);
  for (const [detune, type, g] of [
    [-0.004, "tri", 0.5],
    [0.004, "tri", 0.5],
    [0.002, "saw", 0.18],
  ])
    mix(
      out,
      osc(sec, { freq: freq * (1 + detune), type, env, vibrato: 0.002, vibRate: 0.3 }),
      0,
      g,
    );
  return filter(out, { cut: (t) => cut(start + t) });
}

/** A round, low bass note: sine with a little triangle for edge on small speakers. */
const bass = (freq, sec) =>
  filter(
    mix(
      osc(sec, { freq, env: swell(0.03, 0.8, sec) }),
      osc(sec, { freq: freq * 2, type: "tri", env: perc(0.02, 0.5) }),
      0,
      0.25,
    ),
    { cut: 420 },
  );

/** The melody: a soft chime doubled by a pluck, so it speaks without ringing too bright. */
const chime = (freq, sec) =>
  filter(mix(bell(freq, sec + 1.2, 0.9), pluck(freq, sec + 1.2, 0.35), 0, 0.6), {
    cut: 3800,
  });

/** A felt-muffled frame drum, felt more than heard. */
const thump = () => osc(0.35, { freq: glide(95, 52, 0.18), env: perc(0.004, 0.11) });

/** A brushed shaker tick. */
const shaker = (r) =>
  filter(noise(0.08, r, { env: perc(0.004, 0.025) }), { type: "hp", cut: 6000 });

// --- Le Sanctuaire -------------------------------------------------------------
// The village at peace beside the Faille: D dorian at 80 bpm, 16 bars (48 s).
// The B natural of the dorian mode keeps it warm; the A major of the last bar
// (its C#) leans back into D minor and hides the loop point.

const SANCTUAIRE_BPM = 80;
const SANCTUAIRE_BEAT = 60 / SANCTUAIRE_BPM;
const SANCTUAIRE_BARS = 16;

/** Pad chords: [first bar, bars held, notes]. The lowest note is also the bass root. */
const SANCTUAIRE_CHORDS = [
  [0, 2, ["D3", "A3", "E4", "F4"]], // Dm add9
  [2, 2, ["Bb2", "F3", "A3", "D4"]], // Bbmaj7
  [4, 2, ["G2", "D3", "A3", "B3"]], // G add9, the dorian colour
  [6, 2, ["D3", "A3", "C4", "F4"]], // Dm7
  [8, 2, ["F2", "C3", "E3", "A3"]], // Fmaj7
  [10, 2, ["C3", "G3", "D4", "E4"]], // C add9
  [12, 2, ["Bb2", "F3", "A3", "D4"]], // Bbmaj7
  [14, 1, ["A2", "E3", "A3", "D4"]], // Asus4
  [15, 1, ["A2", "E3", "A3", "C#4"]], // A, back to Dm
];

/** Melody: [beat, note, beats]. Two 8-bar phrases, the second a little higher. */
const SANCTUAIRE_MELODY = [
  [0, "A4", 1.5],
  [1.5, "D5", 0.5],
  [2, "E5", 2],
  [4, "F5", 1],
  [5, "E5", 1],
  [6, "D5", 2],
  [8, "D5", 1.5],
  [9.5, "C5", 0.5],
  [10, "A4", 2],
  [13, "F4", 1],
  [14, "A4", 2],
  [16, "B4", 1.5],
  [17.5, "D5", 0.5],
  [18, "E5", 1],
  [19, "D5", 1],
  [20, "B4", 2],
  [22, "A4", 2],
  [24, "A4", 3],
  [28, "F4", 1],
  [29, "E4", 1],
  [30, "D4", 2],
  [32, "C5", 1.5],
  [33.5, "A4", 0.5],
  [34, "C5", 1],
  [35, "E5", 1],
  [36, "F5", 2],
  [38, "E5", 1],
  [39, "C5", 1],
  [40, "D5", 2],
  [42, "E5", 1],
  [43, "G5", 1],
  [44, "E5", 3],
  [47, "D5", 1],
  [48, "F5", 1.5],
  [49.5, "E5", 0.5],
  [50, "D5", 1],
  [51, "C5", 1],
  [52, "D5", 2],
  [54, "A4", 2],
  [56, "E5", 2],
  [58, "D5", 1],
  [59, "C#5", 1],
  [60, "A4", 3],
  [63, "E4", 1],
];

/** Chord-tone order of the music-box arpeggio, one per eighth note. */
const SANCTUAIRE_ARP = [0, 1, 2, 3, 2, 1, 2, 3];

/** Layer gains, before the generator sets the overall level. */
const SANCTUAIRE_MIX = { pad: 0.16, bass: 0.25, melody: 0.42, arp: 0.15, thump: 0.4, shaker: 0.15 };

function sanctuaire(r) {
  const loop = SANCTUAIRE_BARS * 4 * SANCTUAIRE_BEAT;
  const out = buf(loop + OVERHANG);
  // the pad opens and closes twice over the loop, in whole cycles so the seam is smooth
  const cut = (t) => 900 + 500 * Math.sin((2 * Math.PI * 2 * t) / loop);

  for (const [bar, bars, notes] of SANCTUAIRE_CHORDS) {
    const start = bar * 4 * SANCTUAIRE_BEAT;
    // held a little past the next chord, so the pads overlap instead of gapping
    const sec = bars * 4 * SANCTUAIRE_BEAT + 1.4;
    for (const n of notes) mix(out, pad(note(n), sec, start, cut), start, SANCTUAIRE_MIX.pad);
    const root = note(notes[0]);
    for (let b = 0; b < bars; b++) {
      const t = start + b * 4 * SANCTUAIRE_BEAT;
      mix(out, bass(root, 3.6 * SANCTUAIRE_BEAT), t, SANCTUAIRE_MIX.bass);
      // a soft fifth walking up on the last beat of every second bar
      if (b === bars - 1)
        mix(
          out,
          bass(root * 1.5, 0.9 * SANCTUAIRE_BEAT),
          t + 3 * SANCTUAIRE_BEAT,
          SANCTUAIRE_MIX.bass * 0.6,
        );
      for (let e = 0; e < 8; e++) {
        const tone = note(notes[SANCTUAIRE_ARP[e]]) * 2;
        mix(
          out,
          pluck(tone, 0.9, 0.22),
          t + e * SANCTUAIRE_BEAT * 0.5,
          SANCTUAIRE_MIX.arp * (e % 2 ? 0.7 : 1),
        );
      }
    }
  }

  // the tune, humanised a touch: slightly late and uneven, never early
  const melody = buf(loop + OVERHANG);
  for (const [beat, n, beats] of SANCTUAIRE_MELODY)
    mix(
      melody,
      chime(note(n), beats * SANCTUAIRE_BEAT),
      beat * SANCTUAIRE_BEAT + r() * 0.012,
      0.85 + r() * 0.15,
    );
  // a dotted-eighth echo, quieter than the note
  mix(
    out,
    echo(melody, { delay: SANCTUAIRE_BEAT * 0.75, feedback: 0.3, wet: 0.25, tail: 0 }),
    0,
    SANCTUAIRE_MIX.melody,
  );

  for (let bar = 0; bar < SANCTUAIRE_BARS; bar++) {
    const t = bar * 4 * SANCTUAIRE_BEAT;
    mix(out, thump(), t, SANCTUAIRE_MIX.thump);
    mix(out, thump(), t + 2.5 * SANCTUAIRE_BEAT, SANCTUAIRE_MIX.thump * 0.6);
    // the shaker joins after the opening phrase, and drops out as the loop comes round
    if (bar >= 4)
      for (const off of [1.5, 3.5])
        mix(out, shaker(r), t + off * SANCTUAIRE_BEAT, SANCTUAIRE_MIX.shaker * (0.7 + r() * 0.3));
  }

  return fold(reverb(out, { size: 0.86, damp: 0.45, wet: 0.45, tail: 0 }), loop);
}

// --- Marais de Goudron ---------------------------------------------------------
// The tar marsh under the fossil machines: E phrygian at 96 bpm, 8 bars (20 s),
// low and heavy, its F (the flat second) rubbing on the E pedal. Three tiers
// share the grid, the harmony and the base layers, so the game can crossfade
// from one to the next in step: each tier adds layers and drive on top.

const GOUDRON_BPM = 96;
const GOUDRON_BEAT = 60 / GOUDRON_BPM;
const GOUDRON_BARS = 8;

/** One chord per bar: [bass root, pad notes]. Ends on F, which falls back onto E. */
const GOUDRON_CHORDS = [
  ["E1", ["E3", "B3", "G3"]],
  ["E1", ["E3", "B3", "G3"]],
  ["F1", ["F3", "C4", "A3"]],
  ["E1", ["E3", "B3", "G3"]],
  ["E1", ["E3", "B3", "G3"]],
  ["C2", ["C3", "G3", "E3"]],
  ["D2", ["D3", "A3", "F3"]],
  ["F1", ["F3", "C4", "A3"]],
];

/** The horn line from tier 2: [beat, note, beats], low and slow. Tier 3 doubles it an octave up. */
const GOUDRON_MELODY = [
  [0, "E3", 2],
  [2, "G3", 1],
  [3, "F3", 1],
  [4, "E3", 3],
  [7, "B2", 1],
  [8, "C4", 1.5],
  [9.5, "B3", 0.5],
  [10, "A3", 2],
  [12, "G3", 2],
  [14, "F3", 2],
  [16, "E3", 1],
  [17, "G3", 1],
  [18, "B3", 2],
  [20, "C4", 2],
  [22, "E4", 1],
  [23, "D4", 1],
  [24, "D4", 1.5],
  [25.5, "C4", 0.5],
  [26, "A3", 2],
  [28, "F3", 1],
  [29, "G3", 1],
  [30, "F3", 2],
];

/** The tier-2 ostinato, one per eighth note: semitones above the bar's root (1 = the flat second). */
const GOUDRON_OSTINATO = [0, 0, 12, 0, 7, 0, 1, 0];

/** Layer gains, before the generator sets each tier's level. */
const GOUDRON_MIX = {
  drone: 0.12,
  pad: 0.12,
  bass: 0.4,
  kick: 0.55,
  clank: 0.3,
  ostinato: 0.2,
  snare: 1.2,
  horn: 0.16,
  hats: 0.8,
  lead: 0.13,
};

/** A tar-thick bass note: a saw whose lowpass gulps open on the attack, then sinks. */
const tarBass = (freq, sec) =>
  filter(osc(sec, { freq, type: "saw", env: perc(0.006, sec * 0.45) }), {
    cut: (t) => 140 + 700 * Math.exp(-t / 0.07),
    q: 2.2,
  });

/** A heavy sub kick. */
const kick = () =>
  mix(
    osc(0.5, { freq: glide(110, 38, 0.12), env: perc(0.003, 0.18) }),
    osc(0.03, { freq: 1800, type: "tri", env: perc(0.001, 0.006) }),
    0,
    0.25,
  );

/** A pipe struck in the marsh: low inharmonic partials, the sound of the fossil machines. */
function clank(freq) {
  const out = buf(1.6);
  for (const [ratio, g, d] of [
    [1, 1, 0.6],
    [2.76, 0.6, 0.35],
    [5.4, 0.35, 0.18],
    [8.93, 0.2, 0.1],
  ])
    mix(out, osc(1.6, { freq: freq * ratio, env: perc(0.001, d) }), 0, g);
  return out;
}

/** A dull snare: bandpassed noise over a short body tone. */
const snare = (r) =>
  mix(
    filter(noise(0.25, r, { env: perc(0.002, 0.07) }), { type: "bp", cut: 1700, q: 0.9 }),
    osc(0.12, { freq: glide(210, 160, 0.05), env: perc(0.002, 0.04) }),
    0,
    0.6,
  );

const hat = (r) => filter(noise(0.05, r, { env: perc(0.001, 0.012) }), { type: "hp", cut: 7000 });

/** Intensity tier 1..3: the base marsh, then the horn and backbeat, then everything driven hard. */
function goudron(tier) {
  const beat = GOUDRON_BEAT;
  const bar = 4 * beat;
  const loop = GOUDRON_BARS * bar;
  const total = loop + OVERHANG;
  const M = gains(GOUDRON_MIX);
  // fixed seeds, the same in every tier, so their shared layers line up sample for sample
  const rs = rng(301);
  const rh = rng(302);
  const out = buf(total);

  // the E pedal under everything: sub sine and a filtered saw, breathing once per loop
  const breath = (t) => 0.75 + 0.25 * Math.cos((2 * Math.PI * t) / loop);
  mix(out, osc(total, { freq: note("E2"), gain: breath }), 0, M.drone);
  mix(
    out,
    filter(osc(total, { freq: note("E2") * 1.003, type: "saw", gain: breath }), { cut: 220 }),
    0,
    M.drone * 0.6,
  );

  // tier 3 opens the pads up and drives the bass
  const padCut = tier >= 3 ? 1100 : 520;
  const low = buf(total);
  GOUDRON_CHORDS.forEach(([root, notes], i) => {
    const t0 = i * bar;
    for (const n of notes)
      mix(
        out,
        pad(note(n), bar + 1.2, t0, () => padCut),
        t0,
        M.pad,
      );
    const f = note(root) * 2;
    // the bass trudges on quarters, on eighths from tier 2
    const step = tier >= 2 ? beat / 2 : beat;
    for (let k = 0; k < bar / step - 1e-6; k++)
      mix(low, tarBass(f, step * 0.95), t0 + k * step, k % 2 && tier >= 2 ? 0.7 : 1);
    if (tier >= 2)
      GOUDRON_OSTINATO.forEach((semi, e) =>
        mix(out, tarBass(f * 2 * 2 ** (semi / 12), beat * 0.45), t0 + (e * beat) / 2, M.ostinato),
      );
  });
  mix(out, tier >= 3 ? drive(low, 2.5) : low, 0, M.bass);

  for (let b = 0; b < GOUDRON_BARS; b++) {
    const t = b * bar;
    // a slow heartbeat on 1 and 3; tier 3 adds the "and" of 2 and of 4
    const kicks = tier >= 3 ? [0, 1.5, 2, 3.5] : [0, 2];
    for (const k of kicks) mix(out, kick(), t + k * beat, M.kick * (k % 1 ? 0.7 : 1));
    if (tier >= 2) for (const k of [1, 3]) mix(out, snare(rs), t + k * beat, M.snare);
    if (tier >= 3)
      for (let s = 0; s < 16; s++)
        mix(out, hat(rh), t + (s * beat) / 4, M.hats * (s % 4 === 2 ? 1 : s % 2 ? 0.45 : 0.7));
    // a pipe struck every second bar, its echo carried across the swamp
    if (b % 2 === 1)
      mix(
        out,
        echo(clank(note(b === 7 ? "F2" : "E2")), {
          delay: beat * 0.75,
          feedback: 0.4,
          wet: 0.5,
          tail: 2,
        }),
        t + 3.5 * beat,
        M.clank,
      );
  }

  if (tier >= 2) {
    const horns = buf(total);
    for (const [at, n, beats] of GOUDRON_MELODY)
      mix(horns, horn(note(n), beats * beat * 0.95, { vibrato: 0.004 }), at * beat, 1);
    mix(out, horns, 0, M.horn);
    if (tier >= 3) {
      const lead = buf(total);
      for (const [at, n, beats] of GOUDRON_MELODY)
        mix(lead, horn(note(n) * 2, beats * beat * 0.9, { vibrato: 0.008 }), at * beat, 1);
      mix(out, drive(lead, 2), 0, M.lead);
    }
  }

  return fold(reverb(out, { size: 0.8, damp: 0.5, wet: 0.3, tail: 0 }), loop);
}

// --- Voices of the territory tunes ------------------------------------------------

/** A breathy flute: a sine with a late vibrato, and a breath of noise tuned to the note. */
function flute(r, freq, sec, vib = 0.007) {
  const out = osc(sec, {
    freq: (t) => freq * (1 + vib * Math.min(1, t / 0.35) * Math.sin(2 * Math.PI * 5 * t)),
    env: swell(0.07, 0.15, sec),
  });
  mix(out, osc(sec, { freq: freq * 2, env: swell(0.07, 0.15, sec) }), 0, 0.12);
  const breath = filter(noise(sec, r, { env: swell(0.04, 0.12, sec) }), {
    type: "bp",
    cut: freq * 2,
    q: 6,
  });
  return mix(out, breath, 0, 0.35);
}

/** An accordion reed: two detuned organ voices, pumped by the bellows. */
const reed = (freq, sec) =>
  filter(
    mix(
      osc(sec, { freq: freq * 0.997, type: "organ", env: swell(0.04, 0.1, sec) }),
      osc(sec, { freq: freq * 1.003, type: "saw", env: swell(0.04, 0.1, sec) }),
      0,
      0.35,
    ),
    { cut: Math.min(4000, freq * 6) },
  );

/** A fiddle: a bright saw with a vibrato that blooms, between a low cut and a high cut. */
const fiddle = (freq, sec) =>
  filter(
    filter(
      osc(sec, {
        freq: (t) => freq * (1 + 0.01 * Math.min(1, t / 0.25) * Math.sin(2 * Math.PI * 5.8 * t)),
        type: "saw",
        env: swell(0.05, 0.08, sec),
      }),
      { cut: 2600 },
    ),
    { type: "hp", cut: 280 },
  );

/** A drum skin: a sine dropping in pitch, with a slap of noise. */
const tom = (r, freq, decay = 0.2) =>
  mix(
    osc(decay * 4, { freq: glide(freq * 1.6, freq, 0.05), env: perc(0.002, decay) }),
    filter(noise(0.05, r, { env: perc(0.001, 0.012) }), { type: "bp", cut: freq * 6, q: 1 }),
    0,
    0.3,
  );

/** A clap: three quick bursts of bandpassed noise. */
function clap(r) {
  const out = buf(0.25);
  for (const [t, g] of [
    [0, 0.7],
    [0.011, 0.8],
    [0.022, 1],
  ])
    mix(
      out,
      filter(noise(t === 0.022 ? 0.2 : 0.01, r, { env: perc(0.001, t === 0.022 ? 0.05 : 0.004) }), {
        type: "bp",
        cut: 1300,
        q: 1.2,
      }),
      t,
      g,
    );
  return out;
}

/** A tambourine shake. */
const jingle = (r) => filter(noise(0.12, r, { env: perc(0.002, 0.04) }), { type: "hp", cut: 7500 });

/** Notes of a [time, note, length] table drawn into one buffer with `voice(freq, sec)`. */
function line(total, unit, notes, voice, { octave = 1, legato = 0.95 } = {}) {
  const out = buf(total);
  for (const [at, n, len] of notes)
    mix(out, voice(note(n) * octave, len * unit * legato), at * unit, 1);
  return out;
}

// --- Plaines Brumeuses ---------------------------------------------------------
// Grass under a gas mist that turns heads: F lydian in a swaying 3/4 at 120 bpm,
// 12 bars (18 s). The B natural (raised fourth) and the G-over-F chord keep it
// floating; the last bar's E major slips up a semitone onto F. Pads wobble like
// the Brumeux's dizziness; the waltz and the flute join with the tiers.

const BRUMES_BEAT = 0.5;
const BRUMES_BARS = 12;

/** One chord per bar: [bass, pad notes]. G over an F bass is the lydian colour. */
const BRUMES_CHORDS = [
  ["F2", ["F3", "A3", "C4", "E4"]],
  ["F2", ["F3", "A3", "C4", "E4"]],
  ["F2", ["G3", "B3", "D4"]],
  ["F2", ["G3", "B3", "D4"]],
  ["E2", ["E3", "G3", "B3", "D4"]],
  ["E2", ["E3", "G3", "B3", "D4"]],
  ["A1", ["A3", "C4", "E4", "G4"]],
  ["A1", ["A3", "C4", "E4", "G4"]],
  ["D2", ["D3", "F3", "A3", "C4"]],
  ["G1", ["G3", "B3", "D4"]],
  ["F2", ["F3", "A3", "C4", "E4"]],
  ["E2", ["E3", "G#3", "B3"]],
];

/** The flute from tier 2: [beat, note, beats]. Tier 3 doubles it an octave up. */
const BRUMES_MELODY = [
  [0, "C5", 2],
  [2, "A4", 1],
  [3, "B4", 2],
  [5, "C5", 1],
  [6, "D5", 2],
  [8, "B4", 1],
  [9, "A4", 3],
  [12, "G4", 2],
  [14, "B4", 1],
  [15, "E5", 3],
  [18, "C5", 2],
  [20, "E5", 1],
  [21, "A4", 3],
  [24, "F4", 1],
  [25, "A4", 1],
  [26, "D5", 1],
  [27, "B4", 3],
  [30, "A4", 2],
  [32, "C5", 1],
  [33, "G#4", 3],
];

const BRUMES_MIX = {
  haze: 0.045,
  bass: 0.3,
  glass: 0.15,
  wind: 0.2,
  waltz: 0.22,
  drum: 0.72,
  flute: 0.18,
  arp: 0.1,
  jingle: 0.4,
  high: 0.085,
};

function brumes(tier) {
  const beat = BRUMES_BEAT;
  const bar = 3 * beat;
  const loop = BRUMES_BARS * bar;
  const total = loop + OVERHANG;
  const M = gains(BRUMES_MIX);
  const rd = rng(401);
  const rf = rng(402);
  const rw = rng(403);
  const out = buf(total);

  // the mist itself: a breath of wind swelling three times a loop
  mix(
    out,
    filter(
      noise(total, rw, {
        color: "pink",
        gain: (t) => 0.6 + 0.4 * Math.cos((2 * Math.PI * 3 * t) / loop),
      }),
      {
        type: "bp",
        cut: 900,
        q: 1.5,
      },
    ),
    0,
    M.wind,
  );

  BRUMES_CHORDS.forEach(([root, notes], i) => {
    const t0 = i * bar;
    // a wide, slow vibrato on the pad: the ground seems to tilt
    for (const n of notes)
      mix(
        out,
        filter(
          osc(bar + 1.2, {
            freq: note(n),
            type: "tri",
            vibrato: 0.006,
            vibRate: 0.4 + (i % 3) * 0.1,
            env: swell(0.5, 1.0, bar + 1.2),
          }),
          { cut: 1400 },
        ),
        t0,
        M.haze,
      );
    mix(out, bass(note(root), bar * 0.95), t0, M.bass);
    // glass chimes, a chord tone high up, every other bar
    if (i % 2 === 0)
      mix(
        out,
        echo(bell(note(notes[1]) * 4, 1.5, 0.8), {
          delay: beat * 1.5,
          feedback: 0.45,
          wet: 0.5,
          tail: 2,
        }),
        t0 + beat,
        M.glass,
      );
    if (tier >= 2) {
      // the waltz: a low pluck on 1, the chord on 2 and 3
      mix(out, pluck(note(root) * 2, 0.6, 0.18), t0, M.waltz * 1.4);
      for (const k of [1, 2])
        for (const n of notes) mix(out, pluck(note(n), 0.4, 0.12), t0 + k * beat, M.waltz * 0.6);
      mix(out, tom(rd, 90, 0.18), t0, M.drum);
      mix(out, tom(rd, 220, 0.06), t0 + 2 * beat, M.drum * 0.35);
    }
    if (tier >= 3) {
      // swirling eighths over the chord, and a tambourine on every eighth
      for (let e = 0; e < 6; e++) {
        const n = notes[[0, 1, 2, notes.length - 1, 2, 1][e] % notes.length];
        mix(out, bell(note(n) * 2, 0.6, 0.25), t0 + (e * beat) / 2, M.arp * (e % 2 ? 0.7 : 1));
        mix(out, jingle(rd), t0 + (e * beat) / 2, M.jingle * (e % 2 ? 0.5 : 1));
      }
    }
  });

  if (tier >= 2) {
    mix(
      out,
      line(total, beat, BRUMES_MELODY, (f, sec) => flute(rf, f, sec)),
      0,
      M.flute,
    );
    if (tier >= 3)
      mix(
        out,
        line(total, beat, BRUMES_MELODY, (f, sec) => flute(rf, f, sec, 0.012), {
          octave: 2,
          legato: 0.85,
        }),
        0,
        M.high,
      );
  }

  return fold(reverb(out, { size: 0.88, damp: 0.3, wet: 0.5, tail: 0 }), loop);
}

// --- Mines de Cendres ------------------------------------------------------------
// The coal galleries, an anvil and embers in the dark: C phrygian
// dominant (C Db E F G Ab Bb, the scale of heat) in a limping 7/8 counted
// 2+2+3, an eighth every 0.2 s, 14 bars (19.6 s). Low brass and taiko set
// the work rhythm; toms and shaker join in as the tiers rise.

const CENDRES_EIGHTH = 0.2;
const CENDRES_BARS = 14;
/** The accented eighths of a 7/8 bar: 2+2+3. */
const CENDRES_ACCENTS = [0, 2, 4];

const CENDRES_CHORDS = [
  ["C2", ["C3", "E3", "G3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["Db2", ["Db3", "F3", "Ab3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["F2", ["F3", "Ab3", "C4"]],
  ["Db2", ["Db3", "F3", "Ab3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["Db2", ["Db3", "F3", "Ab3"]],
  ["C2", ["C3", "E3", "G3"]],
  ["Bb1", ["Bb2", "Db3", "F3"]],
  ["Db2", ["Db3", "F3", "Ab3"]],
];

/** The calm flute hints at the brass theme, leaving space for the plucked strings. */
const CENDRES_FLUTE = [
  [0, "C4", 4],
  [4, "E4", 6],
  [14, "Db4", 6],
  [21, "C4", 5],
  [30, "E4", 5],
  [35, "G4", 6],
  [42, "Ab4", 4],
  [46, "C5", 3],
  [49, "Ab4", 5],
  [56, "G4", 7],
  [67, "E4", 3],
  [70, "F4", 5],
  [77, "E4", 6],
  [84, "F4", 4],
  [91, "Db4", 7],
];

/** The brass from tier 2: [eighth, note, eighths]. Tier 3 doubles it an octave up. */
const CENDRES_MELODY = [
  [0, "C4", 2],
  [2, "Db4", 2],
  [4, "E4", 3],
  [7, "F4", 2],
  [9, "E4", 2],
  [11, "Db4", 3],
  [14, "C4", 4],
  [18, "Ab3", 3],
  [21, "G3", 7],
  [28, "E4", 2],
  [30, "F4", 2],
  [32, "G4", 3],
  [35, "Ab4", 2],
  [37, "G4", 2],
  [39, "F4", 3],
  [42, "F4", 2],
  [44, "Ab4", 2],
  [46, "C5", 3],
  [49, "Db5", 4],
  [53, "C5", 3],
  [56, "G4", 7],
  [67, "E4", 3],
  [70, "F4", 2],
  [72, "E4", 2],
  [74, "Db4", 3],
  [77, "C4", 7],
  [84, "Bb3", 2],
  [86, "Db4", 2],
  [88, "F4", 3],
  [91, "F4", 4],
  [95, "Db4", 3],
];

/** The tier-2 bass riff, one per eighth: semitones above the bar's root (1 = the flat second). */
const CENDRES_RIFF = [0, null, 0, 12, 0, 1, null];

const CENDRES_MIX = {
  drone: 0.063,
  taiko: 0.6,
  anvil: 0.12,
  strings: 0.24,
  flute: 0.2,
  bass: 0.45,
  toms: 0.35,
  riff: 0.18,
  brass: 0.14,
  shaker: 0.35,
  lead: 0.08,
};

function cendres(tier) {
  const e8 = CENDRES_EIGHTH;
  const bar = 7 * e8;
  const loop = CENDRES_BARS * bar;
  const total = loop + OVERHANG;
  const M = gains(CENDRES_MIX);
  const rt = rng(501);
  const rh = rng(502);
  const out = buf(total);

  // the galleries hum: a low brass drone on C and G, glowing once a loop like an ember
  const glow = (t) => 0.7 + 0.3 * Math.cos((2 * Math.PI * t) / loop);
  for (const [n, g] of [
    ["C2", 1],
    ["G2", 0.6],
  ])
    mix(
      out,
      filter(osc(total, { freq: note(n), type: "soft", gain: glow }), { cut: 380 }),
      0,
      M.drone * g,
    );

  // A single anvil strike on the last accent of the opening bar.
  mix(out, clank(note("A5")), 4 * e8, M.anvil);

  if (tier === 1) {
    const rf = rng(503);
    mix(
      out,
      line(total, e8, CENDRES_FLUTE, (f, sec) => flute(rf, f, sec)),
      0,
      M.flute,
    );
    mix(out, pluck(note("Ab4"), 1.4, 0.28), loop - e8, M.strings);
  }

  const low = buf(total);
  const riff = buf(total);
  CENDRES_CHORDS.forEach(([root, notes], i) => {
    const t0 = i * bar;
    const f = note(root);
    for (const a of CENDRES_ACCENTS) {
      mix(out, tom(rt, 55, 0.3), t0 + a * e8, M.taiko * (a === 0 ? 1 : 0.65));
      mix(low, bass(f, (a === 4 ? 3 : 2) * e8 * 0.9), t0 + a * e8, 1);
    }
    if (tier === 1) {
      notes.forEach((n, j) => {
        mix(out, pluck(note(n) * 2, 1.4, 0.28), t0 + CENDRES_ACCENTS[j] * e8, M.strings);
      });
    } else {
      for (const [e, semi] of CENDRES_RIFF.entries())
        if (semi !== null) mix(riff, tarBass(f * 2 * 2 ** (semi / 12), e8 * 0.9), t0 + e * e8, 1);
      for (const [e, fr] of [
        [3, 140],
        [5, 110],
        [6, 95],
      ])
        mix(out, tom(rt, fr, 0.12), t0 + e * e8, M.toms);
      // the chord, struck short on the accents like sparks off the brass
      for (const n of notes) mix(out, horn(note(n), e8 * 1.2), t0, M.brass * 0.4);
    }
    if (tier >= 3)
      for (let k = 0; k < 14; k++)
        mix(out, jingle(rh), t0 + (k * e8) / 2, M.shaker * (k % 2 ? 0.5 : 1));
  });
  mix(out, low, 0, M.bass);
  mix(out, tier >= 3 ? drive(riff, 2.5) : riff, 0, M.riff);

  if (tier >= 2) {
    mix(
      out,
      line(total, e8, CENDRES_MELODY, (f, sec) => horn(f, sec)),
      0,
      M.brass,
    );
    if (tier >= 3)
      mix(
        out,
        drive(
          line(total, e8, CENDRES_MELODY, (f, sec) => horn(f, sec, { vibrato: 0.01 }), {
            octave: 2,
          }),
          2,
        ),
        0,
        M.lead,
      );
  }

  return fold(reverb(out, { size: 0.84, damp: 0.6, wet: 0.35, tail: 0 }), loop);
}

// --- Port Rouillé ----------------------------------------------------------------
// The rusted harbour: G minor in a rolling 6/8 shanty, a dotted quarter at 72
// bpm, 12 bars (20 s). An accordion and a distant foghorn first; then the
// fiddle, the stomp and the oom-pah of a crew hauling the cable; then it
// all drives hard. The D major of the last bar (its F#) hauls back to G minor.

const ROUILLE_EIGHTH = 60 / 72 / 3;
const ROUILLE_BARS = 12;

const ROUILLE_CHORDS = [
  ["G1", ["G3", "Bb3", "D4"]],
  ["G1", ["G3", "Bb3", "D4"]],
  ["C2", ["C4", "Eb4", "G3"]],
  ["G1", ["G3", "Bb3", "D4"]],
  ["Eb2", ["Eb3", "G3", "Bb3"]],
  ["F2", ["F3", "A3", "C4"]],
  ["Bb1", ["Bb3", "D4", "F3"]],
  ["D2", ["D3", "F#3", "A3"]],
  ["G1", ["G3", "Bb3", "D4"]],
  ["C2", ["C4", "Eb4", "G3"]],
  ["Eb2", ["Eb3", "G3", "Bb3"]],
  ["D2", ["D3", "F#3", "A3"]],
];

/** The fiddle from tier 2: [eighth, note, eighths]. Tier 3 doubles it an octave up. */
const ROUILLE_MELODY = [
  [0, "D4", 2],
  [2, "G4", 1],
  [3, "G4", 2],
  [5, "A4", 1],
  [6, "Bb4", 3],
  [9, "A4", 1],
  [10, "G4", 2],
  [12, "G4", 2],
  [14, "Eb4", 1],
  [15, "C4", 3],
  [18, "D4", 3],
  [21, "G4", 1],
  [22, "Bb4", 2],
  [24, "Bb4", 2],
  [26, "G4", 1],
  [27, "Eb4", 3],
  [30, "F4", 2],
  [32, "A4", 1],
  [33, "C5", 3],
  [36, "D5", 3],
  [39, "C5", 1],
  [40, "Bb4", 2],
  [42, "A4", 3],
  [45, "F#4", 3],
  [48, "G4", 2],
  [50, "Bb4", 1],
  [51, "D5", 3],
  [54, "C5", 2],
  [56, "Bb4", 1],
  [57, "G4", 3],
  [60, "Bb4", 2],
  [62, "G4", 1],
  [63, "Eb4", 3],
  [66, "D4", 3],
  [69, "F#4", 2],
  [71, "A4", 1],
];

const ROUILLE_MIX = {
  accordion: 0.07,
  bass: 0.42,
  foghorn: 0.21,
  buoy: 0.13,
  pump: 0.145,
  stomp: 0.6,
  fiddle: 0.32,
  clap: 0.8,
  jingle: 0.55,
  high: 0.15,
};

function rouille(tier) {
  const e8 = ROUILLE_EIGHTH;
  const bar = 6 * e8;
  const loop = ROUILLE_BARS * bar;
  const total = loop + OVERHANG;
  const M = gains(ROUILLE_MIX);
  const rs = rng(601);
  const out = buf(total);

  const low = buf(total);
  ROUILLE_CHORDS.forEach(([root, notes], i) => {
    const t0 = i * bar;
    const f = note(root) * 2;
    // the accordion breathes with the bellows, in and out over each bar
    for (const n of notes) mix(out, reed(note(n), bar * 0.98), t0, M.accordion);
    // an upright bass on the two big beats of the 6/8
    mix(low, pluck(f, 1, 0.3), t0, 1);
    mix(low, pluck(f * (i % 2 ? 1.5 : 1), 1, 0.3), t0 + 3 * e8, 0.7);
    // a bell buoy rocking every other bar
    if (i % 2 === 1) mix(out, bell(note("D5"), 2, 1.2), t0 + 3 * e8, M.buoy);
    if (tier >= 2) {
      // the crew: chord stabs off the beat, a stomp on the big beats
      for (const e of [1, 2, 4, 5])
        for (const n of notes) mix(out, reed(note(n), e8 * 0.6), t0 + e * e8, M.pump);
      for (const e of [0, 3]) mix(out, tom(rs, 70, 0.15), t0 + e * e8, M.stomp);
    }
    if (tier >= 3) {
      mix(out, clap(rs), t0 + 3 * e8, M.clap);
      for (const e of [2, 5]) mix(out, tom(rs, 80, 0.1), t0 + e * e8, M.stomp * 0.5);
      for (let e = 0; e < 6; e++) mix(out, jingle(rs), t0 + e * e8, M.jingle * (e % 3 ? 0.5 : 1));
      // a fill on the last bar hauls the crew back round to the top
      if (i === ROUILLE_BARS - 1)
        for (const [e, fr] of [
          [3, 95],
          [4, 120],
          [5, 150],
        ])
          mix(out, tom(rs, fr, 0.12), t0 + e * e8, M.stomp * 0.8);
    }
  });
  mix(out, filter(tier >= 3 ? drive(low, 2) : low, { cut: 900 }), 0, M.bass);

  // the foghorn, far out, twice a loop
  for (const t of [2 * bar, 8 * bar])
    mix(out, filter(horn(note("G1"), 3.2, { vibrato: 0.002 }), { cut: 300 }), t, M.foghorn);

  if (tier >= 2) {
    mix(out, line(total, e8, ROUILLE_MELODY, fiddle), 0, M.fiddle);
    if (tier >= 3)
      mix(
        out,
        drive(line(total, e8, ROUILLE_MELODY, fiddle, { octave: 2, legato: 0.8 }), 1.5),
        0,
        M.high,
      );
  }

  return fold(reverb(out, { size: 0.82, damp: 0.5, wet: 0.3, tail: 0 }), loop);
}

/** A tune's tiers as sound entries `music-<id>-<tier>`, quietest first. */
const tiers = (id, render) =>
  TIER_LEVELS.map((level, i) => ({
    key: `music-${id}-${i + 1}`,
    level,
    loop: true,
    render: () => render(i + 1),
  }));

export const SOUNDS = [
  { key: "music-sanctuaire", level: -20, loop: true, render: sanctuaire },
  ...tiers("goudron", goudron),
  ...tiers("brumes", brumes),
  ...tiers("cendres", cendres),
  ...tiers("rouille", rouille),
];
