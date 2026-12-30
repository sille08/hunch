// Every sound in the game, played by the browser itself. They are original, in the style of well-known meme sounds:
// the famous clips belong to other people, and this site is public. So there are no audio files to load or license.
// Each one gets an audio context, the node to play into, and the time to start.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const noises = new WeakMap();
const curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3));

function fade(ctx, out, t, len, gain, attack = 0.008) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(out);
  return g;
}

/** A note that dies away, like a plucked string. `to` slides it to another pitch. */
function pluck(ctx, out, t, freq, len, { type = 'triangle', gain = 0.2, to, attack } = {}) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + len);
  osc.connect(fade(ctx, out, t, len, gain, attack));
  osc.start(t);
  osc.stop(t + len + 0.02);
  return osc;
}

/** A note held at one level, like a horn. */
function hold(ctx, out, t, freq, len, { type = 'sawtooth', gain = 0.1, to, wobble = 0 } = {}) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.linearRampToValueAtTime(to, t + len);
  if (wobble) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 6;
    depth.gain.value = freq * wobble;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + len);
  }
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.setValueAtTime(gain, t + len - 0.05);
  g.gain.linearRampToValueAtTime(0, t + len);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

/** A burst of noise, for drums and scratches. */
function hiss(ctx, out, t, len, { type = 'highpass', freq = 7000, to, q = 0.7, gain = 0.1, attack = 0.003 } = {}) {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  source.buffer = buffer;
  source.loop = true;
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, t + len);
  source.connect(filter).connect(fade(ctx, out, t, len, gain, attack));
  source.start(t, Math.random() * 0.5);
  source.stop(t + len + 0.02);
}

function lowpass(ctx, out, freq) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  filter.connect(out);
  return filter;
}

const kick = (c, o, t, gain = 0.4) => pluck(c, o, t, 130, 0.22, { type: 'sine', gain, to: 45 });
const snare = (c, o, t, gain = 0.2) => (hiss(c, o, t, 0.16, { type: 'bandpass', freq: 1900, gain }), pluck(c, o, t, 210, 0.1, { gain: gain * 0.7, to: 150 }));
const shaker = (c, o, t, gain = 0.03) => hiss(c, o, t, 0.06, { gain });
/** Like a marimba: a soft low note with a short, bright knock on top. */
function marimba(c, o, t, note, gain = 0.14, len = 0.45) {
  pluck(c, o, t, midi(note), len, { type: 'sine', gain });
  pluck(c, o, t, midi(note + 24), 0.09, { type: 'sine', gain: gain * 0.35 });
}
const tune = (notes, len, opts) => (c, o, t) => notes.forEach(([note, at, l = len]) => pluck(c, o, t + at, midi(note), l, opts));

