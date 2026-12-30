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
    { type: 'quiz', text: 'Say "hi", then?', note: '', seconds: 30, options: [{ text: 'Yes', correct: true }, { text: 'No', correct: false }] },
    { type: 'poll', text: 'Best?', note: '', seconds: 15, options: [{ text: 'Tea', correct: false }, { text: 'Coffee', correct: false }] },
    { type: 'quiz', text: 'Pick two', note: 'Even', seconds: 30, options: ['1', '2', '3', '4'].map((text, i) => ({ text, correct: i % 2 === 1 })) },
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

test('hints come back from a sheet, and hints that cannot be used are reported', async () => {
  const options = [{ text: 'Yes', correct: true }, { text: 'No' }];
  const quiz = cleanQuiz({ title: 'T', questions: [{ text: 'Q', hint: 'Think again', note: 'Fact', options }] });
  assert.equal(quiz.questions[0].hint, 'Think again');
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz))), quiz);
  const sheet = (row) => readSheet(new TextEncoder().encode(`Question,Answer A,Answer B,Correct,Seconds,Kind,Hint\n${row}`));
  await assert.rejects(sheet('Q,Yes,No,,,Poll,Think'), /Row 2 has no wrong answer/);
  await assert.rejects(sheet(`Q,Yes,No,A,,,${'x'.repeat(121)}`), /hint of 121 characters/);
});

test('true or false questions come back from a sheet, however they are typed', async () => {
  const quiz = cleanQuiz({ title: 'T', questions: [{ type: 'truefalse', text: 'Malé is the capital.', hint: 'Think', options: [{ text: 'True', correct: true }, { text: 'False' }] }, { type: 'truefalse', text: 'It snows here.', options: [{ text: 'True' }, { text: 'False', correct: true }] }] });
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz))), quiz);
  const { questions } = cleanQuiz(await readSheet(csv('One.,,,,,TRUE,,True or false,', 'Two.,,,,,false,,true/false,', 'Three.,,,,,B,,T/F,', 'Four.,False,True,,,A,,True or False?,')));
  assert.deepEqual(questions.map((q) => [q.type, ...q.options.map((o) => o.text), q.options.findIndex((o) => o.correct)]), [0, 1, 1, 1].map((right) => ['truefalse', 'True', 'False', right]));
  await assert.rejects(readSheet(csv('One.,Yes,No,,,A,,True or false,', 'Two.,,,,,,,True or false,', 'Three.,,,,,"A, B",,True or false,')), (e) => {
    for (const s of ['Row 2 is a true or false question with other answers', 'Row 3 needs True or False under Correct', 'Row 4 cannot be both']) assert.ok(e.message.includes(s), s);
    return true;
  });
});

test('a true or false question needs exactly one right answer', () => {
  const make = (...right) => cleanQuiz({ title: 'T', questions: [{ type: 'truefalse', text: 'Q', options: ['True', 'False'].map((text, i) => ({ text, correct: !!right[i] })) }] });
  assert.throws(() => make(), /needs a correct answer/);
  assert.throws(() => make(true, true), /both true and false/);
  assert.equal(make(false, true).questions[0].options[1].correct, true);
});

test('questions with no wrong answer keep their points in a sheet', async () => {
  const options = [{ text: 'Tea' }, { text: 'Coffee' }];
  const quiz = cleanQuiz({ title: 'T', questions: [{ type: 'poll', text: 'Best?', points: 250, options }, { type: 'poll', text: 'Why?', options }] });
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz))), quiz);
  const sheet = (...rows) => readSheet(new TextEncoder().encode(['Question,Answer A,Answer B,Correct,Kind,Points', ...rows].join('\n')));
  assert.deepEqual((await sheet('Q,a,b,,no wrong answer,300', 'Q,a,b,,Poll,')).questions.map((q) => [q.type, q.points]), [['poll', 300], ['poll', undefined]]);
  await assert.rejects(sheet('Q,a,b,A,,300', 'Q,a,b,,Poll,lots', 'Q,a,b,,Poll,1001'), (e) => {
    for (const s of ['Row 2 has Points', 'Row 3 needs a whole number', 'Row 4 needs a whole number']) assert.ok(e.message.includes(s), s);
    return true;
  });
});

test('writing questions survive a sheet, with or without right answers', async () => {
  const quiz = cleanQuiz({ title: 'W', questions: [{ type: 'write', text: 'Capital?', hint: 'An island', options: [{ text: 'Malé' }, { text: 'Male City' }] }, { type: 'write', text: 'Any name?' }] });
  assert.deepEqual(quiz.questions.map((q) => q.options.length), [2, 0]);
  assert.deepEqual(cleanQuiz(await readSheet(writeSheet(quiz))), quiz);
  await assert.rejects(readSheet(csv('Capital?,Malé,,,,A,,Writing,')), /Row 2 is a writing question.*Clear its Correct/);
});
