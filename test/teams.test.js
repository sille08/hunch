import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, cleanTeams } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';

const TEAMS = ['Front Office', 'Housekeeping', 'Spa'].map((name, color) => ({ name, color }));
const ask = (text) => ({ text, seconds: 10, options: [{ text: 'yes', correct: true }, { text: 'no' }] });

function setup(t) {
  const g = new Game(cleanQuiz({ title: 'T', questions: [ask('Q1'), ask('Q2')] }), { teams: TEAMS, now: () => 1000 });
  t.after(() => g.destroy());
  const [ana, ben, cat] = [['Ana', 0], ['Ben', 0], ['Cat', 1]].map(([name, team]) => g.join({ realName: 'Real Person', name, team }));
  g.next(g.step);
  g.openQuestion();
  return { g, ana, ben, cat };
}

test('a team earns the average of its players, so size gives no advantage', (t) => {
  const { g, ana, ben, cat } = setup(t);
  g.answer(ana, 0, g.step);
  g.answer(ben, 1, g.step);
  g.answer(cat, 0, g.step);
  const board = () => g.hostView().teams.map((x) => [x.name, x.score, x.gain, x.rank]);
  assert.deepEqual(board(), [['Housekeeping', 1000, 1000, 1], ['Front Office', 500, 500, 2]], 'a team nobody joined is left out');
  assert.equal(ana.score, 1000, 'players keep their own points');

  // Someone who drops out neither helps nor hurts the team.
  g.setConnected(ben, false);
  g.next(g.step);
  g.next(g.step);
  g.openQuestion();
  g.answer(ana, 0, g.step);
  g.answer(cat, 1, g.step);
  assert.deepEqual(board(), [['Front Office', 1600, 1100, 1], ['Housekeeping', 1000, 0, 2]]);
});

test('team scores survive a reload, and phones get every team’s result only at the end', (t) => {
  const { g, ana, ben, cat } = setup(t);
  for (const p of [ana, ben, cat]) g.answer(p, p === cat ? 1 : 0, g.step);
  assert.equal(g.playerView(ana).teamResults, undefined);
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), {});
  t.after(() => back.destroy());
  assert.deepEqual(back.hostView().teams, g.hostView().teams);
  while (g.phase !== 'end') g.phase === 'intro' ? g.openQuestion() : g.next(g.step);
  assert.deepEqual(g.playerView(cat).teamResults.map((x) => [x.name, x.rank]), [['Front Office', 1], ['Housekeeping', 2]]);
  assert.deepEqual(g.playerView(cat).team, { id: 1, name: 'Housekeeping', score: 0, rank: 2, color: 1 });
});

test('a team must be one of the host’s, and individual games have none', (t) => {
  const { g } = setup(t);
  for (const team of [undefined, 3, -1, '0', 'length', 0.5]) assert.throws(() => g.join({ realName: 'Real Person', name: 'Dan', team }), /Pick a team/);
  const solo = new Game(cleanQuiz({ title: 'T', questions: [ask('Q')] }));
  const ana = solo.join({ realName: 'Real Person', name: 'Ana', team: 1 });
  assert.equal(ana.team, null);
  assert.equal(solo.hostView().teams, null);
  assert.equal(solo.playerView(ana).team, undefined);
});

test('unusable team lists are refused with a readable reason', () => {
  assert.throws(() => cleanTeams([{ name: 'A' }]), /at least two/);
  assert.throws(() => cleanTeams([{ name: 'A' }, { name: ' ' }]), /a name/);
  assert.throws(() => cleanTeams([{ name: 'Front Office' }, { name: 'front office' }]), /same name/);
});