export const EFFECTS = {
  join: tune([[72, 0, 0.09], [79, 0.08, 0.14]]),
  tick: tune([[81, 0, 0.05]]),
  intro(c, o, t) {
    hiss(c, o, t, 0.5, { type: 'bandpass', freq: 400, to: 5000, q: 1.5, gain: 0.16, attack: 0.4 });
    tune([[64, 0.4], [67, 0.52], [71, 0.64], [76, 0.76, 0.4]], 0.16)(c, o, t);
  },
  /** A drum roll, then a fanfare. */
  win(c, o, at) {
    const t = at + 0.8;
    for (let i = 0; i < 15; i++) snare(c, o, at + i * 0.05, 0.04 + i * 0.008);
    tune([[72, 0, 0.14], [72, 0.16, 0.08], [72, 0.26, 0.08], [77, 0.36, 0.2], [76, 0.58, 0.14], [77, 0.74, 0.14], [81, 0.9, 0.9]])(c, o, t);
    tune([[65, 0.9], [69, 0.9], [72, 0.9]], 0.9, { gain: 0.1 })(c, o, t);
    hiss(c, o, t + 0.9, 1.4, { freq: 5000, gain: 0.12 });
  },

  // ---- when time runs out ----
  /** One huge, deep thud with an echo. */
  boom(c, o, t) {
    const drive = c.createWaveShaper();
    drive.curve = curve;
    const level = c.createGain();
    level.gain.value = 0.55;
    drive.connect(level).connect(o);
    for (const [at, gain] of [[0, 0.9], [0.24, 0.16], [0.46, 0.06]]) {
      pluck(c, drive, t + at, 120, 1, { type: 'sine', gain, to: 36, attack: 0.004 });
      hiss(c, drive, t + at, 0.3, { type: 'lowpass', freq: 900, to: 90, gain: gain * 0.6 });
    }
  },
  /** A needle dragged off a record. */
  scratch(c, o, t) {
    for (const [at, len, freq, to] of [[0, 0.13, 700, 3600], [0.14, 0.12, 3200, 600], [0.28, 0.42, 900, 5200]]) {
      hiss(c, o, t + at, len, { type: 'bandpass', freq, to, q: 3, gain: 2.2, attack: 0.02 });
      hold(c, o, t + at, freq / 4, len, { gain: 0.1, to: to / 4 });
    }
  },
  /** A game show’s wrong-answer buzzer. */
  buzzer(c, o, t) {
    const soft = lowpass(c, o, 1800);
    for (const [at, len] of [[0, 0.2], [0.28, 0.55]]) for (const freq of [98, 104, 196]) hold(c, soft, t + at, freq, len, { type: 'square', gain: 0.09 });
  },

  // ---- when the answer shows ----
  /** A stadium horn, for when everyone got it. */
  airhorn(c, o, t) {
    const soft = lowpass(c, o, 3800);
    for (const [at, len] of [[0, 0.13], [0.18, 0.13], [0.36, 0.13], [0.56, 0.75]])
      for (const freq of [466, 471, 587, 698]) hold(c, soft, t + at, freq * 1.03, len, { gain: 0.15, to: freq });
  },
  /** Wah, wah, wah, waaah, for when nobody did. */
  trombone(c, o, t) {
    const soft = lowpass(c, o, 1100);
    for (const [note, at, len] of [[62, 0, 0.32], [61, 0.38, 0.32], [60, 0.76, 0.32], [59, 1.14, 1.1]])
      for (const detune of [1, 1.004]) hold(c, soft, t + at, midi(note) * detune, len, { gain: 0.15, to: midi(note - (len > 1 ? 0.8 : 0.3)) * detune, wobble: len > 1 ? 0.025 : 0 });
  },
  /** For when nobody answered at all. */
  crickets(c, o, t) {
    for (const at of [0, 0.62, 1.24]) for (let i = 0; i < 4; i++) pluck(c, o, t + at + i * 0.055, 4300 + i * 40, 0.045, { type: 'sine', gain: 0.25 });
  },
  /** The usual one: a warm, rising chime that suits both right and wrong answers. */
  chime(c, o, t) {
    [60, 67, 72, 76, 79].forEach((note, i) => marimba(c, o, t + i * 0.09, note, 0.2, 0.7));
    for (const note of [72, 76, 79, 84]) pluck(c, o, t + 0.5, midi(note), 1.3, { type: 'sine', gain: 0.09, attack: 0.02 });
    pluck(c, o, t + 0.5, midi(48), 1, { gain: 0.16 });
    hiss(c, o, t + 0.5, 0.9, { freq: 8000, gain: 0.03 });
  },
  /** A cartoon spring. */
  boing(c, o, t) {
    const osc = pluck(c, o, t, 150, 0.9, { type: 'triangle', gain: 0.4, to: 420 });
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.setValueAtTime(22, t);
    lfo.frequency.linearRampToValueAtTime(9, t + 0.9);
    depth.gain.setValueAtTime(110, t);
    depth.gain.linearRampToValueAtTime(10, t + 0.9);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + 0.92);
  },
  tada(c, o, t) {
    const soft = lowpass(c, o, 3000);
    for (const [at, len] of [[0, 0.12], [0.16, 0.9]]) for (const n of [60, 64, 67, 72]) hold(c, soft, t + at, midi(n), len, { gain: 0.06 });
    hiss(c, o, t + 0.16, 1, { freq: 5000, gain: 0.12 });
  },

  // ---- when the scores show ----
  /** A quick run up, then two bright notes. The music comes in behind it. */
  scores(c, o, t) {
    [67, 69, 71, 72, 74, 76].forEach((note, i) => marimba(c, o, t + i * 0.055, note, 0.13, 0.25));
    for (const [at, len, notes] of [[0.38, 0.2, [71, 74, 79]], [0.6, 1, [72, 76, 79, 84]]]) for (const note of notes) pluck(c, o, t + at, midi(note), len, { gain: 0.09 });
    kick(c, o, t + 0.6, 0.3);
    hiss(c, o, t + 0.6, 0.8, { freq: 6000, gain: 0.06 });
  },
};

