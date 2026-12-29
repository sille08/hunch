import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, MAX_PLAYERS } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';

test('real names stay hidden until the final scoreboard', (t) => {
  const quiz = cleanQuiz({ title: 'T', prompts: ['First job?'], peopleRounds: 2, questions: [{ text: 'Q', options: [{ text: 'yes', correct: true }, { text: 'no' }] }] });
  const g = new Game(quiz, { teams: [{ name: 'A', color: 0 }, { name: 'B', color: 1 }] });
  t.after(() => g.destroy());
  assert.throws(() => g.join({ name: 'Coconut', team: 0 }), /real name first/);
  const players = [['Coconut', 'Aisha Hidden'], ['Reef', 'Omar Hidden'], ['Wave', 'Layla Hidden']].map(([name, realName], i) => g.join({ name, realName, team: i % 2, about: { id: 0, answer: `Job ${i}` } }));
  const views = () => [g.hostView(), ...players.map((p) => g.playerView(p))].map((v) => JSON.stringify(v));
  const phases = new Set();
  while (g.phase !== 'end') {
    phases.add(g.phase);
    for (const view of views()) assert.ok(!view.includes('Hidden'), g.phase);
    g.phase === 'intro' ? g.openQuestion() : g.next(g.step);
  }
  assert.deepEqual([...phases], ['lobby', 'intro', 'question', 'reveal', 'board']);
  for (const view of views()) for (const p of players) assert.ok(view.includes(p.name) && view.includes(p.realName));
  assert.deepEqual(g.report().players.map((p) => p.realName), players.map((p) => p.realName));
});

test('the final results of a full game fit in one message to a phone', (t) => {
  const g = new Game(cleanQuiz({ title: 'T', questions: [{ text: 'Q', options: [{ text: 'yes', correct: true }, { text: 'no' }] }] }));
  t.after(() => g.destroy());
  const players = Array.from({ length: MAX_PLAYERS }, (_, i) => g.join({ name: `${i}`.padEnd(16, 'ކ'), realName: 'ކ'.repeat(40), phrase: 'ކ'.repeat(40) }));
  g.next(g.step);
  players.forEach((p) => (p.score = 25000));
  g.openQuestion();
  g.next(g.step);
  g.next(g.step);
  g.next(g.step);
  assert.equal(g.phase, 'end');
  assert.ok(new TextEncoder().encode(JSON.stringify(g.playerView(players[0]))).length < 16_000);
});

test('everyone’s result is sent only at the end, and survives a reload', (t) => {
  const quiz = cleanQuiz({ title: 'T', questions: [{ text: 'Q', options: [{ text: 'yes', correct: true }, { text: 'no' }] }] });
  const g = new Game(quiz);
  t.after(() => g.destroy());
  const [a, b] = ['Ana', 'Ben'].map((name) => g.join({ realName: 'Real Person', name }));
  g.next(g.step);
  g.openQuestion();
  g.answer(a, 1, g.step);
  g.answer(b, 0, g.step);
  assert.equal(g.playerView(a).results, undefined);
  g.next(g.step);
  g.next(g.step);
  const again = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), {});
  for (const game of [g, again]) {
    assert.deepEqual(game.playerView(a).results.map((p) => [p.name, p.rank]), [['Ben', 1], ['Ana', 2]]);
    assert.deepEqual(game.hostView().players.map((p) => p.right), [1, 0]);
  }
});
