import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cleanQuiz } from '../docs/quiz.js';
import { loadRelay, saveRelay } from '../docs/relay.js';
import { deleteQuiz, listQuizzes, saveQuiz, savedQuizzes } from '../docs/store.js';
import { changePassword, driveTrouble, editedFrom, joinDrive, mark, mergeQuizzes, sync } from '../docs/sync.js';
import { pretendDrive } from './drive.js';

const URL_ = 'https://script.google.com/macros/s/abc/exec';
const PASSWORD = 'coconut tree 9';
const sample = JSON.parse(readFileSync(new URL('../docs/sample-quiz.json', import.meta.url)));
const quiz = (title, text = 'Is it?') => cleanQuiz({ title, questions: [{ type: 'quiz', text, options: [{ text: 'Yes', correct: true }, { text: 'No' }] }] });

let drive;
let offline = false;
globalThis.fetch = async (url, options) => {
  if (url === 'sample-quiz.json') return { json: async () => sample };
  if (offline) throw new TypeError('Failed to fetch');
  assert.equal(url, URL_);
  return { json: async () => JSON.parse(drive.post(options.body)) };
};
const computer = () => {
  const kept = new Map();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
};
const on = (c) => (globalThis.localStorage = c);
const titles = async () => (await listQuizzes()).map((q) => q.title);
const asks = (id) => savedQuizzes()[id].questions[0].text;

/** Home has one quiz and the sample, and both computers are connected. */
async function two() {
  drive = pretendDrive();
  offline = false;
  const [home, office] = [computer(), computer()];
  on(home);
  await saveQuiz('fo', quiz('Front office', 'Old?'));
  assert.equal((await joinDrive(URL_, PASSWORD)).first, true);
  on(office);
  assert.deepEqual(await joinDrive(URL_, PASSWORD), { first: false, changed: true, kept: [] });
  return { home, office };
}

test('a quiz edited at home shows at the office, and a deleted one goes', async () => {
  const { home, office } = await two();
  assert.deepEqual(await titles(), ['Front office', sample.title]);
  on(home);
  await saveQuiz('fo', quiz('Front office', 'New?'));
  await deleteQuiz('team-warm-up');
  assert.deepEqual(await sync(), { changed: false, kept: [] });
  on(office);
  assert.equal((await sync()).changed, true);
  assert.equal(asks('fo'), 'New?');
  assert.deepEqual(await titles(), ['Front office']);
  const before = drive.asked.length;
  assert.equal((await sync()).changed, false);
  assert.deepEqual(drive.asked.slice(before).map((m) => m.op), ['load'], 'nothing is sent when nothing changed');
  on(computer());
  await joinDrive(URL_, PASSWORD);
  assert.deepEqual(await titles(), ['Front office'], 'a new computer does not bring the deleted sample back');
});

test('edits on both computers while offline are never lost', async () => {
  const { home, office } = await two();
  on(home);
  await saveQuiz('fo', quiz('Front office', 'Home?'));
  await saveQuiz('h', quiz('Only home'));
  offline = true;
  await assert.rejects(sync(), /did not answer/);
  offline = false;
  on(office);
  await saveQuiz('fo', quiz('Front office', 'Office?'));
  await saveQuiz('o', quiz('Only office'));
  await sync();
  on(home);
  assert.deepEqual((await sync()).kept, ['Front office']);
  const all = ['Front office', 'Front office (other version)', 'Only home', 'Only office', sample.title];
  assert.deepEqual(await titles(), all);
  assert.equal(asks('fo'), 'Office?');
  assert.equal((await listQuizzes())[1].questions[0].text, 'Home?');
  on(office);
  await sync();
  assert.deepEqual(await titles(), all);
  assert.deepEqual((await sync()).kept, []);
  on(home);
  assert.deepEqual(await sync(), { changed: false, kept: [] }, 'it settles, without making more copies');
});

test('a save from another computer in the middle of ours is kept too', async () => {
  const { home, office } = await two();
  on(home);
  await saveQuiz('h', quiz('Only home'));
  on(office);
  await saveQuiz('o', quiz('Only office'));
  let once = true;
  const held = [];
  // As the office is about to save, someone else's save lands first.
  drive.before = (m) => {
    if (m.op !== 'save' || !once) return;
    once = false;
    const file = drive.files[0];
    file.text = JSON.stringify({ ...JSON.parse(file.text), rev: 99 });
    held.push(m.rev);
  };
  await sync();
  assert.deepEqual([held.length, JSON.parse(drive.files[0].text).rev], [1, 100]);
  on(home);
  await sync();
  assert.deepEqual(await titles(), ['Front office', 'Only home', 'Only office', sample.title]);
});

test('an edit made while a sync is running stays, and is sent', async () => {
  const { home, office } = await two();
  on(home);
  await saveQuiz('h', quiz('Only home', 'One?'));
  drive.before = (m) => {
    if (m.op !== 'save') return;
    drive.before = null;
    const now = savedQuizzes();
    localStorage.setItem('hunch-quizzes', JSON.stringify({ ...now, h: quiz('Only home', 'Two?') }));
    sync();
  };
  await sync();
  assert.equal(asks('h'), 'Two?');
  on(office);
  await sync();
  assert.equal(asks('h'), 'Two?');
});

