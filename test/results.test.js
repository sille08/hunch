import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../docs/game.js';
import { cleanQuiz } from '../docs/quiz.js';
import { SCRIPT, cleanScriptUrl, resultsLink, resultsText } from '../docs/results.js';

const players = (n) => Array.from({ length: n }, (_, i) => ({ rank: i + 1, name: `Player ${i + 1}`, score: 5000 - i, right: 3 }));
const awards = [{ title: 'Fastest finger', detail: 'Right in 1.2 s', winners: [{ name: 'Player 1' }] }];
const body = (link) => new URL(link).searchParams.get('body');

test('the results text lists every player and award', () => {
  const text = resultsText({ title: 'T', players: players(60), awards }, 'today');
  assert.match(text, /\n1\. Player 1: 5,000 points, 3 right\n/);
  assert.match(text, /\n60\. Player 60: /);
  assert.match(text, /Fastest finger: Player 1 \(Right in 1\.2 s\)/);
});

test('names cannot change the email link', () => {
  const link = resultsLink({ title: 'A & B?', players: [{ rank: 1, name: '&bcc=x@y.zz', score: 1, right: 1 }] }, 'today');
  assert.ok(link.startsWith('mailto:?subject='));
  assert.deepEqual([...new URL(link).searchParams.keys()], ['subject', 'body']);
  assert.match(body(link), /&bcc=x@y\.zz: 1 point, 1 right/);
});

test('a long list is shortened to fit an email link, and says so', () => {
  const link = resultsLink({ title: 'T', players: players(100), awards }, 'today');
  assert.ok(link.length <= 1900);
  const listed = body(link).match(/^\d+\. /gm).length;
  assert.match(body(link), new RegExp(`…and ${100 - listed} more\\.`));
});

test('only a deployed Google web app address is accepted', () => {
  for (const good of ['https://script.google.com/macros/s/AKfy_c-1/exec', 'https://script.google.com/a/macros/resort.com/s/AKfy/exec']) assert.equal(cleanScriptUrl(` ${good} `), good);
  assert.throws(() => cleanScriptUrl('https://script.google.com/macros/s/AKfy/dev'), /test address/);
  for (const bad of ['', 'https://script.google.com.evil.com/macros/s/a/exec', 'https://evil.com/macros/s/a/exec', 'http://script.google.com/macros/s/a/exec']) assert.throws(() => cleanScriptUrl(bad), /does not look like/);
});

test('the Google script writes only to its owner, once per game, and reports problems', () => {
  const sent = [];
  const cache = new Map();
  let broken = false;
  const doPost = new Function('CacheService', 'Session', 'MailApp', 'ContentService', `${SCRIPT}; return doPost;`)(
    { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    { sendEmail: (...a) => { if (broken) throw new Error('Too many emails today'); sent.push(a); } },
    { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ setMimeType: () => JSON.parse(text) }) },
  );
  const post = (id) => doPost({ postData: { contents: JSON.stringify({ id, subject: 'S', body: 'B', to: 'other@example.com' }) } });
  assert.deepEqual([post('a'), post('a')], [{ ok: true }, { ok: true }]);
  assert.deepEqual(sent.map((m) => m.slice(0, 3)), [['owner@example.com', 'S', 'B']]);
  broken = true;
  assert.deepEqual(post('b'), { error: 'Too many emails today' });
  broken = false;
  assert.deepEqual(post('b'), { ok: true });
});

test('everyone’s result is sent only at the end, and survives a reload', (t) => {
  const quiz = cleanQuiz({ title: 'T', questions: [{ text: 'Q', options: [{ text: 'yes', correct: true }, { text: 'no' }] }] });
  const g = new Game(quiz, { now: () => 5000 });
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
    assert.equal(game.hostView().ended, 5000);
  }
});
