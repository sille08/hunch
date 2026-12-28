// Turns whatever the editor sends into a quiz the game can trust, or throws a readable error.

import { cleanPhoto } from './avatar.js';
import { HINT_SECONDS } from './game.js';

export const TYPES = ['quiz', 'poll'];
export const PICTURE_MAX = 60_000; // Quizzes share about 5 MB of browser storage.

export const usualSeconds = (type) => (type === 'poll' ? 20 : 40); // Long enough for a hint to be useful.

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
    if (!ask) throw new Error(`${label} has no text.`);
    const options = (Array.isArray(q.options) ? q.options : [])
      .slice(0, 4)
      .map((o) => ({ text: text(o?.text, 80), correct: type === 'quiz' && !!o?.correct }))
      .filter((o) => o.text);
    if (options.length < 2) throw new Error(`${label} needs at least two answers.`);
    if (type === 'quiz' && !options.some((o) => o.correct)) throw new Error(`${label} needs a correct answer marked.`);
    const picture = cleanPhoto(q.picture, PICTURE_MAX);
    if (q.picture && !picture) throw new Error(`${label} has a picture that cannot be used. Add it again with Edit.`);
    const seconds = clamp(q.seconds, 5, 120, usualSeconds(type));
    const hint = type === 'quiz' ? text(q.hint, 120) : '';
    if (hint && seconds <= HINT_SECONDS) throw new Error(`${label} has a hint, but hints open after ${HINT_SECONDS} seconds. Give it more time.`);
    return { type, text: ask, seconds, note: text(q.note, 200), options, ...(hint && { hint }), ...(picture && { picture }) };
  });

  const prompts = (Array.isArray(raw.prompts) ? raw.prompts : [])
    .slice(0, 6)
    .map((p) => text(p, 100))
    .filter(Boolean);
  const peopleRounds = prompts.length ? clamp(raw.peopleRounds, 0, 20, 4) : 0;
  if (!questions.length && !peopleRounds) throw new Error('Add at least one question.');
  return { title, questions, prompts, peopleRounds };
}