const LATE = ['boom', 'scratch', 'buzzer'];

/** What to play when an answer shows. `late` means the clock ran out. The sounds for that take turns, so a joke is not repeated straight away. */
export function revealSounds({ options, type }, number, late) {
  const count = (list) => list.reduce((sum, o) => sum + (o.count ?? 0), 0);
  const all = count(options);
  const right = count(options.filter((o) => o.correct));
  const reveal = !all ? 'crickets' : type === 'poll' ? 'chime' : !right ? 'trombone' : right === all && all > 1 ? 'airhorn' : 'chime';
  return late ? [LATE[number % LATE.length], reveal] : [reveal];
}

// ---- music: short loops, written as beats in a bar ----

const CHORDS = { C: [60, 64, 67], G: [59, 62, 67], Am: [57, 60, 64], F: [57, 60, 65], Dm: [57, 62, 65], E: [56, 59, 64], Em: [59, 64, 67] };
const BASS = { C: 36, G: 43, Am: 45, F: 41, Dm: 38, E: 40, Em: 40 };

export const MUSIC = {
  /** Easy-going island music while people join, and between questions. */
  lobby: {
    bpm: 104, bars: 8,
    bar(c, o, t, beat, n) {
      const chord = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'][n];
      const melody = [
        [[76, 0], [79, 1], [76, 1.5], [72, 2.5]], [[74, 0], [79, 1], [74, 2], [71, 3]],
        [[72, 0], [76, 1], [81, 1.5], [79, 2.5]], [[77, 0], [76, 1], [72, 2]],
        [[76, 0], [79, 1], [84, 1.5], [79, 2.5]], [[83, 0], [79, 1], [74, 2], [79, 3]],
        [[81, 0], [77, 1], [76, 1.5], [74, 2.5]], [[74, 0], [71, 1], [74, 2], [79, 3], [77, 3.5]],
      ][n];
      for (const [note, at] of melody) marimba(c, o, t + at * beat, note, 0.13);
      for (const at of [0.5, 1.5, 2, 2.5, 3.5]) CHORDS[chord].forEach((note, i) => pluck(c, o, t + at * beat + i * 0.012, midi(note), 0.22, { gain: 0.045 }));
      for (const [at, up] of [[0, 0], [1.5, 7], [2, 0], [3, 7]]) pluck(c, o, t + at * beat, midi(BASS[chord] + up), 0.5, { gain: 0.2 });
      for (let i = 0; i < 8; i++) shaker(c, o, t + i * 0.5 * beat, i % 2 ? 0.035 : 0.018);
      kick(c, o, t, 0.25);
      kick(c, o, t + 2 * beat, 0.25);
    },
  },
  /** Thinking music: a sneaky bass and a ticking clock, leaving room to talk. It speeds up for the last seconds. */
  think: {
    bpm: 112, bars: 8,
    bar(c, o, t, beat, n) {
      const chord = ['Am', 'Am', 'Dm', 'Am', 'F', 'Dm', 'E', 'E'][n];
      const [a, b, d] = CHORDS[chord];
      [[0, 0], [0.75, 0], [1.5, 7], [2, 12], [3, 7], [3.5, 3]].forEach(([at, up]) => pluck(c, o, t + at * beat, midi(BASS[chord] + (up === 3 && chord !== 'Am' && chord !== 'Dm' ? 4 : up)), 0.24, { gain: 0.24 }));
      [a, d, b + 12, d, a + 12, d, b + 12, d].forEach((note, i) => (i + n) % 4 !== 3 && marimba(c, o, t + i * 0.5 * beat, note + 12, 0.07, 0.25));
      for (let i = 0; i < 4; i++) pluck(c, o, t + i * beat, i % 2 ? 1500 : 2000, 0.035, { type: 'sine', gain: 0.05 });
      for (let i = 0; i < 8; i++) shaker(c, o, t + (i * 0.5 + (i % 2 ? 0.06 : 0)) * beat, 0.02);
      kick(c, o, t, 0.28);
      kick(c, o, t + 2.5 * beat, 0.2);
      hiss(c, o, t + beat, 0.05, { type: 'bandpass', freq: 2400, q: 3, gain: 0.16 });
      hiss(c, o, t + 3 * beat, 0.05, { type: 'bandpass', freq: 2400, q: 3, gain: 0.16 });
    },
  },
  /** A dance beat for the winners. */
  party: {
    bpm: 124, bars: 8,
    bar(c, o, t, beat, n) {
      const chord = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'][n];
      const hook = [
        [[81, 0], [81, 0.75], [79, 1.5], [77, 2.5]], [[79, 0], [79, 0.75], [77, 1.5], [74, 2.5]],
        [[76, 0], [76, 0.75], [79, 1.5], [83, 2.5]], [[84, 0], [83, 1], [81, 2]],
        [[81, 0], [81, 0.75], [84, 1.5], [81, 2.5]], [[83, 0], [79, 0.75], [83, 1.5], [86, 2.5]],
        [[84, 0], [79, 1], [84, 2], [88, 3]], [[84, 0], [79, 0.5], [76, 1], [72, 1.5]],
      ][n];
      const soft = lowpass(c, o, 2600);
      for (const [note, at] of hook) pluck(c, soft, t + at * beat, midi(note), 0.35, { type: 'square', gain: 0.07 });
      for (const at of [0.5, 1.5, 2.5, 3.5]) {
        for (const note of CHORDS[chord]) pluck(c, soft, t + at * beat, midi(note), 0.25, { type: 'sawtooth', gain: 0.04 });
        pluck(c, o, t + at * beat, midi(BASS[chord]), 0.24, { gain: 0.24 });
        hiss(c, o, t + at * beat, 0.09, { gain: 0.06 });
      }
      for (let i = 0; i < 4; i++) kick(c, o, t + i * beat, 0.42);
      snare(c, o, t + beat, 0.16);
      snare(c, o, t + 3 * beat, 0.16);
    },
  },
};

/** Draws a loop into memory. It is played twice and the second time is kept, so notes that ring past the end carry over to the start. */
export async function renderMusic(name, rate) {
  const { bpm, bars, bar } = MUSIC[name];
  const beat = 60 / bpm;
  const size = Math.round(bars * 4 * beat * rate);
  const ctx = new OfflineAudioContext(1, size * 2, rate);
  for (let n = 0; n < bars * 2; n++) bar(ctx, ctx.destination, n * 4 * beat, beat, n % bars);
  const both = await ctx.startRendering();
  const loop = ctx.createBuffer(1, size, rate);
  loop.copyToChannel(both.getChannelData(0).subarray(size), 0);
  return loop;
}
