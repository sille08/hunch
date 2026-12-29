import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';

const ask = (text) => ({ text, seconds: 20, options: [{ text: 'yes', correct: true }, { text: 'no' }] });

/** Plays one round per entry. Each player's turn is [choice, seconds], or null for no answer. */
function play(t, names, rounds, teams = null) {
  const clock = { t: 1000 };
  const g = new Game(cleanQuiz({ title: 'T', questions: rounds.map((_, i) => ask(`Q${i}`)) }), { teams, now: () => clock.t, rand: () => 0 });
  t.after(() => g.destroy());
  const players = names.map((name, i) => g.join({ realName: 'Real Person', name, team: teams && i % teams.length }));
  g.next(g.step);
  for (const round of rounds) {
    g.openQuestion();
    const start = clock.t;
    round.map((turn, i) => turn && { p: players[i], turn }).filter(Boolean).sort((a, b) => a.turn[1] - b.turn[1]).forEach(({ p, turn }) => {
      clock.t = start + turn[1] * 1000;
      g.answer(p, turn[0], g.step);
    });
    if (g.phase === 'question') g.next(g.step);
    g.next(g.step);
    g.next(g.step);
  }
  assert.equal(g.phase, 'end');
  return { g, players };
}
const summary = (g) => g.hostView().awards.map((a) => [a.title, a.winners.map((w) => w.name).join('+'), a.detail]);

const ROUNDS = [
  [[0, 5], [1, 5], [0, 6], [1, 9]],
  [[0, 5], [0, 1], [0, 6], [1, 9]],
  [[1, 5], [0, 2], [0, 19], [0, 9]],
];

test('awards name the fastest, the longest streak, the best comeback and the closest call', (t) => {
  const { g } = play(t, ['Ana', 'Ben', 'Cat', 'Dan'], ROUNDS);
  assert.deepEqual(summary(g), [
    ['Fastest finger', 'Ben', 'Right in 1.0 s'],
    ['Longest streak', 'Cat', '3 right in a row'],
    ['Biggest comeback', 'Ben+Cat', 'Climbed 1 place'],
    ['Cutting it close', 'Cat', 'Right with 1.0 s left'],
    ['Late check-out', 'Dan', 'Finished last. Clearly enjoying the stay too much to rush.'],
  ]);
});

test('awards work in team games, survive a reload, and reach only their winners’ phones', (t) => {
  const teams = ['Front Office', 'Spa'].map((name, color) => ({ name, color }));
  const { g, players: [ana, , , dan] } = play(t, ['Ana', 'Ben', 'Cat', 'Dan'], ROUNDS, teams);
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), {});
  assert.equal(summary(g).length, 5);
  assert.deepEqual(summary(back), summary(g));
  assert.deepEqual(g.playerView(ana).awards, []);
  assert.deepEqual(g.playerView(dan).awards.map((a) => a.title), ['Late check-out']);
});

test('last place skips anyone who never answered, and nobody is last when everyone ties', (t) => {
  const last = (g) => g.hostView().awards.filter((a) => a.last).map((a) => a.winners.map((w) => w.name).join('+'));
  assert.deepEqual(last(play(t, ['Ana', 'Ben', 'Cat'], [[[0, 1], [1, 1], null]]).g), ['Ben']);
  assert.deepEqual(last(play(t, ['Ana', 'Ben'], [[[1, 1], [1, 1]]]).g), []);
  assert.deepEqual(last(play(t, ['Ana'], [[[0, 1]]]).g), []);
});

test('with many awards to give, those for someone new are kept', (t) => {
  const { g, players: [ana, ben, cat] } = play(t, ['Ana', 'Ben', 'Cat', 'Dan'], ROUNDS);
  Object.assign(ben.stats, { fooled: 3, peopleRight: 3 });
  ana.stats.reactions = 9;
  cat.stats.leastLeft = null;
  ben.stats.leastLeft = 500;
  const kept = g.pickAwards();
  assert.equal(kept.length, 6);
  assert.ok(kept.some((a) => a.title === 'Loudest in the room'), 'Ana’s only award stays');
  assert.equal(kept.at(-1).last, true);
});
