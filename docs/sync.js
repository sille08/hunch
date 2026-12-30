// Keeps the same quizzes on every computer the host uses, through one file in the host's own Google Drive. A small
// script in their Google account reads and writes that file. The script's address works for anyone who has it, so
// everything is locked with the host's password before it leaves this browser, and Google only ever holds the locked text.
import { cleanScriptUrl, loadScript, saveScript } from './email.js';
import { cleanQuiz } from './quiz.js';
import { loadRelay, saveRelay } from './relay.js';
import { listQuizzes, replaceQuizzes, sampleQuizzes, savedQuizzes } from './store.js';

const KEY = 'hunch-drive';
const ROUNDS = 600_000; // Makes guessing a password slow. Changing it locks everyone out, so leave it.
export const PASSWORD_MIN = 10;

// ---- the Google script ----

/** What the host pastes into Google Apps Script, in a project of its own so that the email script needs no access to Drive. */
export const DRIVE_SCRIPT = `// Keeps the quizzes from It’s Quiz Time in one file in your Google Drive.
const NAME = 'It’s Quiz Time quizzes (do not edit)';

function doPost(e) {
  let reply;
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    reply = answer(JSON.parse(e.postData.contents));
  } catch (error) {
    reply = { error: error.message };
  } finally {
    lock.releaseLock();
  }
  reply.drive = true;
  return ContentService.createTextOutput(JSON.stringify(reply)).setMimeType(ContentService.MimeType.JSON);
}

function answer(ask) {
  const file = findFile();
  const saved = file && JSON.parse(file.getBlob().getDataAsString('UTF-8'));
  if (ask.op === 'open') return { ok: true, salt: saved ? saved.salt : null };
  if (ask.op === 'create') {
    if (saved) return { ok: true, stale: true };
    const text = pack(ask, 1);
    const made = DriveApp.createFile(NAME, text, 'text/plain');
    PropertiesService.getScriptProperties().setProperty('file', made.getId());
    return { ok: true, rev: 1 };
  }
  if (!saved) return { ok: true, gone: true };
  if (digest(ask.pass) !== saved.check) return { ok: true, refused: true };
  if (ask.op === 'load') return { ok: true, rev: saved.rev, data: saved.data };
  if (ask.op === 'save') {
    if (ask.rev !== saved.rev) return { ok: true, stale: true };
    file.setContent(pack({ salt: ask.salt, pass: ask.newPass || ask.pass, data: ask.data }, saved.rev + 1));
    return { ok: true, rev: saved.rev + 1 };
  }
  throw new Error('This script does not know how to do that.');
}

function pack(from, rev) {
  if (!from.salt || !from.pass || !from.data) throw new Error('Something was missing.');
  return JSON.stringify({ rev: rev, salt: String(from.salt), check: digest(from.pass), data: String(from.data) });
}

function digest(text) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text)));
}

function findFile() {
  const id = PropertiesService.getScriptProperties().getProperty('file');
  if (!id) return null;
  let file;
  try {
    file = DriveApp.getFileById(id);
  } catch (error) {
    DriveApp.getRootFolder(); // Fails too if Drive itself is the problem. Otherwise the file was deleted.
    return null;
  }
  return file.isTrashed() ? null : file;
}
`;

async function ask(url, message) {
  let reply;
  try {
    // Sent as plain text, because Google's scripts cannot answer the check a browser makes before sending JSON.
    const res = await fetch(url, { method: 'POST', body: JSON.stringify(message), credentials: 'omit', signal: AbortSignal.timeout(60_000) });
    reply = await res.json();
  } catch {
    throw new Error('Your Google script did not answer. Check your internet connection, the address, and that “Who has access” is set to “Anyone”.');
  }
  if (reply?.error) throw new Error(`Google could not do that: ${reply.error}`);
  if (!reply?.ok || !reply.drive) throw new Error('That address belongs to another script. Use the one you made for Google Drive.');
  return reply;
}

// ---- locking ----

const toText = (bytes) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const newSalt = () => toText(crypto.getRandomValues(new Uint8Array(16)));

/** Two separate secrets from one password: `key` locks the quizzes and never leaves this browser, `pass` is shown to the script. */
export async function secrets(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: toBytes(salt), iterations: ROUNDS }, base, 512));
  return { salt, key: toText(bits.subarray(0, 32)), pass: toText(bits.subarray(32)) };
}

const aes = (key, use) => crypto.subtle.importKey('raw', toBytes(key), 'AES-GCM', false, [use]);

export async function lock(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key, 'encrypt'), new TextEncoder().encode(JSON.stringify(value)));
  return `${toText(iv)}.${toText(new Uint8Array(body))}`;
}

export async function unlock(text, key) {
  try {
    const [iv, body] = text.split('.').map(toBytes);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aes(key, 'decrypt'), body)));
  } catch {
    throw new Error('The quizzes in your Google Drive could not be opened. The file may have been changed.');
  }
}

// ---- bringing two computers together ----

