// Small synthesised sounds, so there are no audio files to load or license.
let ctx;
let on = localStorage.getItem('hunch-sound') !== 'off';

export const soundOn = () => on;
export function toggleSound() {
  on = !on;
  localStorage.setItem('hunch-sound', on ? 'on' : 'off');
  return on;
}

const TUNES = {
  join: [[523, 0, 0.09], [784, 0.08, 0.14]],
  intro: [[330, 0, 0.12], [392, 0.12, 0.12], [494, 0.24, 0.22]],
  tick: [[880, 0, 0.05]],
  reveal: [[392, 0, 0.1], [523, 0.1, 0.1], [659, 0.2, 0.3]],
  win: [[523, 0, 0.14], [523, 0.16, 0.08], [523, 0.26, 0.08], [698, 0.36, 0.2], [659, 0.58, 0.14], [698, 0.74, 0.14], [880, 0.9, 0.5]],
};

export function sound(name) {
  if (!on) return;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  for (const [freq, at, len] of TUNES[name]) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len + 0.02);
  }
}
