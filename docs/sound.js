// Plays the music and effects in tunes.js on the big screen. Phones stay silent.
import { EFFECTS, MUSIC, renderMusic } from './tunes.js';

const KEY = 'hunch-sound';
const LEVELS = { on: 'Music and sounds', effects: 'Sounds only', off: 'Sound off' };
const MUSIC_VOLUME = 0.8;
const loops = {};
let level = LEVELS[localStorage.getItem(KEY)] ? localStorage.getItem(KEY) : 'on';
let ctx;
let out;
let wanted = null; // the music this screen asks for, even while it is switched off
let playing = null;

export const soundLabel = () => LEVELS[level];
export function changeSound() {
  const all = Object.keys(LEVELS);
  level = all[(all.indexOf(level) + 1) % all.length];
  localStorage.setItem(KEY, level);
  if (level === 'off' && out) out.gain.value = 0; // Also cuts off an effect that is still playing.
  else if (out) out.gain.value = 1;
  play();
  return LEVELS[level];
}

/** Browsers allow no sound until someone clicks, as after a reload. Sounds asked for before then are skipped, not saved up. */
function ready() {
  if (level === 'off' || !(navigator.userActivation?.hasBeenActive ?? true)) return false;
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    // Keeps loud moments from crackling when several sounds land together.
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    // Drawn now, so each tune starts on time when its screen comes.
    for (const name in MUSIC) loops[name] = renderMusic(name, ctx.sampleRate);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return true;
}
for (const type of ['click', 'keydown']) addEventListener(type, () => wanted && !playing && play());

export function sound(name, delay = 0) {
  if (ready()) EFFECTS[name](ctx, out, ctx.currentTime + 0.02 + delay);
}

/** Changes the background music. Asking for the music that is already playing leaves it alone; `null` stops it. */
export function music(name, delay = 0) {
  wanted = name;
  play(delay);
}

/** The last seconds of a question. */
export function hurryMusic() {
  playing?.source.playbackRate.setTargetAtTime(1.18, ctx.currentTime, 0.2);
}

async function play(delay = 0) {
  const name = level === 'on' ? wanted : null;
  if (playing && playing.name !== name) {
    const { source, gain } = playing;
    playing = null;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    source.stop(ctx.currentTime + 0.4);
  }
  if (!name || playing || !ready()) return;
  let buffer;
  try {
    buffer = await loops[name];
  } catch (e) {
    return console.warn(e.message); // The game goes on without music.
  }
  if (playing || level !== 'on' || wanted !== name) return; // The screen changed meanwhile.
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  const at = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(MUSIC_VOLUME, at + 0.4);
  source.connect(gain).connect(out);
  source.start(at);
  playing = { name, source, gain };
}
