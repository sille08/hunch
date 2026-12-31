// Turns whatever the editor sends into a quiz the game can trust, or throws a readable error.

import { cleanPhoto } from './avatar.js';
import { LEVELS, WORD_MAX, canScramble } from './scramble.js';

/** A poll has no wrong answer. Its `points`, if it has any, go to everyone who answers in time. */
export const TYPES = ['quiz', 'truefalse', 'poll', 'write', 'scramble'];
export const WRITTEN_MAX = 60; // Everyone types their own answer to a `write` question. Its `options` are only the answers that start out marked right.
/** What makes two typed answers the same: capitals, spaces, apostrophes, accents and end punctuation do not matter. The rest does, so 1.5 is not 15. */
export const sameWritten = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/['’‘`]/g, '').replace(/\s+/g, ' ').replace(/^[\s"“”]+|[\s"“”.,!?;:]+$/g, '') || v;
export const POINTS_MAX = 1000; // As much as a fast right answer, so no question outweighs the rest.
/** The answers of every true or false question, in the order they are shown. */
export const TRUE_FALSE = ['True', 'False'];
export const PICTURE_MAX = 60_000; // Quizzes share about 5 MB of browser storage.

export const MAX_PROMPTS = 30;
export const PEOPLE_ROUNDS = 4;

export const usualSeconds = (type) => (type === 'poll' ? 20 : 30);

const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const clamp = (v, min, max, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function cleanQuiz(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('That is not a quiz.');
  const title = text(raw.title, 60);
  if (!title) throw new Error('Give the quiz a title.');

  const questions = (Array.isArray(raw.questions) ? raw.questions : []).slice(0, 60).map((q, i) => {
    const label = `Question ${i + 1}`;
    const type = TYPES.includes(q?.type) ? q.type : 'quiz';
    const ask = text(q?.text, 160);
    if (!ask && type !== 'scramble') throw new Error(`${label} has no text.`);
    const given = (Array.isArray(q.options) ? q.options : [])
      .slice(0, 4)
      .map((o) => ({ text: text(o?.text, 80), correct: type === 'write' || (type !== 'poll' && !!o?.correct) }))
      .filter((o) => o.text);
    // Its one option is the word to unscramble. The question itself is only a clue, and can be empty.
    const word = type === 'scramble' && text(q.options?.[0]?.text, WORD_MAX);
    if (type === 'scramble' && !word) throw new Error(`${label} needs a word to scramble.`);
    if (word && !canScramble(word)) throw new Error(`${label} needs a word with at least three letters that are not all the same.`);
    const options = word ? [{ text: word, correct: true }] : type === 'truefalse' ? TRUE_FALSE.map((t) => ({ text: t, correct: given.some((o) => o.correct && o.text === t) })) : given;
    if (!['write', 'scramble'].includes(type) && options.length < 2) throw new Error(`${label} needs at least two answers.`);
    if (!['poll', 'write'].includes(type) && !options.some((o) => o.correct)) throw new Error(`${label} needs a correct answer marked.`);
    if (type === 'truefalse' && options.every((o) => o.correct)) throw new Error(`${label} cannot be both true and false.`);
    const picture = cleanPhoto(q.picture, PICTURE_MAX);
    if (q.picture && !picture) throw new Error(`${label} has a picture that cannot be used. Add it again with Edit.`);
    const hint = type !== 'poll' ? text(q.hint, 120) : '';
    const points = type === 'poll' ? clamp(q.points, 0, POINTS_MAX, 0) : 0;
    const level = Object.hasOwn(LEVELS, q.level) ? q.level : 'medium';
    return { type, text: ask, seconds: clamp(q.seconds, 5, 120, usualSeconds(type)), note: text(q.note, 200), options, ...(word && { level }), ...(hint && { hint }), ...(points && { points }), ...(picture && { picture }) };
  });

  const prompts = (Array.isArray(raw.prompts) ? raw.prompts : [])
    .slice(0, MAX_PROMPTS)
    .map((p) => text(p, 100))
    .filter(Boolean);
  const peopleRounds = clamp(raw.peopleRounds || PEOPLE_ROUNDS, 1, 20, PEOPLE_ROUNDS);
  if (!questions.length && !prompts.length) throw new Error('Add at least one question.');
  return { title, questions, prompts, peopleRounds };
}
