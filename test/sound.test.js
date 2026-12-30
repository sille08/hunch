import test from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, MUSIC, revealSounds } from '../docs/tunes.js';

const q = (right, wrong, type = 'quiz') => ({ type, options: [{ count: right, correct: true }, { count: wrong, correct: false }] });

test('the reveal sound fits how the room did', () => {
  assert.deepEqual(revealSounds(q(3, 0), 1, false), ['airhorn']);
  assert.deepEqual(revealSounds(q(0, 3), 1, false), ['trombone']);
  assert.deepEqual(revealSounds(q(0, 0), 1, false), ['crickets']);
  assert.deepEqual(revealSounds({ type: 'poll', options: [{ count: 2 }, { count: 1 }] }, 1, false), ['chime']);
  for (const n of [1, 2, 3, 4]) assert.deepEqual(revealSounds(q(3, 1), n, false), ['chime']);
});

test('running out of time adds its own sound first, and they take turns', () => {
  const firsts = [1, 2, 3].map((n) => revealSounds(q(1, 1), n, true)[0]);
  assert.equal(new Set(firsts).size, 3);
  assert.equal(revealSounds(q(1, 1), 1, true).length, 2);
});

// Stands in for the browser's audio, and refuses the values a real one refuses.
function fakeAudio() {
  let started = 0;
  const finite = (...n) => n.forEach((x) => assert.ok(Number.isFinite(x), `${x} is not a number`));
  const param = () => ({
    set value(v) { finite(v); }, setValueAtTime: finite, linearRampToValueAtTime: finite,
    exponentialRampToValueAtTime(v, t) { finite(v, t); assert.ok(v > 0); },
  });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), connect: (to) => to, start(t) { finite(t); started++; }, stop: finite });
  const ctx = { sampleRate: 100, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }) };
  for (const kind of ['Gain', 'Oscillator', 'BiquadFilter', 'BufferSource', 'WaveShaper']) ctx[`create${kind}`] = node;
  return { ctx, started: () => started };
}

test('every effect and every bar of music has notes that can be played', () => {
  for (const [name, play] of Object.entries(EFFECTS)) {
    const { ctx, started } = fakeAudio();
    play(ctx, {}, 1);
    assert.ok(started(), name);
  }
  for (const [name, { bpm, bars, bar }] of Object.entries(MUSIC)) for (let n = 0; n < bars; n++) {
    const { ctx, started } = fakeAudio();
    bar(ctx, {}, 1, 60 / bpm, n);
    assert.ok(started(), name);
  }
});
