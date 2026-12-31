import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, UNSCRAMBLE_MS, shuffle } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';
import { canScramble, scramble, spell } from '../docs/scramble.js';
import { readSheet, writeSheet } from '../docs/sheet.js';

const word = (text, level, extra = {}) => ({ type: 'scramble', text: '', level, seconds: 10, options: [{ text }], ...extra });
const quiz = (...questions) => cleanQuiz({ title: 'W', questions });

test('every level mixes the letters, and its answer spells the word', () => {
  for (const text of ['Reception', 'Welcome drink', 'POOL', 'Book', 'abb', 'Check-in', 'ޝުކުރިއްޔާ', 'Malé 2026', 'Uninterruptible powering']) {
    for (const level of ['easy', 'medium', 'hard']) for (let n = 0; n < 40; n++) {
      const mixed = scramble(text, level, shuffle);
      const places = mixed.pattern.filter((c) => c === null).length;
      const right = text.normalize('NFC').toUpperCase();
      assert.equal(spell(mixed, mixed.solved), right);
      assert.notEqual(spell(mixed, [...Array(places).keys()]), right, `${text} is mixed`);
      assert.equal(mixed.tiles.length, places + (level === 'hard' ? 2 : 0));
    }
  }
});

test('easy keeps the ends of each word, and medium leaves no letter in place when it can', () => {
  assert.equal(scramble('Welcome drink', 'easy', shuffle).pattern.map((c) => c ?? '_').join(''), 'W_____E D___K');
  for (let n = 0; n < 50; n++) assert.ok(scramble('RECEPTION', 'medium', shuffle).tiles.every((c, i) => c !== 'RECEPTION'[i]));
});

test('words that cannot be mixed are refused', () => {
  assert.deepEqual(['ab', 'aaa', '- -', 'abc'].map(canScramble), [false, false, false, true]);
  assert.throws(() => quiz(word('')), /needs a word to scramble/);
  assert.throws(() => quiz(word('no')), /at least three letters/);
  assert.equal(quiz(word('Towel', 'silly')).questions[0].level, 'medium');
});

test('only a proper set of tiles is an answer', () => {
  const mixed = scramble('Towel', 'hard', shuffle);
  for (const bad of ['TOWEL', null, [0, 1, 2, 3], [0, 0, 1, 2, 3], [0, 1, 2, 3, 7], [0, 1, 2, 3, -1], [0, 1, 2, 3, 1.5], [0, 1, 2, 3, '4']]) assert.equal(spell(mixed, bad), null);
});

test('players unscramble a word, and nothing gives it away before the reveal', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const clock = { t: 1000 };
  const g = new Game(quiz(word('Reception', 'hard', { note: 'Open all night' }), word('Towel', 'easy')), { now: () => clock.t });
  t.after(() => g.destroy());
  const [a, b, c] = ['Ana', 'Ben', 'Cat'].map((name) => g.join({ realName: 'Real', name }));
  g.next('lobby:-1');
  const hidden = () => {
    for (const view of [g.hostView(), g.playerView(a), g.playerView(b)]) {
      assert.ok(!/reception|solved/i.test(JSON.stringify(view)));
      assert.deepEqual(view.question.options, []);
    }
  };
  hidden();
  assert.equal(g.playerView(a).question.mixed, undefined, 'the letters wait for the clock');
  assert.equal(g.playerView(a).question.text, 'Unscramble the word');
  g.openQuestion();
  hidden();
  assert.equal(g.playerView(a).question.mixed.tiles.length, 11);
  const { solved, tiles } = g.question.mixed;
  g.answer(b, 'Reception', g.step);
  assert.equal(g.answers.size, 0, 'only tiles count, not text');
  clock.t += 5000;
  // Two E tiles are the same to a player, so either order is right.
  const swapped = [...solved];
  const [x, y] = solved.flatMap((tile, i) => (tiles[tile] === 'E' ? i : []));
  [swapped[x], swapped[y]] = [swapped[y], swapped[x]];
  g.answer(a, swapped, g.step);
  g.answer(b, [...solved].reverse(), g.step);
  assert.ok(!/NOITPECER/.test(JSON.stringify([g.hostView(), g.playerView(a)])), 'others do not see what someone made');

  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: g.now });
  t.after(() => back.destroy());
  assert.deepEqual(back.question.mixed, g.question.mixed, 'a reload keeps the same letters');

  g.closeQuestion();
  assert.equal(g.phase, 'reveal', 'nobody has to mark it');
  assert.deepEqual([a, b, c].map((p) => p.score), [750, 0, 0]);
  assert.deepEqual(g.playerView(c).question.right, ['Reception']);
  assert.deepEqual(g.hostView().question.mixed.solved, solved);
  t.mock.timers.tick(UNSCRAMBLE_MS - 1);
  assert.equal(g.phase, 'reveal', 'the letters get time to fly into place');
  t.mock.timers.tick(1);
  assert.deepEqual(g.hostView().result, { text: 'Answer: Reception', note: 'Open all night' });
});

test('scrambled words survive a sheet, and mistakes are reported', async () => {
  const q = quiz(word('Reception', 'easy', { text: 'Where guests check in', hint: 'Desk' }), word('Towel', 'hard'));
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(q))), q);
  const sheet = (...rows) => readSheet(new TextEncoder().encode(['Question,Answer A,Answer B,Correct,Kind', ...rows].join('\n')));
  assert.deepEqual((await sheet(',Towel,,,Scrambled word', ',Towel,,,scramble words (hard)', ',Towel,,,Scramble - easy')).questions.map((x) => x.level), ['medium', 'hard', 'easy']);
  await assert.rejects(sheet(',Towel,,,Scrambled word tricky', 'Clue,,,,Scramble', ',Towel,Sun,,Scramble', ',Towel,,A,Scramble', ',aaa,,,Scramble'), (e) => {
    for (const s of ['Row 2 has “scrambled word tricky”', 'Row 3 is a scrambled word', 'Row 4 is a scrambled word', 'Row 5 is a scrambled word, so its word is always', 'Row 6 needs a word']) assert.ok(e.message.includes(s), s);
    return true;
  });
});
