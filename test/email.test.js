import test from 'node:test';
import assert from 'node:assert/strict';
import { SCRIPT, answersLink, answersText, cleanScriptUrl } from '../docs/email.js';

const report = (n, extra = []) => ({ id: 'x', title: 'A & B?', when: 0, players: [...Array.from({ length: n }, (_, i) => ({ name: `Player ${i + 1}`, question: `Question ${i + 1}?`, answer: `Answer ${i + 1}` })), ...extra] });
const body = (link) => new URL(link).searchParams.get('body');

test('the email says who answered what, who skipped and who came late', () => {
  const text = answersText(report(60, [{ name: 'Ana', team: 'Front Office', question: 'First job?', answer: 'Baker' }, { name: 'Ben', question: 'Q?', answer: '' }, { name: 'Cat' }]));
  assert.match(text, /\nPlayer 60\nQuestion 60\?\nAnswer: Answer 60\n/);
  assert.match(text, /\nAna \(Front Office\)\nFirst job\?\nAnswer: Baker\n/);
  assert.match(text, /Did not answer: Ben\n\nJoined too late to be asked: Cat$/);
});

test('the email gives real names beside screen names', () => {
  const text = answersText(report(0, [{ name: 'Coconut', realName: 'Aisha Ali', team: 'Spa', question: 'Q?', answer: 'A' }, { name: 'Ben', realName: 'Ben', question: 'Q?', answer: '' }]));
  assert.match(text, /\nAisha Ali, playing as Coconut \(Spa\)\nQ\?/);
  assert.match(text, /Did not answer: Ben$/);
});

test('names and answers cannot change the email link', () => {
  const link = answersLink(report(0, [{ name: '&bcc=x@y.zz', question: 'Q?', answer: '&cc=a@b.cc' }]));
  assert.deepEqual([...new URL(link).searchParams.keys()], ['subject', 'body']);
  assert.match(body(link), /&bcc=x@y\.zz\r\nQ\?\r\nAnswer: &cc=a@b\.cc/);
});

test('a long list is shortened to fit an email link, and says so', () => {
  const link = answersLink(report(100));
  assert.ok(link.length <= 1900);
  assert.match(body(link), new RegExp(`…and ${100 - body(link).match(/^Answer: /gm).length} more`));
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