/** A short mark that changes when the content does (cyrb53). It only notices edits; it protects nothing. */
export function mark(value) {
  if (value === undefined || value === null) return null;
  const text = JSON.stringify(value);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const lower = (quiz) => quiz.title.toLowerCase();

function otherTitle(title, taken) {
  for (let n = 1; ; n++) {
    const end = n === 1 ? ' (other version)' : ` (other version ${n})`;
    const name = title.slice(0, 60 - end.length).trimEnd() + end;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

/**
 * Joins this computer's quizzes with the ones in Drive. `base` has the mark each quiz had when the two last agreed, so
 * it shows which side changed. Nothing depends on the computers' clocks. When both sides changed a quiz, both are kept.
 */
export function mergeQuizzes(mine, theirs, base, newId = () => `quiz-${crypto.randomUUID()}`) {
  const quizzes = {};
  const extra = []; // this computer's version of something that is different in Drive
  for (const id of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const was = base[id] ?? null;
    const here = mark(mine[id]);
    const there = mark(theirs[id]);
    if (here === there || here === was) { if (theirs[id]) quizzes[id] = theirs[id]; } // Drive has the latest, or it was deleted there.
    else if (there === was || !there) { if (mine[id]) quizzes[id] = mine[id]; } // Only changed here. An edit wins over a deletion.
    else { // Changed on both sides.
      quizzes[id] = theirs[id];
      if (mine[id]) extra.push(mine[id]);
    }
  }
  // The same sheet uploaded on two computers has two ids. Keep one if they match, or tell them apart if they do not.
  for (const [id, quiz] of Object.entries(quizzes)) {
    if (theirs[id] || base[id]) continue;
    const twins = Object.entries(quizzes).filter(([other, q]) => other !== id && theirs[other] && lower(q) === lower(quiz));
    if (!twins.length) continue;
    delete quizzes[id];
    if (!twins.some(([, q]) => mark(q) === mark(quiz))) extra.push(quiz);
  }
  const kept = [];
  for (const quiz of extra) {
    const title = otherTitle(quiz.title, new Set(Object.values(quizzes).map(lower)));
    quizzes[newId()] = { ...quiz, title };
    kept.push(quiz.title);
  }
  return { quizzes, kept };
}

/** The Mobile data and Answers email settings. If both sides changed one, Drive's is used. */
export function mergeSettings(mine, theirs, base) {
  return Object.fromEntries(['relay', 'email'].map((k) => {
    const [here, there, was] = [mark(mine[k]), mark(theirs[k]), base[k] ?? null];
    return [k, (here !== was && there === was ? mine[k] : theirs[k]) ?? null];
  }));
}

const same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);
const marks = (things) => Object.fromEntries(Object.entries(things).filter(([, v]) => v).map(([k, v]) => [k, mark(v)]));

// ---- this browser's side ----

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};
const write = (link) => localStorage.setItem(KEY, JSON.stringify(link));

export const driveAddress = () => read()?.url ?? null;
/** 'gone' if the file was deleted, or 'password' if it was changed on another computer. */
export const driveTrouble = () => read()?.trouble ?? null;
export const leaveDrive = () => localStorage.removeItem(KEY);

const settings = () => ({ relay: loadRelay(), email: loadScript() });
const NOT_SAME = 'The password was changed on another computer. Open “Google Drive” and enter the new one.';
const GONE = 'The quizzes are no longer in your Google Drive. Open “Google Drive” and set it up again.';
const BUSY = 'Another computer was saving at the same time. Try again in a moment.';

/** Remembers why Drive said no, so the Google Drive page can ask for what is missing. */
function stop(reply) {
  const trouble = reply.gone ? 'gone' : reply.refused ? 'password' : null;
  if (!trouble) return;
  const link = read();
  if (link) write({ ...link, trouble });
  throw new Error(trouble === 'gone' ? GONE : NOT_SAME);
}

async function load(link) {
  const reply = await ask(link.url, { op: 'load', pass: link.pass });
  stop(reply);
  return { rev: reply.rev, theirs: await unlock(reply.data, link.key) };
}

/** Brings in what is new in Drive, then sends what is new here. */
async function exchange() {
  let changed = false;
  const kept = [];
  for (let tries = 0; tries < 5; tries++) {
    const asked = read();
    if (!asked) return { changed, kept };
    const { rev, theirs } = await load(asked);
    await listQuizzes(); // Adds the sample first if this browser is new.

    // Nothing waits between here and the last `write`, so an edit made meanwhile cannot slip in and be lost.
    const link = read();
    if (link?.key !== asked.key) continue;
    if (link.id !== theirs.id) Object.assign(link, { id: theirs.id, quizzes: {}, settings: {} }); // Set up anew elsewhere, so what was agreed before means nothing.
    const mine = savedQuizzes();
    const merged = mergeQuizzes(mine, theirs.quizzes, link.quizzes);
    const before = settings();
    const after = mergeSettings(before, theirs.settings, link.settings);
    const next = Object.fromEntries(Object.entries(merged.quizzes).map(([id, quiz]) => [id, mark(quiz) === mark(mine[id]) ? quiz : cleanQuiz(quiz)]));
    if (!same(marks(mine), marks(next))) {
      replaceQuizzes(next);
      changed = true;
    }
    if (!same(marks(before), marks(after))) {
      saveRelay(after.relay);
      saveScript(after.email);
      changed = true;
    }
    kept.push(...merged.kept);
    const [drive, here] = [marks(theirs.quizzes), marks(next)];
    const [driveSettings, hereSettings] = [marks(theirs.settings), marks(after)];
    // What already matches is settled. The rest stays marked as changed here until Drive has it.
    const settled = (base, there, now) => {
      const ids = [...new Set([...Object.keys(base), ...Object.keys(there), ...Object.keys(now)])];
      return Object.fromEntries(ids.map((id) => [id, there[id] === now[id] ? now[id] : base[id]]).filter(([, m]) => m));
    };
    link.quizzes = settled(link.quizzes, drive, here);
    link.settings = settled(link.settings, driveSettings, hereSettings);
    write(link);

    if (!same(drive, here) || !same(driveSettings, hereSettings)) {
      const data = await lock({ id: link.id, quizzes: next, settings: after }, link.key);
      const reply = await ask(link.url, { op: 'save', pass: link.pass, salt: link.salt, rev, data });
      stop(reply);
      if (reply.stale) continue;
    }
    const latest = read();
    if (latest?.key !== link.key) continue;
    const sent = (base, there, now) => {
      for (const id of new Set([...Object.keys(there), ...Object.keys(now)])) {
        if (there[id] === now[id]) continue;
        if (now[id]) base[id] = now[id];
        else delete base[id];
      }
    };
    sent(latest.quizzes, drive, here);
    sent(latest.settings, driveSettings, hereSettings);
    write({ ...latest, trouble: undefined, at: Date.now() });
    return { changed, kept };
  }
  throw new Error(BUSY);
}

// One exchange at a time. A change made during one is sent by another straight after it.
let running = null;
let again = false;

/** Returns { changed, kept }: whether anything on this computer changed, and the titles kept in two versions. */
export function sync() {
  again = !!running;
  running ??= (async () => {
    const all = { changed: false, kept: [] };
    try {
      do {
        again = false;
        const { changed, kept } = await exchange();
        all.changed ||= changed;
        all.kept.push(...kept);
      } while (again);
      return all;
    } finally {
      running = null;
    }
  })();
  return running;
}

export const syncing = () => running;
/** True while something changed here is still on its way to Drive. */
export const sending = () => !!running && !!read() && !same(marks(savedQuizzes()), read().quizzes);
export const lastSync = () => read()?.at ?? null;

/** Call before saving an edited quiz. If Drive brought a newer version while it was open, both will be kept. */
export function editedFrom(id, opened) {
  const link = read();
  if (!link || !opened || mark(savedQuizzes()[id]) === opened) return;
  link.quizzes[id] = opened;
  write(link);
}

function checkPassword(password) {
  if (password.length < PASSWORD_MIN) throw new Error(`Use a password of at least ${PASSWORD_MIN} characters.`);
}

/** Connects this browser. The first computer chooses the password, and the others must use the same one. */
export async function joinDrive(address, password) {
  const url = cleanScriptUrl(address);
  if (url === loadScript()) throw new Error('That is your Answers email address. Google Drive needs a script of its own.');
  checkPassword(password);
  const old = read();
  let { salt } = await ask(url, { op: 'open' });
  if (!salt) {
    const made = await secrets(password, newSalt());
    await listQuizzes();
    const quizzes = savedQuizzes();
    const mine = settings();
    const id = crypto.randomUUID();
    const reply = await ask(url, { op: 'create', salt: made.salt, pass: made.pass, data: await lock({ id, quizzes, settings: mine }, made.key) });
    if (!reply.stale) {
      write({ url, id, ...made, quizzes: marks(quizzes), settings: marks(mine), at: Date.now() });
      return { first: true, kept: [] };
    }
    ({ salt } = await ask(url, { op: 'open' }));
  }
  const link = { url, ...(await secrets(password, salt)) };
  const reply = await ask(url, { op: 'load', pass: link.pass });
  if (!reply.data) throw new Error('That is not the password you chose on your other computer.');
  const { id } = await unlock(reply.data, link.key);
  // Entering a changed password carries on from before. Otherwise an untouched sample counts as already known, so one
  // that was deleted on the other computer does not come back.
  Object.assign(link, { id }, old?.id === id ? { quizzes: old.quizzes, settings: old.settings } : { quizzes: marks(await sampleQuizzes()), settings: {} });
  write(link);
  try {
    return { first: false, ...(await sync()) };
  } catch (e) {
    if (old) write(old);
    else leaveDrive();
    throw e;
  }
}

/** Locks the quizzes with a new password. Other computers stop until it is entered there. */
export async function changePassword(password) {
  checkPassword(password);
  await sync();
  const link = read();
  const { rev, theirs } = await load(link);
  const made = await secrets(password, newSalt());
  const reply = await ask(link.url, { op: 'save', pass: link.pass, newPass: made.pass, salt: made.salt, rev, data: await lock(theirs, made.key) });
  if (!reply.rev) throw new Error(BUSY);
  write({ ...read(), ...made });
}
