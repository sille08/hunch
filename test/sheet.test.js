import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanQuiz } from '../docs/quiz.js';
import { readSheet, writeSheet } from '../docs/sheet.js';

const sample = JSON.parse(readFileSync(new URL('../docs/sample-quiz.json', import.meta.url)));
const csv = (...lines) => new TextEncoder().encode(['Question,Answer A,Answer B,Answer C,Answer D,Correct,Seconds,Kind,Fun fact', ...lines].join('\n'));
// The smallest thing with a JPEG frame header: 40 wide, 30 high.
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 30, 0, 40, 1, 1, 0x11, 0, 0xff, 0xd9]);

test('a quiz survives becoming a sheet and coming back', async () => {
  const quiz = cleanQuiz(sample);
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz), 'x.xlsx')), quiz);
});

test('awkward text survives a sheet', async () => {
  const quiz = cleanQuiz({ title: 'A & B <c> "d"', questions: [{ text: '=1+1 😀 ޝުކުރިއްޔާ', seconds: 5, note: "it's", options: [{ text: '14:00' }, { text: '007', correct: true }, { text: '&amp;', correct: true }] }] });
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz))), quiz);
});

test('pictures come back with their own question', async () => {
  const picture = `data:image/jpeg;base64,${JPEG.toString('base64')}`;
  const questions = structuredClone(sample.questions);
  questions[2].picture = picture;
  const back = await readSheet(writeSheet({ ...sample, questions }));
  assert.deepEqual(back.questions.map((q) => !!q.picture), [false, false, true, false, false]);
  assert.deepEqual(Buffer.from(await back.questions[2].picture.arrayBuffer()), JPEG);
});

test('a plain CSV works, and takes its title from the file name', async () => {
  const quiz = await readSheet(csv('"Say ""hi"", then?",Yes,No,,,A,,Scenario,', 'Best?,Tea,Coffee,,,,15,poll,', ',,,,,,,,', 'Pick two,1,2,3,4,"b, D",,,Even'), 'front_office quiz (2).csv');
  assert.equal(quiz.title, 'front office quiz');
  assert.deepEqual(quiz.questions, [
    { type: 'quiz', text: 'Say "hi", then?', note: '', seconds: 40, options: [{ text: 'Yes', correct: true }, { text: 'No', correct: false }] },
    { type: 'poll', text: 'Best?', note: '', seconds: 15, options: [{ text: 'Tea', correct: false }, { text: 'Coffee', correct: false }] },
    { type: 'quiz', text: 'Pick two', note: 'Even', seconds: 40, options: ['1', '2', '3', '4'].map((text, i) => ({ text, correct: i % 2 === 1 })) },
  ]);
});

test('the correct answer can be typed out instead of its letter', async () => {
  const { questions: [q] } = await readSheet(csv('Capital?,Addu,Malé,,,malé,,,'));
  assert.deepEqual(q.options.map((o) => o.correct), [false, true]);
});

test('mistakes are listed by row, and nothing is dropped quietly', async () => {
  const bad = csv('Fine?,Yes,No,,,A,,,', 'No answer marked?,Yes,No,,,,,,', 'Wrong letter?,Yes,No,,,D,,,', `${'x'.repeat(161)},Yes,No,,,A,,,`, ',Yes,No,,,A,,,', 'Slow?,Yes,No,,,A,500,,');
  await assert.rejects(readSheet(bad), (e) => {
    for (const s of ['Row 3 has no correct answer', 'Row 4 says the correct answer is “D”', 'Row 5 has a question of 161', 'Row 6 has answers but no question', 'Row 7 needs a number from 5 to 120']) assert.ok(e.message.includes(s), s);
    return true;
  });
  await assert.rejects(readSheet(csv(...Array(61).fill('Q?,Yes,No,,,A,,,'))), /61 questions/);
});

test('files that are not question sheets are explained', async () => {
  await assert.rejects(readSheet(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0])), /Save it as an Excel workbook/);
  await assert.rejects(readSheet(new TextEncoder().encode('PK nope')), /Save it as an Excel workbook/);
  await assert.rejects(readSheet(new TextEncoder().encode('Name,Room\nAna,12')), /no question columns/);
});

test('hints come back from a sheet, and hints that could never show are reported', async () => {
  const options = [{ text: 'Yes', correct: true }, { text: 'No' }];
  const quiz = cleanQuiz({ title: 'T', questions: [{ text: 'Q', hint: 'Think again', note: 'Fact', options }] });
  assert.equal(quiz.questions[0].hint, 'Think again');
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz))), quiz);
  assert.throws(() => cleanQuiz({ title: 'T', questions: [{ text: 'Q', hint: 'x', seconds: 20, options }] }), /Question 1 has a hint/);
  const sheet = (row) => readSheet(new TextEncoder().encode(`Question,Answer A,Answer B,Correct,Seconds,Kind,Hint\n${row}`));
  await assert.rejects(sheet('Q,Yes,No,A,20,,Think'), /Row 2 has a hint, but hints open after 20 seconds/);
  await assert.rejects(sheet('Q,Yes,No,,,Poll,Think'), /Row 2 is a poll/);
  await assert.rejects(sheet(`Q,Yes,No,A,,,${'x'.repeat(121)}`), /hint of 121 characters/);
});
