// Quizzes live in this browser. Export and import move them between computers.
import { cleanQuiz } from './quiz.js';

const KEY = 'hunch-quizzes';

async function all() {
  const raw = localStorage.getItem(KEY);
  if (raw) return JSON.parse(raw);
  const sample = cleanQuiz(await (await fetch('sample-quiz.json')).json());
  return write({ 'team-warm-up': sample });
}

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
  write({ ...(await all()), [id]: clean });
}

export async function deleteQuiz(id) {
  const { [id]: _, ...rest } = await all();
  write(rest);
}

export function exportQuiz(quiz) {
  const { id, ...content } = quiz;
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${quiz.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'quiz'}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importQuiz(file) {
  let raw;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not a Front Office Games quiz.');
  }
  await saveQuiz(`quiz-${crypto.randomUUID()}`, raw);
}
