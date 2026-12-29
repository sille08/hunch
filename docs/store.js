// Quizzes live in this browser. Question sheets move them between computers, and so does the host's Google Drive (sync.js).
import { shrinkPicture } from './photo.js';
import { cleanQuiz } from './quiz.js';
import { readSheet, writeSheet } from './sheet.js';

const KEY = 'hunch-quizzes';

export const sampleQuizzes = async () => ({ 'team-warm-up': cleanQuiz(await (await fetch('sample-quiz.json')).json()) });

/** Every saved quiz by id, without waiting for anything. */
export const savedQuizzes = () => JSON.parse(localStorage.getItem(KEY)) ?? {};
export const replaceQuizzes = (quizzes) => void write(quizzes);

const all = async () => (localStorage.getItem(KEY) ? savedQuizzes() : write(await sampleQuizzes()));

function write(quizzes) {
  try {
    localStorage.setItem(KEY, JSON.stringify(quizzes));
  } catch {
    throw new Error('This browser would not save the quiz. Private windows and full storage can cause that.');
  }
  return quizzes;
}

export async function listQuizzes() {
  return Object.entries(await all())
    .map(([id, quiz]) => ({ id, ...quiz }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export const loadQuiz = async (id) => structuredClone((await all())[id]);

export async function saveQuiz(id, quiz) {
  const clean = cleanQuiz(quiz);
  await all();
  write({ ...savedQuizzes(), [id]: clean }); // Read again without waiting, so nothing that just arrived is lost.
}

export async function deleteQuiz(id) {
  await all();
  const { [id]: _, ...rest } = savedQuizzes();
  write(rest);
}

export function exportQuiz(quiz) {
  const url = URL.createObjectURL(new Blob([writeSheet(quiz)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${quiz.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'quiz'}.xlsx` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves a question sheet, or a .json quiz exported by an earlier version. Returns the saved quiz, or null if the host chose not to replace one. */
export async function importQuiz(file, mayReplace) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let raw;
  if (/\.json$/i.test(file.name)) {
    try {
      raw = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error('That file is not a quiz from this game.');
    }
  } else {
    raw = await readSheet(bytes, file.name);
    for (const [i, q] of raw.questions.entries()) {
      if (!q.picture) continue;
      q.picture = await shrinkPicture(q.picture).catch(() => {
        throw new Error(`The picture for question ${i + 1} could not be used. Try another one.`);
      });
    }
  }
  const quiz = cleanQuiz(raw);
  const twin = (await listQuizzes()).find((q) => q.title.toLowerCase() === quiz.title.toLowerCase());
  if (twin && !mayReplace(twin)) return null;
  await saveQuiz(twin?.id ?? `quiz-${crypto.randomUUID()}`, quiz);
  return quiz;
}
