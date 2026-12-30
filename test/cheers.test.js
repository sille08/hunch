import assert from 'node:assert/strict';
import test from 'node:test';
import CHEERS, { cheer } from '../docs/cheers.js';
import { Game } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';

const ask = { text: 'Q', seconds: 30, options: [{ text: 'yes', correct: true }, { text: 'no' }, { text: 'never' }] };

function setup(t, questions, names, teams) {
  const clock = { t: 0 };
  const g = new Game(cleanQuiz({ title: 'T', questions }), { now: () => clock.t, teams });
  t.after(() => g.destroy());
  const players = names.map((name, i) => g.join({ name, realName: 'Real Person', team: teams ? i % teams.length : undefined }));
  return { g, players, wait: (ms) => (clock.t += ms) };
}
/** Each player's answer as [choice, ms], or null for none. Returns the moods with the answer and with the scores. */
function round({ g, players, wait }, plan) {
  g.openQuestion();
  const moods = () => players.map((p) => g.playerView(p).me.mood);
  assert.deepEqual(moods(), players.map(() => undefined), 'nothing before the reveal');
  let at = 0;
  for (const [i, a] of plan.map((a, i) => [i, a]).filter(([, a]) => a).sort((x, y) => x[1][1] - y[1][1])) {
    wait(a[1] - at);
    at = a[1];
    g.answer(players[i], g.question.options.findIndex((o) => o.text === a[0]), g.step);
    if (g.phase === 'question') assert.equal(g.playerView(players[i]).me.mood, undefined, 'nothing for an early answer');
  }
  g.closeQuestion();
  const answer = moods();
  g.showBoard();
  const board = moods();
  g.next(g.step);
  return [answer, board];
}

test('the words follow how each player answered and where that leaves them', (t) => {
  const s = setup(t, Array(4).fill(ask), ['Ana', 'Ben', 'Cat', 'Dan', 'Eve']);
  s.g.next('lobby:-1');
  assert.deepEqual(round(s, [['yes', 2000], ['yes', 20000], ['yes', 29000], ['no', 5000], null]), [['fast', 'right', 'close', 'wrong', 'slow'], ['lead', 'podium', 'podium', 'zero', 'zero']]);
  assert.deepEqual(round(s, [['yes', 20000], ['yes', 19000], ['no', 5000], ['no', 5000], ['yes', 20000]]), [['right', 'right', 'wrong', 'wrong', 'right'], ['leader', 'podium', 'down', 'zero', 'up']]);
  assert.deepEqual(round(s, [['no', 20000], ['yes', 1000], ['yes', 20000], ['no', 5000], ['yes', 20000]]), [['lost', 'streak', 'right', 'cold', 'right'], ['down', 'lead', 'steady', 'zero', 'podium']]);
});

test('last place, and hints', (t) => {
  const s = setup(t, [ask], ['Ana', 'Ben', 'Cat']);
  s.g.next('lobby:-1');
  s.g.openQuestion();
  s.g.hinted.add(s.players[2].id);
  for (const p of s.players) s.g.answer(p, s.g.question.options.findIndex((o) => o.correct), s.g.step);
  assert.equal(s.g.playerView(s.players[2]).me.mood, 'hinted');
  s.g.showBoard();
  assert.equal(s.g.playerView(s.players[2]).me.mood, 'last');
});

test('in a team game the score words are about the team', (t) => {
  const s = setup(t, [ask], ['Ana', 'Ben', 'Cat'], [{ name: 'Spa', color: 0 }, { name: 'Dive', color: 1 }]);
  s.g.next('lobby:-1');
  // Cat has nothing, but Cat's team leads.
  const [answer, board] = round(s, [['yes', 1000], ['no', 2000], ['no', 3000]]);
  assert.deepEqual([answer, board], [['fast', 'wrong', 'wrong'], ['lead', 'zero', 'lead']]);
});

test('every list has words that fit a phone, and none comes twice until all have been used', () => {
  const all = Object.values(CHEERS).flat();
  assert.equal(new Set(all).size, all.length);
  for (const line of all) assert.ok(line.length <= 52, line);
  for (const [mood, lines] of Object.entries(CHEERS)) {
    assert.equal(new Set(lines.map((_, n) => cheer(mood, 'a1b2c3d4', n + 1))).size, lines.length);
    assert.equal(cheer(mood, 'a1b2c3d4', 3), cheer(mood, 'a1b2c3d4', 3));
  }
  assert.equal(cheer(undefined, 'a1b2c3d4', 1), '');
});