test('an editor left open while a newer version arrives does not overwrite it', async () => {
  const { home, office } = await two();
  on(office);
  const opened = mark(savedQuizzes().fo);
  on(home);
  await saveQuiz('fo', quiz('Front office', 'Home?'));
  await sync();
  on(office);
  await sync();
  editedFrom('fo', opened);
  await saveQuiz('fo', quiz('Front office', 'Office?'));
  assert.deepEqual((await sync()).kept, ['Front office']);
  assert.equal(asks('fo'), 'Home?');
});

test('the same sheet uploaded on both computers becomes one quiz', () => {
  const a = quiz('Same');
  assert.deepEqual(mergeQuizzes({ x: a }, { y: a }, {}), { quizzes: { y: a }, kept: [] });
  const { quizzes, kept } = mergeQuizzes({ x: quiz('same', 'Mine?') }, { y: a }, {}, () => 'new');
  assert.deepEqual([Object.keys(quizzes), quizzes.new.title, kept], [['y', 'new'], 'same (other version)', ['same']]);
  const long = 'L'.repeat(60);
  const both = mergeQuizzes({ x: quiz(long, 'Mine?') }, { x: quiz(long, 'Theirs?') }, {}, () => 'new');
  assert.equal(both.quizzes.new.title.length, 60);
});

test('an edit wins over a deletion', () => {
  const [old, edited] = [quiz('A'), quiz('A', 'Edited?')];
  assert.deepEqual(mergeQuizzes({ a: edited }, {}, { a: mark(old) }).quizzes, { a: edited });
  assert.deepEqual(mergeQuizzes({}, { a: edited }, { a: mark(old) }).quizzes, { a: edited });
});

test('Mobile data settings come along, and can be removed', async () => {
  const { home, office } = await two();
  const relay = { address: 'relay.example.com:3478', username: 'u', credential: 'secret-credential' };
  on(home);
  saveRelay(relay);
  await sync();
  on(office);
  await sync();
  assert.deepEqual(loadRelay(), relay);
  saveRelay(null);
  await sync();
  on(home);
  await sync();
  assert.equal(loadRelay(), null);
});

test('Google never sees a quiz, a setting or the password, and a wrong password gets nothing', async () => {
  const { home } = await two();
  on(home);
  saveRelay({ address: 'relay.example.com:3478', username: 'u', credential: 'secret-credential' });
  await sync();
  const seen = JSON.stringify([drive.asked, drive.files.map((f) => f.text)]);
  for (const secret of ['Front office', 'Old?', 'secret-credential', PASSWORD, JSON.parse(home.getItem('hunch-drive')).key]) assert.ok(!seen.includes(secret), secret);
  const text = drive.files[0].text;
  for (const op of ['load', 'save']) assert.deepEqual(JSON.parse(drive.post(JSON.stringify({ op, pass: 'guess', salt: 's', data: 'd', rev: 1 }))), { ok: true, refused: true, drive: true });
  assert.deepEqual(JSON.parse(drive.post(JSON.stringify({ op: 'create', pass: 'guess', salt: 's', data: 'd' }))), { ok: true, stale: true, drive: true });
  assert.equal(drive.files[0].text, text);
  on(computer());
  await assert.rejects(joinDrive(URL_, 'wrong password'), /not the password/);
  assert.equal(localStorage.getItem('hunch-drive'), null);
});

test('after a new password the other computer asks for it, then carries on', async () => {
  const { home, office } = await two();
  on(home);
  await changePassword('a brand new one');
  await saveQuiz('fo', quiz('Front office', 'Home?'));
  await sync();
  on(office);
  await saveQuiz('o', quiz('Only office'));
  await assert.rejects(sync(), /password was changed/);
  assert.equal(driveTrouble(), 'password');
  assert.deepEqual(await joinDrive(URL_, 'a brand new one'), { first: false, changed: true, kept: [] });
  assert.equal(driveTrouble(), null);
  assert.equal(asks('fo'), 'Home?');
  assert.deepEqual(await titles(), ['Front office', 'Only office', sample.title]);
});

test('a deleted file never deletes quizzes, and can be made again', async () => {
  const { home, office } = await two();
  drive.files[0].trashed = true;
  on(home);
  await assert.rejects(sync(), /no longer in your Google Drive/);
  assert.equal(driveTrouble(), 'gone');
  // Set up again from a computer that has less.
  on(computer());
  assert.equal((await joinDrive(URL_, PASSWORD)).first, true);
  on(office);
  await assert.rejects(sync(), /password was changed/);
  await joinDrive(URL_, PASSWORD);
  assert.deepEqual(await titles(), ['Front office', sample.title]);
});

test('trouble at Google is explained, and is not taken for a deleted file', async () => {
  const { home } = await two();
  on(home);
  drive.broken = true;
  await assert.rejects(sync(), /Google could not do that: Drive is resting/);
  assert.equal(driveTrouble(), null);
});
