import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';

test('everyone’s result is sent only at the end, and survives a reload', (t) => {
  const quiz = cleanQuiz({ title: 'T', questions: [{ text: 'Q', options: [{ text: 'yes', correct: true }, { text: 'no' }] }] });
  const g = new Game(quiz);
  t.after(() => g.destroy());
  const [a, b] = ['Ana', 'Ben'].map((name) => g.join({ name }));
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
