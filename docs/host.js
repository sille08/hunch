import { SCRIPT, answersLink, cleanScriptUrl, loadScript, saveScript, sendAnswers, sendTest } from './email.js';
import { MAX_TEAMS, blurAt, cleanTeams, cleanTiming, hasScores, shuffle } from './game.js';
import { checkRelay, cleanAddress, loadRelay, saveRelay } from './relay.js';
import { shrinkPicture } from './photo.js';
import { MAX_PROMPTS, PEOPLE_ROUNDS, POINTS_MAX, TRUE_FALSE, usualSeconds } from './quiz.js';
import { openRoom, savedRoom } from './room.js';
import { addPhoto, avatar, fmt, h, logo, minutes, mystery, realName, shape, wordRow } from './shared.js';
import { LEVELS, WORD_MAX, canScramble, scramble } from './scramble.js';
import { changeSound, hurryMusic, music, sound, soundLabel } from './sound.js';
import { deleteQuiz, exportQuiz, importQuiz, listQuizzes, loadQuiz, saveQuiz } from './store.js';
import { DRIVE_SCRIPT, PASSWORD_MIN, changePassword, driveAddress, driveTrouble, editedFrom, joinDrive, lastSync, leaveDrive, mark, sending, sync, syncing } from './sync.js';
import { applyTheme, themeButton } from './theme.js';
import { revealSounds } from './tunes.js';

const app = document.getElementById('app');
const status = document.getElementById('status');

let room = null;
let state = null;
let shown = '';
let seen = new Set();
let ticker;
let closesAt = Infinity; // when the question on screen runs out of time
let net;
let unsaved = false;
let endScreen = 'podium'; // or 'awards' or 'results'
let celebrated = false;
let report = null; // what players of the last game said about themselves
let mail = ''; // sending, sent or failed
const MAILED = 'hunch-answers-mailed';
addEventListener('beforeunload', (e) => (unsaved || sending()) && e.preventDefault());

const show = (cls, ...nodes) => {
  clearInterval(ticker);
  app.className = cls;
  app.replaceChildren(...nodes.flat().filter(Boolean));
  scrollTo(0, 0);
};

const count = (n, thing) => `${n} ${thing}${n === 1 ? '' : 's'}`;
const shortUrl = () => room.joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

// ---- library ----

/** `good` can be a function that makes the message, so it is up to date when the page appears. */
async function library(note = '', good = '', check = true) {
  const quizzes = await listQuizzes();
  const problem = h('p', { id: 'problem', class: 'problem', role: 'alert' }, note);
  const done = h('p', { role: 'status', hidden: !good }, typeof good === 'function' ? good() : good);
  const file = h('input', {
    id: 'import', type: 'file', accept: '.xlsx,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json', hidden: true,
    async onchange() {
      try {
        const quiz = await importQuiz(file.files[0], (old) => confirm(`Replace “${old.title}” with this sheet?`));
        if (quiz) library('', `“${quiz.title}” is ready: ${count(quiz.questions.length, 'question')}, ${count(quiz.questions.filter((q) => q.picture).length, 'picture')}.`);
        file.value = '';
      } catch (e) {
        done.textContent = '';
        problem.textContent = e.message;
        file.value = '';
      }
    },
  });
  show('library',
    h('header', {}, h('a', { href: './', class: 'small-logo' }, logo()),
      h('div', { class: 'row' }, file, themeButton('host'), h('button', { type: 'button', class: 'quiet', onclick: () => googleDrive() }, 'Google Drive'), h('button', { type: 'button', class: 'quiet', onclick: () => mobileData() }, 'Mobile data'), h('button', { type: 'button', class: 'quiet', onclick: () => answersEmail() }, 'Answers email'), h('button', { type: 'button', class: 'quiet', onclick: () => file.click() }, 'Upload sheet'), h('button', { type: 'button', onclick: () => newQuiz() }, 'New quiz'))),
    h('h1', {}, 'What are we playing?'), problem, done, driveLine = driveAddress() && h('p', { id: 'drive', role: 'status' }),
    quizzes.length
      ? h('ul', { class: 'quizzes' }, quizzes.map((q) =>
          h('li', {},
            h('div', {}, h('h2', { dir: 'auto' }, q.title), h('p', {}, `${count(q.questions.length, 'question')}, plus up to ${q.peopleRounds || PEOPLE_ROUNDS} about the players`)),
            h('button', { type: 'button', class: 'quiet', onclick: () => exportQuiz(q) }, 'Download sheet'),
            h('button', { type: 'button', class: 'quiet', onclick: () => latest(q.id, (quiz) => editor(q.id, quiz)) }, 'Edit'),
            h('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${q.title}`, onclick: () => removeQuiz(q.id, q.title) }, 'Delete'),
            h('button', { type: 'button', class: 'go', onclick: () => latest(q.id, whoPlays) }, 'Play'))))
      : h('p', { class: 'empty' }, 'No quizzes yet. Make your first one.'),
    h('p', {}, 'To change questions in Excel or Google Sheets, download a quiz as a sheet, edit it, then upload it. ' + (driveAddress()
      ? 'Quizzes are saved in this browser and, locked with your password, in your Google Drive.'
      : 'Quizzes are saved in this browser only, so download the ones you want to keep safe or share. To see them on your other computers too, open Google Drive above.')));
  if (driveLine && check) checkDrive(note, good);
  else if (driveLine) driveSaved();
}

/** Asks first, because there is no way back. */
async function removeQuiz(id, title) {
  const drive = driveAddress() ? ' It also goes from your other computers.' : '';
  if (!confirm(`Delete “${title}”?${drive} This cannot be undone. To keep a copy, cancel and download its sheet first.`)) return;
  await deleteQuiz(id);
  unsaved = false;
  library('', `“${title}” is deleted.`);
}

// ---- the same quizzes on every computer ----

let driveLine = null; // where the quiz list says how things stand with Google Drive

function driveSaved() {
  if (lastSync()) driveLine.textContent = `Up to date with your Google Drive at ${new Date(lastSync()).toLocaleTimeString('en-GB', { timeStyle: 'short' })}.`;
}

const keptNote = (kept) => kept.map((title) => `“${title}” was changed on two computers. Both are kept, one with “other version” in its title.`).join('\n');

async function checkDrive(note = '', good = '') {
  const line = driveLine;
  line.className = '';
  line.textContent = 'Checking your Google Drive… Keep this page open.';
  try {
    const { changed, kept } = await sync();
    if (!line.isConnected) return; // The host has moved on to another page.
    if (changed) await library([note, keptNote(kept)].filter(Boolean).join('\n'), good, false);
    else driveSaved();
  } catch (e) {
    line.className = 'problem';
    line.textContent = `Not up to date with Google Drive. ${e.message} Your changes are safe on this computer.`;
  }
}

/** Opens a quiz, after a short wait if a newer one may be on its way from Google Drive. */
async function latest(id, open) {
  if (syncing()) {
    app.inert = true;
    await Promise.race([syncing().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]);
    app.inert = false;
  }
  const quiz = await loadQuiz(id);
  if (quiz) open(quiz);
  else library('That quiz was deleted on another computer.');
}

// A tab left open on the quiz list looks again when the host comes back to it.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && driveLine?.isConnected && !syncing() && Date.now() - (lastSync() ?? 0) > 15_000) checkDrive();
});

function copyButton(label, text) {
  const button = h('button', {
    type: 'button', class: 'small',
    async onclick() {
      button.textContent = await navigator.clipboard.writeText(text).then(() => 'Copied', () => 'Could not copy');
      setTimeout(() => (button.textContent = label), 2000);
    },
  }, label);
  return button;
}

function googleDrive() {
  const trouble = driveTrouble();
  const known = driveAddress();
  const connected = trouble ? null : known;
  const problem = h('p', { class: 'problem', role: 'alert' });
  const b = (text) => h('strong', {}, text);
  const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
  const address = h('input', { id: 'drive-url', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'https://script.google.com/macros/s/…/exec', value: known ?? '' });
  const password = h('input', { id: 'drive-password', type: 'password', autocomplete: 'off', minlength: PASSWORD_MIN, required: true });
  const see = h('label', { class: 'tick' }, h('input', { type: 'checkbox', onchange: (e) => (password.type = e.target.checked ? 'text' : 'password') }), ' Show the password');
  const label = connected ? 'Change the password' : 'Connect';
  const save = h('button', { type: 'submit', class: 'go' }, label);
  const form = (...fields) => h('form', {
    class: 'questions',
    async onsubmit(e) {
      e.preventDefault();
      problem.textContent = '';
      save.disabled = true;
      save.textContent = 'Talking to Google…';
      try {
        let good = 'The password is changed. Enter the new one on your other computers.';
        let kept = [];
        if (connected) await changePassword(password.value);
        else {
          const done = await joinDrive(address.value, password.value);
          kept = done.kept;
          good = done.first ? 'Your quizzes are now in your Google Drive. On your other computer, open Google Drive here and enter the same address and password.' : 'Connected. This computer now has the same quizzes as your other one.';
        }
        if (save.isConnected) library(keptNote(kept), good, false);
      } catch (err) {
        problem.textContent = err.message;
        save.disabled = false;
        save.textContent = label;
      }
    },
  }, ...fields, field(connected ? 'New password' : `Password for your quizzes, at least ${PASSWORD_MIN} characters`, password), see, problem, h('div', { class: 'row' }, save));

  const disconnect = h('div', { class: 'row' }, h('button', {
    type: 'button', class: 'quiet',
    onclick: () => confirm('Disconnect this computer? Its quizzes stay here and in your Google Drive, but changes will no longer be shared.') && (leaveDrive(), library('', 'This computer is no longer connected to your Google Drive.')),
  }, 'Disconnect this computer'));

  show('library',
    h('header', {}, h('h1', {}, 'Google Drive'), h('button', { type: 'button', class: 'quiet', onclick: () => library() }, 'Back')),
    ...(connected ? [
      h('p', {}, 'This computer is connected. When you change a quiz, it is saved in your Google Drive, and your other computers get it when you open this site there.'),
      h('p', {}, 'To add another computer, open Google Drive on this site there, then enter this address and your password.'),
      h('div', { class: 'row' }, copyButton('Copy the address', connected)),
      h('h2', {}, 'Change the password'),
      h('p', {}, 'Do this if you forgot it, or if someone else may know it. Your other computers then need the new one.'),
      form(),
      disconnect,
    ] : trouble === 'password' ? [
      h('p', {}, 'The password was changed on another computer. Enter the new one to carry on. Changes you made here meanwhile are kept.'),
      form(field('Web app address', address)),
      disconnect,
    ] : [
      trouble && h('p', { class: 'problem' }, 'The file with your quizzes is no longer in your Google Drive. Your quizzes are still on this computer. To start again, use the same address and choose a password.'),
      h('p', {}, 'See the same quizzes on every computer you use. They are kept in your own Google Drive, locked with a password you choose. Your Mobile data and Answers email settings come along too.'),
      h('p', {}, b('Already did this on another computer?'), ' Skip the steps, and enter the same address and password below.'),
      h('ol', { class: 'steps' },
        h('li', {}, h('a', { href: 'https://script.google.com/home/projects/create', target: '_blank', rel: 'noopener' }, 'Open a new Google script'), ' and sign in with your own account. Make a new one even if you already have one for Answers email.'),
        h('li', {}, copyButton('Copy the script', DRIVE_SCRIPT), ' Delete what is in the editor, paste this instead, and press the save icon.'),
        h('li', {}, 'Press ', b('Deploy'), ', then ', b('New deployment'), '. Press the gear and choose ', b('Web app'), '.'),
        h('li', {}, 'Set ', b('Execute as'), ' to ', b('Me'), ' and ', b('Who has access'), ' to ', b('Anyone'), ', then press ', b('Deploy'), '.'),
        h('li', {}, 'Press ', b('Authorize access'), ' and pick your account. Google warns that it has not checked this script, because it is your own. Press ', b('Advanced'), ', then the link to continue, then ', b('Allow'), '. Google asks for access to your whole Drive, but the script only uses the one file it makes.'),
        h('li', {}, 'Copy the ', b('Web app'), ' address, paste it here and choose a password.')),
      form(field('Web app address', address)),
      h('p', {}, 'The address and password are for you only. This browser stays connected, so anyone who uses it can open your quizzes.'),
    ]));
}

// ---- individuals or teams ----

const TEAM_COLORS = ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange']; // .t0 to .t5 in the styles
const PLAYERS_KEY = 'hunch-players';
const USUAL_TIMING = { seconds: 30, hint: 'half', ready: null, auto: null };
const READY_MINUTES = [1, 2, 3, 5, 7, 10, 15];
const AUTO_TIMES = [3, 5, 8, 10, 15, 20, 30];
const TIMES = [10, 15, 20, 30, 45, 60, 90, 120];
const HINT_TIMES = [5, 10, 15, 20, 30, 45, 60, 90];

function lastPlayers() {
  try {
    const { byTeam, teams, askAbout, timing } = JSON.parse(localStorage.getItem(PLAYERS_KEY));
    return { byTeam: !!byTeam, askAbout: askAbout !== false, timing: cleanTiming(timing ?? USUAL_TIMING), teams: cleanTeams(teams).map(({ name, color }) => ({ name, color: TEAM_COLORS[color] ? color : 0 })) };
  } catch {
    return { byTeam: false, askAbout: true, timing: { ...USUAL_TIMING }, teams: [0, 1].map((color) => ({ name: `${TEAM_COLORS[color]} team`, color })) };
  }
}

/** Asked before every game. The last choice and team names are remembered in this browser. */
function whoPlays(quiz) {
  const choice = lastPlayers();
  const problem = h('p', { class: 'problem', role: 'alert' });
  const names = h('div', { class: 'questions' });
  const teams = h('section', { class: 'about team-setup' }, h('h2', {}, 'Teams'),
    h('p', {}, 'Players pick their team when they join. Each question, a team earns the average of its players’ points, so teams do not need to be the same size.'), names);

  const draw = () => {
    teams.hidden = !choice.byTeam;
    names.replaceChildren(
      ...choice.teams.map((t, i) => h('div', { class: 'row team-row' }, h('span', { class: `swatch t${t.color}` }),
        h('input', { value: t.name, maxlength: 20, dir: 'auto', 'aria-label': `Name of team ${i + 1}`, oninput: (e) => ((t.name = e.target.value), (problem.textContent = '')) }),
        choice.teams.length > 2 && h('button', { type: 'button', class: 'quiet', 'aria-label': `Remove team ${i + 1}`, onclick: () => (choice.teams.splice(i, 1), draw()) }, 'Remove'))),
      choice.teams.length < MAX_TEAMS ? h('button', {
        type: 'button', class: 'small',
        onclick() {
          const color = TEAM_COLORS.findIndex((_, c) => !choice.teams.some((t) => t.color === c));
          choice.teams.push({ name: `${TEAM_COLORS[color]} team`, color });
          draw();
          names.querySelector('.team-row:last-of-type input').select();
        },
      }, 'Add a team') : '');
  };
  const mode = (byTeam, label, detail) => h('label', { class: 'mode' },
    h('input', { type: 'radio', name: 'mode', checked: choice.byTeam === byTeam, onchange: () => ((choice.byTeam = byTeam), (problem.textContent = ''), draw()) }),
    h('span', {}, h('strong', {}, label), detail));

  // The host picks one time for the whole game, and when the hint opens in it.
  const pick = (id, label, change) => {
    const select = h('select', { id, onchange: (e) => change(e.target.value) });
    return [select, h('label', { class: 'field' }, h('span', {}, label), select)];
  };
  const fill = (select, options, value) => select.replaceChildren(...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)));
  const [time, timeField] = pick('time', 'Time to answer', (v) => setTiming({ ...choice.timing, seconds: Number(v) || null }));
  const [hint, hintField] = pick('hint-time', 'Hint opens', (v) => setTiming({ ...choice.timing, hint: Number(v) || v }));
  const [ready, readyField] = pick('ready-time', 'Time to get ready', (v) => setTiming({ ...choice.timing, ready: Number(v) * 60 || null }));
  const [auto, autoField] = pick('auto-next', 'Next question', (v) => setTiming({ ...choice.timing, auto: Number(v) || null }));
  function setTiming(timing) {
    const { seconds } = (choice.timing = cleanTiming(timing));
    fill(time, [...TIMES.map((s) => [s, `${s} seconds for every question`]), ['own', 'Each question’s own time']], seconds ?? 'own');
    fill(hint, [
      ['half', seconds ? `Halfway, after ${Math.ceil(seconds / 2)} seconds` : 'Halfway through each question'],
      ...HINT_TIMES.filter((s) => s < seconds && s !== seconds / 2).map((s) => [s, `After ${s} seconds`]),
      ['button', 'When I press a button'], ['off', 'Never, no hints'],
    ], choice.timing.hint);
    fill(ready, [['none', 'No limit, I start the game'], ...READY_MINUTES.map((m) => [m, m === 1 ? '1 minute' : `${m} minutes`])], choice.timing.ready ? choice.timing.ready / 60 : 'none');
    fill(auto, [['none', 'When I press a button'], ...AUTO_TIMES.map((s) => [s, `Automatically, after ${s} seconds`])], choice.timing.auto ?? 'none');
  }
  setTiming(choice.timing);

  draw();
  show('library', h('form', {
    class: 'questions',
    onsubmit(e) {
      e.preventDefault();
      try {
        if (choice.byTeam) choice.teams = cleanTeams(choice.teams);
      } catch (err) {
        problem.textContent = err.message;
        return;
      }
      localStorage.setItem(PLAYERS_KEY, JSON.stringify(choice));
      e.submitter.disabled = true;
      live({ quiz, teams: choice.byTeam ? choice.teams : null, askAbout: choice.askAbout, timing: choice.timing });
    },
  },
    h('header', {}, h('h1', {}, 'Who is playing?'), h('button', { type: 'button', class: 'quiet', onclick: () => library() }, 'Back')),
    h('p', { dir: 'auto' }, quiz.title),
    h('div', { class: 'modes', role: 'radiogroup', 'aria-label': 'Who is playing?' },
      mode(false, 'Individuals', 'Everyone plays for themselves.'), mode(true, 'Teams', 'Shifts or departments compete.')),
    teams,
    h('fieldset', { class: 'timing' }, h('legend', {}, 'Timing'), readyField, timeField, hintField, autoField,
      h('p', {}, 'Getting ready means making an avatar and answering the question about themselves. You start that clock when people have scanned the code, and the game begins when it runs out. If everyone is ready sooner, press “Start now”.'),
      h('p', {}, 'The scores come by themselves after each question. An automatic game then shows them for that long. You can still pause it or move on sooner.')),
    h('label', { class: 'mode' },
      h('input', { type: 'checkbox', id: 'ask-about', checked: choice.askAbout, onchange: (e) => (choice.askAbout = e.target.checked) }),
      h('span', {}, h('strong', {}, 'Ask players about themselves'), 'Each player gets a different question when they join. The game mixes “who said this?” questions from the answers.')),
    problem,
    h('div', { class: 'row' }, h('button', { type: 'submit', class: 'go' }, 'Open the game'))));
}

// ---- mobile data ----

function mobileData() {
  const relay = loadRelay();
  const problem = h('p', { class: 'problem', role: 'alert' });
  const input = (id, value, extra = {}) => h('input', { id, value: value ?? '', required: true, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', ...extra });
  const address = input('relay-address', relay?.address, { placeholder: 'relay.example.com:3478' });
  const username = input('relay-username', relay?.username);
  const credential = input('relay-password', relay?.credential, { type: 'password', autocomplete: 'new-password' });
  const save = h('button', { type: 'submit', class: 'go' }, 'Check and save');
  const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
  show('library',
    h('header', {}, h('h1', {}, 'Mobile data'), h('button', { type: 'button', class: 'quiet', onclick: () => library() }, 'Back')),
    h('p', {}, 'Phones on mobile data often cannot reach this screen directly. A relay passes the game between them. Create a free account at ',
      h('a', { href: 'https://www.expressturn.com/', target: '_blank', rel: 'noopener' }, 'expressturn.com'), ', then copy its server address, username and password here.'),
    h('form', {
      class: 'questions',
      async onsubmit(e) {
        e.preventDefault();
        problem.textContent = '';
        save.disabled = true;
        save.textContent = 'Checking…';
        try {
          const next = { address: cleanAddress(address.value), username: username.value.trim(), credential: credential.value.trim() };
          const works = await checkRelay(next);
          if (!save.isConnected) return; // They pressed Back while it was checking.
          if (!works) throw new Error('The relay did not answer. Check all three details. If they are right, this Wi-Fi may be blocking it.');
          saveRelay(next);
          library('', 'The relay works. Players on mobile data can join your next game.');
        } catch (err) {
          problem.textContent = err.message;
          save.disabled = false;
          save.textContent = 'Check and save';
        }
      },
    },
      field('Server address', address), field('Username', username), field('Password', credential), problem,
      h('div', { class: 'row' }, save, relay && h('button', { type: 'button', class: 'quiet', onclick: () => (saveRelay(null), library()) }, 'Remove relay'))),
    h('p', {}, 'These details are saved in this browser only. They are never sent to players.'));
}

// ---- answers email ----

function answersEmail() {
  const current = loadScript();
  const problem = h('p', { class: 'problem', role: 'alert' });
  const address = h('input', { id: 'script-url', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'https://script.google.com/macros/s/…/exec', value: current ?? '' });
  const save = h('button', { type: 'submit', class: 'go' }, 'Save and send a test');
  const copy = h('button', {
    type: 'button', class: 'small',
    async onclick() {
      copy.textContent = await navigator.clipboard.writeText(SCRIPT).then(() => 'Copied', () => 'Could not copy');
      setTimeout(() => (copy.textContent = 'Copy the script'), 2000);
    },
  }, 'Copy the script');
  const b = (text) => h('strong', {}, text);
  show('library',
    h('header', {}, h('h1', {}, 'Answers email'), h('button', { type: 'button', class: 'quiet', onclick: () => library() }, 'Back')),
    h('p', {}, 'After every game, get an email with what each player said about themselves and their name. A small script in your own Google account sends it, and only to you. Set it up once on this computer:'),
    h('ol', { class: 'steps' },
      h('li', {}, h('a', { href: 'https://script.google.com/home/projects/create', target: '_blank', rel: 'noopener' }, 'Open a new Google script'), ' and sign in with the account that should get the email.'),
      h('li', {}, copy, ' Delete what is in the editor, paste this instead, and press the save icon.'),
      h('li', {}, 'Press ', b('Deploy'), ', then ', b('New deployment'), '. Press the gear and choose ', b('Web app'), '.'),
      h('li', {}, 'Set ', b('Execute as'), ' to ', b('Me'), ' and ', b('Who has access'), ' to ', b('Anyone'), ', then press ', b('Deploy'), '.'),
      h('li', {}, 'Press ', b('Authorize access'), ' and pick your account. Google warns that it has not checked this script, because it is your own. Press ', b('Advanced'), ', then the link to continue, then ', b('Allow'), '.'),
      h('li', {}, 'Copy the ', b('Web app'), ' address and paste it here.')),
    h('form', {
      class: 'questions',
      async onsubmit(e) {
        e.preventDefault();
        problem.textContent = '';
        save.disabled = true;
        save.textContent = 'Sending a test…';
        try {
          const url = cleanScriptUrl(address.value);
          await sendTest(url);
          if (!save.isConnected) return; // They pressed Back while it was sending.
          saveScript(url);
          library('', 'Test email sent. Check your inbox, and the spam folder too. Players’ answers will now arrive after every game.');
        } catch (err) {
          problem.textContent = err.message;
          save.disabled = false;
          save.textContent = 'Save and send a test';
        }
      },
    },
      h('label', { class: 'field' }, h('span', {}, 'Web app address'), address), problem,
      h('div', { class: 'row' }, save, current && h('button', { type: 'button', class: 'quiet', onclick: () => (saveScript(null), library('', 'Answers will no longer be emailed.')) }, 'Stop emailing answers'))),
    h('p', {}, 'Keep this address to yourself: anyone who has it can send you emails through the script. It is saved in this browser only and never sent to players.'));
}

// ---- editor ----

const KINDS = { quiz: 'MCQ question', write: 'Writing question', scramble: 'Scrambled word', truefalse: 'True or false', poll: 'No wrong answer' };
const ASK = { quiz: 'Ask something', write: 'Ask something players answer in their own words', scramble: 'Give a clue, such as “Where guests check in” (optional)', truefalse: 'Write something that is true or false', poll: 'Ask for an opinion' };

const ADD = { quiz: 'Add a MCQ question', write: 'Add a writing question', scramble: 'Add a scrambled word', truefalse: 'Add a true or false', poll: 'Add one with no wrong answer' };
/** What a quiz can be made of. `mix` offers every type of question. */
const QUIZ_KINDS = [
  ['quiz', 'MCQ', 'Players pick from up to four answers.'],
  ['write', 'Theory', 'Players type their own answer, and you decide which are right.'],
  ['scramble', 'Scrambled words', 'You type a word, the game mixes its letters, and players put them in order.'],
  ['mix', 'Mix', 'Every type in one quiz, with true or false and no wrong answer too.'],
];

function newQuiz() {
  show('library',
    h('header', {}, h('h1', {}, 'What kind of quiz?'), h('button', { type: 'button', class: 'quiet', onclick: () => library() }, 'Back')),
    h('div', { class: 'modes kinds-of-quiz' }, QUIZ_KINDS.map(([kind, label, detail]) => h('button', { type: 'button', class: 'mode', 'data-kind': kind, onclick: () => editor(undefined, null, kind) }, h('span', {}, h('strong', {}, label), detail)))),
    h('p', {}, 'You can still add other types of questions later.'));
}

const blank = (type) => ({
  type, text: '', seconds: usualSeconds(type), note: '', ...(type === 'poll' && { points: 500 }), ...(type === 'scramble' && { level: 'medium' }),
  // A true or false question starts with neither picked, so a forgotten one is noticed when saving.
  options: type === 'scramble' ? [{ text: '', correct: true }] : type === 'truefalse' ? TRUE_FALSE.map((text) => ({ text, correct: false })) : Array.from({ length: 4 }, (_, i) => ({ text: '', correct: type === 'quiz' && i === 0 })),
});

/** Just the type a quiz is made of so far, or `mix`. */
const kindOf = ({ questions }) => (QUIZ_KINDS.some(([k]) => k === questions[0]?.type) && questions.every((q) => q.type === questions[0].type) ? questions[0].type : 'mix');

/** The word to mix, how hard, and an example of what players will see. */
function scrambleRow(q, i) {
  const example = h('div', { class: 'example' });
  const draw = () => {
    const word = q.options[0].text.replace(/\s+/g, ' ').trim();
    if (!canScramble(word)) return example.replaceChildren(h('p', {}, 'Type a word with at least three letters to see it mixed.'));
    const mixed = scramble(word, q.level, shuffle);
    example.replaceChildren(mixedRow(mixed), h('button', { type: 'button', class: 'small quiet', onclick: draw }, 'Mix again'), h('p', {}, 'Only an example. Every game mixes the letters again.'));
  };
  draw();
  return h('div', { class: 'word-setup' },
    h('label', { class: 'field' }, h('span', {}, 'Word'), h('input', { class: 'the-word', value: q.options[0].text, maxlength: WORD_MAX, dir: 'auto', autocomplete: 'off', placeholder: 'Reception', oninput: (e) => ((q.options[0].text = e.target.value), draw()) })),
    h('div', { class: 'levels', role: 'radiogroup', 'aria-label': `How hard question ${i + 1} is` }, Object.entries(LEVELS).map(([level, label]) => h('label', { class: 'mode' },
      h('input', { type: 'radio', name: `level-${i}`, value: level, checked: q.level === level, onchange: () => ((q.level = level), draw()) }),
      h('span', {}, h('strong', {}, label), LEVEL_HELP[level])))),
    example);
}
const LEVEL_HELP = { easy: 'First and last letters stay in place.', medium: 'Every letter is mixed.', hard: 'Mixed, plus two letters that do not belong.' };

function editor(id = `quiz-${Date.now().toString(36)}`, existing = null, kind = existing ? kindOf(existing) : 'mix') {
  const quiz = existing ?? {
    title: '', peopleRounds: PEOPLE_ROUNDS, questions: [blank(kind === 'mix' ? 'quiz' : kind)], prompts: [],
  };
  const savedTitle = quiz.title; // The title box changes the quiz itself.
  const list = h('div', { class: 'questions' });
  const prompts = h('div', { class: 'prompts' });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const touch = () => (unsaved = true);
  const field = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);

  const drawPrompts = () =>
    prompts.replaceChildren(
      ...quiz.prompts.map((p, i) => h('div', { class: 'row' },
        h('input', { value: p, maxlength: 100, dir: 'auto', 'aria-label': `Question ${i + 1} about the players`, oninput: (e) => (quiz.prompts[i] = e.target.value) }),
        h('button', { type: 'button', class: 'quiet', 'aria-label': `Remove question ${i + 1} about the players`, onclick: () => (quiz.prompts.splice(i, 1), touch(), drawPrompts()) }, 'Remove'))),
      quiz.prompts.length < MAX_PROMPTS ? h('button', { type: 'button', class: 'small', onclick: () => (quiz.prompts.push(''), touch(), drawPrompts(), prompts.querySelector('.row:last-of-type input').focus()) }, 'Add your own question') : '');

  const pictureRow = (q, i) => {
    const row = h('div', { class: 'row' });
    const trouble = h('p', { class: 'problem', role: 'alert' });
    const file = h('input', {
      type: 'file', accept: 'image/*', hidden: true, 'aria-label': `Picture file for question ${i + 1}`,
      async onchange() {
        const picked = file.files[0];
        if (!picked) return;
        trouble.textContent = '';
        try {
          q.picture = await shrinkPicture(picked);
          touch();
        } catch (e) {
          trouble.textContent = e.message;
        }
        file.value = '';
        draw();
      },
    });
    const draw = () => row.replaceChildren(...[
      q.picture && h('img', { class: 'thumb', src: q.picture, alt: `Picture for question ${i + 1}` }),
      h('button', { type: 'button', class: 'small', onclick: () => file.click() }, q.picture ? 'Change picture' : 'Add a picture'),
      q.picture && h('button', { type: 'button', class: 'small quiet', onclick: () => (delete q.picture, touch(), draw()) }, 'Remove picture'),
      file, trouble,
    ].filter(Boolean));
    draw();
    return row;
  };

  const move = (i, by) => {
    const [q] = quiz.questions.splice(i, 1);
    quiz.questions.splice(i + by, 0, q);
    touch();
    drawQuestions();
    list.children[i + by].scrollIntoView({ block: 'nearest' });
  };

  const drawQuestions = () =>
    list.replaceChildren(...quiz.questions.map((q, i) => {
      const either = q.type === 'truefalse';
      const write = q.type === 'write';
      const word = q.type === 'scramble';
      while (!either && !word && q.options.length < 4) q.options.push({ text: '', correct: false });
      return h('fieldset', {},
        h('legend', {}, `${i + 1}. ${KINDS[q.type]}`),
        h('textarea', { rows: 2, maxlength: 160, dir: 'auto', 'aria-label': `Text of question ${i + 1}`, placeholder: ASK[q.type], oninput: (e) => (q.text = e.target.value) }, q.text),
        pictureRow(q, i),
        write && h('p', {}, 'Players type their own answer. When time is up, you see every answer and tap the right ones. Any you fill in here are marked for you, and you can still change that in the game.'),
        word ? scrambleRow(q, i) : h('div', { class: 'options' }, q.options.map((o, k) => h('div', { class: `option a${k}` }, shape(k),
          either ? h('strong', {}, o.text) : h('input', { value: o.text, maxlength: 80, dir: 'auto', 'aria-label': `${write ? 'Right answer' : 'Answer'} ${k + 1}`, placeholder: write ? `Right answer ${k + 1} (optional)` : k < 2 ? `Answer ${k + 1}` : `Answer ${k + 1} (optional)`, oninput: (e) => (o.text = e.target.value) }),
          !write && q.type !== 'poll' && h('label', { class: 'tick' }, either
            ? h('input', { type: 'radio', name: `correct-${i}`, checked: o.correct, onchange: () => q.options.forEach((other) => (other.correct = other === o)) })
            : h('input', { type: 'checkbox', checked: o.correct, onchange: (e) => (o.correct = e.target.checked) }), 'Correct')))),
        h('div', { class: 'row meta' },
          field('Seconds', h('input', { type: 'number', min: 5, max: 120, value: q.seconds, oninput: (e) => (q.seconds = Number(e.target.value)) })),
          q.type === 'poll' && field(`Points for everyone who answers in time (0 to ${POINTS_MAX}, 0 for none)`, h('input', { type: 'number', min: 0, max: POINTS_MAX, value: q.points ?? 0, oninput: (e) => (q.points = Number(e.target.value)) })),
          q.type !== 'poll' && field('Hint, for half the points (optional)', h('input', { value: q.hint ?? '', maxlength: 120, dir: 'auto', placeholder: either || write || word ? 'If empty, there is no hint' : 'If empty, wrong answers are taken away', oninput: (e) => (q.hint = e.target.value) })),
          q.type !== 'poll' && field('Fun fact shown after (optional)', h('input', { value: q.note ?? '', maxlength: 200, dir: 'auto', oninput: (e) => (q.note = e.target.value) }))),
        h('div', { class: 'row tools' },
          h('button', { type: 'button', class: 'quiet', disabled: i === 0, onclick: () => move(i, -1) }, 'Move up'),
          h('button', { type: 'button', class: 'quiet', disabled: i === quiz.questions.length - 1, onclick: () => move(i, 1) }, 'Move down'),
          h('button', { type: 'button', class: 'quiet', onclick: () => (quiz.questions.splice(i, 1), touch(), drawQuestions()) }, 'Remove')));
    }));

  const add = (type) => {
    quiz.questions.push(blank(type));
    touch();
    drawQuestions();
    list.lastElementChild.querySelector('textarea').focus();
  };

  const adds = h('div', { class: 'row', id: 'adds' });
  const drawAdds = () => adds.replaceChildren(
    ...Object.entries(ADD).filter(([type]) => kind === 'mix' || type === kind).map(([type, label]) => h('button', { type: 'button', onclick: () => add(type) }, label)),
    kind === 'mix' ? '' : h('button', { type: 'button', class: 'quiet', onclick: () => ((kind = 'mix'), drawAdds()) }, 'Other types of questions'));
  drawAdds();

  const opened = mark(existing);
  drawPrompts();
  drawQuestions();
  unsaved = false;
  show('library editor',
    h('form', {
      oninput: () => (touch(), (problem.textContent = '')),
      async onsubmit(e) {
        e.preventDefault();
        try {
          editedFrom(id, opened);
          await saveQuiz(id, quiz);
          unsaved = false;
          library();
        } catch (err) {
          problem.textContent = err.message;
        }
      },
    },
      h('header', {}, h('h1', {}, existing ? 'Edit quiz' : 'New quiz'),
        h('button', { type: 'button', class: 'quiet', onclick: () => (!unsaved || confirm('Leave without saving?')) && ((unsaved = false), library()) }, 'Cancel')),
      field('Title', h('input', { id: 'title', value: quiz.title, maxlength: 60, dir: 'auto', oninput: (e) => (quiz.title = e.target.value) })),
      h('section', { class: 'about' },
        h('h2', {}, 'About the players'),
        h('p', {}, 'Each player gets one question when they join, and nobody shares one until they run out. The game asks yours first, then its own. It turns the answers into “who said this?” questions and mixes them in.'),
        prompts,
        field('How many “who said this?” questions in a game', h('input', { type: 'number', min: 1, max: 20, value: quiz.peopleRounds || PEOPLE_ROUNDS, oninput: (e) => (quiz.peopleRounds = Number(e.target.value)) }))),
      h('h2', {}, 'Questions'), list,
      adds,
      h('div', { class: 'savebar' }, problem,
        existing && h('button', { type: 'button', class: 'quiet', onclick: () => removeQuiz(id, savedTitle) }, 'Delete quiz'),
        h('button', { type: 'submit', class: 'go' }, 'Save quiz'))));
}

// ---- live game ----

function live(source) {
  if (source.quiz) {
    status.hidden = false;
    status.textContent = 'Opening the room…';
  }
  net = openRoom({
    ...source,
    onStatus(text) {
      status.hidden = !text;
      status.textContent = text ?? '';
    },
    onMessage(m) {
      if (m.type === 'hosting') {
        room = m;
        shown = '';
        endScreen = 'podium';
        celebrated = false;
        report = null;
        mail = '';
      } else if (m.type === 'state') {
        state = m;
        draw();
      } else if (m.type === 'report') report = m.report;
      else if (m.type === 'photo') addPhoto(m.id, m.data);
      else if (m.type === 'closed') leave(m.reason);
    },
  });
}

function leave(note = '') {
  room = state = null;
  music(null);
  shown = '';
  seen = new Set();
  library(note, report && (() => emailButton()));
}

const next = (label, extra = {}) => h('button', { type: 'button', id: 'next', class: 'go', onclick: () => net.send({ type: 'next', step: state.step }), ...extra }, label);

function bar(...right) {
  const mute = h('button', { type: 'button', class: 'quiet', onclick: () => (mute.textContent = changeSound()) }, soundLabel());
  return h('footer', { class: 'bar' },
    h('span', {}, ['lobby', 'end'].includes(state.phase) ? state.title : `Join at ${shortUrl()} with ${room.code}`),
    h('button', { type: 'button', class: 'quiet', onclick: () => (state.phase === 'end' || confirm('End this game for everyone?')) && endGame() }, state.phase === 'end' ? 'Back to quizzes' : 'End game'),
    themeButton('host', () => net.sendTheme()), mute, ...right);
}

/** A game that is stopped early still sends its answers. */
function endGame() {
  const early = state.phase !== 'end';
  if (early) report = net.report();
  net.send({ type: 'finish' });
  leave();
  if (early) emailAnswers();
}

/** Emails what players said about themselves, once per game. Reloading the last screen does not send it again. */
async function emailAnswers() {
  const mine = report;
  if (!mine || !loadScript()) return;
  const status = (value) => {
    if (mine.id !== report?.id) return; // The host has moved on to another game.
    mail = value;
    document.getElementById('email')?.replaceWith(emailButton());
  };
  if (sessionStorage.getItem(MAILED) === mine.id) return status('sent');
  status('sending');
  try {
    await sendAnswers(loadScript(), mine);
    sessionStorage.setItem(MAILED, mine.id);
    status('sent');
  } catch (e) {
    console.warn(e.message);
    status('failed');
  }
}

function emailButton() {
  if (!report) return '';
  // Without the Google script, a ready-written email opens beside the game. Some browsers show webmail in the same tab.
  if (!loadScript()) return h('a', { id: 'email', class: 'button', target: '_blank', rel: 'noopener', href: answersLink(report) }, 'Email the answers');
  if (mail === 'failed') return h('button', { type: 'button', id: 'email', onclick: emailAnswers }, 'Answers not sent. Try again');
  return h('strong', { id: 'email', role: 'status' }, mail === 'sent' ? 'Answers emailed to you' : 'Emailing the answers…');
}

const removePlayer = (p) => confirm(`Remove ${p.name} from the game?`) && net.send({ type: 'kick', id: p.id });

const badge = (p) => state.teams ?
  h('li', { class: `chip${p.connected ? '' : ' away'}` },
    h('button', { type: 'button', title: `Remove ${p.name}`, 'aria-label': `Remove ${p.name}`, onclick: () => removePlayer(p) }, avatar(p.avatar), h('strong', { dir: 'auto' }, p.name))) :
  h('li', { class: `badge${p.connected ? '' : ' away'}` },
    h('button', { type: 'button', title: `Remove ${p.name}`, 'aria-label': `Remove ${p.name}`, onclick: () => removePlayer(p) },
      h('small', {}, 'Hello, I’m'), avatar(p.avatar), h('strong', { dir: 'auto' }, p.name)));

const VIEWS = {
  lobby() {
    show('stage lobby', logo(),
      h('section', { class: 'ticket' },
        h('p', {}, 'Go to ', h('strong', {}, shortUrl())),
        h('p', { class: 'bigcode', 'aria-label': `Game code ${room.code}` }, room.code.slice(0, 3), h('span', {}, room.code.slice(3))),
        h('img', { src: room.qr, alt: 'QR code that opens the join page', width: 240, height: 240 }),
        h('p', {}, 'or scan with your phone')),
      h('h1', {}, h('span', { id: 'count' }), h('span', { id: 'ready', role: 'timer', hidden: true })), h('ul', { class: 'side' }), h('ul', { class: 'side' }),
      bar(h('button', { type: 'button', id: 'clock' }), next('Start the game')));
    music('lobby');
    let last;
    ticker = setInterval(() => {
      if (!state.startsAt) return;
      const left = Math.max(0, Math.ceil((startsAt - performance.now()) / 1000));
      showReady();
      if (left !== last && left <= 5 && left > 0) sound('tick');
      last = left;
    }, 200);
  },
  intro() {
    const q = state.question;
    show('stage intro', h('div', { class: 'centre' },
      h('p', {}, whichQuestion(q)),
      q.about && avatar(q.about.avatar, 'huge'),
      q.type === 'people' && h('p', { class: 'kicker' }, q.format === 'who' ? `Who said this? ${q.prompt}` : `What did ${q.about.name} say?`),
      h('h1', { dir: 'auto' }, q.text),
      h('div', { class: 'fuse' }, h('i', { style: `animation-duration:${state.remaining}ms` }))), bar());
    music(null);
    sound('intro');
  },
  question() {
    const q = state.question;
    const clock = h('div', { class: 'clock', role: 'timer' });
    const end = (closesAt = performance.now() + state.remaining);
    show('stage asking', heading(q),
      h('div', { class: 'middle' }, clock, q.about ? avatar(q.about.avatar, 'huge') : q.format === 'who' ? h('div', { class: 'mystery' }, mystery(), h('b', {}, '?')) : picture(q) ?? h('div'), h('div', { class: 'tally' }, h('b', { id: 'tally' }), h('span', {}, 'answered'))),
      q.type === 'write' ? h('p', { class: 'note type-it' }, 'Type your answer on your phone') : q.type === 'scramble' ? mixedRow(q.mixed) : options(q), bar(state.hintButton && h('button', { type: 'button', id: 'give-hint', onclick: (e) => (e.currentTarget.remove(), net.send({ type: 'hint', step: state.step })) }, 'Open the hint'), next(q.type === 'write' ? 'Stop and see the answers' : q.type === 'poll' ? 'Show the votes' : 'Show the answer')));
    music('think');
    const photo = app.querySelector('.picture');
    let last;
    const tick = () => {
      const ms = end - performance.now();
      if (photo) {
        // The power makes it clear a little faster at first, so there is time to answer once it can be recognised. Sized to the picture, so every screen is as hard.
        const blur = blurAt(q, ms) ** 1.5 * photo.clientHeight * 0.12;
        photo.style.filter = blur ? `blur(${blur.toFixed(1)}px)` : '';
      }
      const left = Math.max(0, Math.ceil(ms / 1000));
      if (left === last) return;
      last = left;
      clock.textContent = left;
      clock.classList.toggle('hurry', left <= 5);
      if (left <= 5 && left > 0) sound('tick');
      if (left === 5) hurryMusic();
    };
    tick();
    ticker = setInterval(tick, 100);
  },
  /** The host decides which typed answers are right. */
  judge() {
    const q = state.question;
    show('stage judging', heading(q),
      h('p', { class: 'note', dir: 'auto' }, h('span', { id: 'judge-help' }), q.expected.length > 0 && ` Expected: ${q.expected.join(' or ')}`),
      h('ul', { id: 'written', class: 'written' }), bar(next('')));
    music(null);
  },
  reveal() {
    const q = state.question;
    if (q.type === 'write') {
      show('stage judging revealed', heading(q),
        h('div', { class: 'middle' }, picture(q), h('p', { class: 'note', dir: 'auto' }, q.right.length ? `Answer: ${q.right.join(' or ')}` : 'Nobody had it right', q.note && h('small', {}, q.note))),
        h('ul', { class: 'written' }, [...q.written].sort((a, b) => b.correct - a.correct || b.count - a.count).map((w) => h('li', { class: w.correct ? 'yes' : 'dim' }, h('span', { dir: 'auto' }, w.text), h('b', {}, w.count)))),
        bar(next('Show the scores')));
      music(null);
      revealSounds({ type: q.type, options: q.written }, state.number, false).forEach((name) => sound(name));
      closesAt = Infinity;
      return;
    }
    if (q.type === 'scramble') {
      const right = q.written.filter((w) => w.correct).reduce((sum, w) => sum + w.count, 0);
      const row = h('div', { class: 'unscramble' });
      show('stage asking revealed', heading(q),
        h('div', { class: 'middle' }, picture(q), h('p', { class: 'note', dir: 'auto' }, right ? `${right} of ${state.guessers} got it` : 'Nobody got it this time', q.note && h('small', {}, q.note))),
        row, bar(next('Show the scores')));
      music(null);
      // The sound for the answer lands with the last letter.
      const lands = unscramble(row, q.mixed);
      const names = revealSounds({ type: q.type, options: q.written }, state.number, performance.now() > closesAt - 250);
      names.forEach((name, i) => sound(name, i === names.length - 1 ? lands : 0));
      closesAt = Infinity;
      return;
    }
    const who = q.type === 'people' && q.about;
    show('stage asking revealed', heading(q),
      h('div', { class: 'middle' }, who && avatar(who.avatar, 'huge'), picture(q), (who || q.note) && h('p', { class: 'note', dir: 'auto' }, who ? (q.format === 'who' ? `It was ${who.name}!` : `${who.name} said “${q.options.find((o) => o.correct).text}”`) : q.note)),
      options(q), bar(...(hasScores(q) ? [next('Show the scores')] : moveOn())));
    music(null);
    // The clock and this screen can disagree by a moment. The second sound waits for the first.
    revealSounds(q, state.number, performance.now() > closesAt - 250).forEach((name, i) => sound(name, i * 1.1));
    closesAt = Infinity;
  },
  board() {
    sound('scores');
    music('lobby', 1.2); // after the sound for the scores
    if (state.teams) return teamBoard();
    const top = state.players.slice(0, 6);
    const best = Math.max(1, top[0]?.score ?? 1);
    show('stage board', scoresTop(),
      h('ol', {}, top.map((p) => h('li', { class: p.rank === 1 ? 'first' : '' }, h('b', {}, p.rank), avatar(p.avatar),
        h('div', {},
          h('p', {}, h('strong', { dir: 'auto' }, p.name),
            p.rank === 1 && p.score > 0 && p.phrase ? h('q', { dir: 'auto' }, p.phrase) : p.streak > 2 ? h('em', {}, `${p.streak} in a row`) : p.prevRank > p.rank ? h('em', {}, `Up ${p.prevRank - p.rank}`) : ''),
          h('i', { style: `width:${(100 * p.score) / best}%` })),
        h('span', {}, fmt(p.score), p.gain ? h('small', {}, `+${fmt(p.gain)}`) : '')))),
      bar(...moveOn()));
  },
  end() {
    music('party', celebrated ? 0 : 2.6); // after the fanfare
    if (endScreen === 'results') return results();
    if (endScreen === 'awards') return awards();
    const { teams } = state;
    const podium = (teams ?? state.players).slice(0, 3);
    const winners = (teams ?? podium).filter((p) => p.rank === 1).map((p) => p.name);
    show('stage end',
      h('h1', {}, podium[0] ? `${winners.join(' and ')} win${winners.length > 1 ? '' : 's'}!` : 'That’s all'),
      h('section', { class: 'podium' }, podium.map((p, i) => h('div', { class: `place p${i + 1}` },
        i === 0 && p.phrase ? h('q', { dir: 'auto' }, p.phrase) : '', teams ? h('div', { class: 'crew' }, p.best.map((m) => avatar(m.avatar))) : avatar(p.avatar, '', 'full'), h('div', { class: teams && `t${p.color}` }, h('b', {}, p.rank), h('strong', { dir: 'auto' }, p.name), realName(p) && h('em', { dir: 'auto' }, realName(p)), h('span', {}, fmt(p.score)))))),
      bar(emailButton(), state.awards.length ? go('awards', 'Fun awards') : go('results', 'Full results')));
    if (celebrated) return;
    celebrated = true;
    sound('win');
    emailAnswers();
  },
};

/** The awards arrive one at a time, and the one for last place comes at the end. */
function awards() {
  const names = (a) => new Intl.ListFormat('en').format(a.winners.map((w) => w.name));
  show('stage awards', h('h1', {}, 'And the awards go to…'),
    h('ul', { class: `n${state.awards.length}` }, state.awards.map((a, i) => h('li', { class: a.last && 'last', style: `animation-delay:${0.3 + i * 0.7}s` },
      h('div', { class: 'faces' }, a.winners.map((w) => avatar(w.avatar))),
      h('h2', {}, a.title), h('strong', { dir: 'auto' }, names(a)), h('p', {}, a.detail)))),
    bar(emailButton(), go('results', 'Full results')));
  state.awards.forEach((a, i) => sound(a.last ? 'trombone' : i ? 'boing' : 'tada', 0.3 + i * 0.7));
}

function teamBoard() {
  const best = Math.max(1, state.teams[0]?.score ?? 1);
  show('stage board', scoresTop(),
    h('ol', {}, state.teams.map((t) => h('li', {}, h('b', {}, t.rank), t.best[0] ? avatar(t.best[0].avatar) : h('span'),
      h('div', {},
        h('p', {}, h('strong', { dir: 'auto' }, t.name), t.prevRank > t.rank && h('em', {}, `Up ${t.prevRank - t.rank}`), t.best[0] && h('em', { dir: 'auto' }, `Top player: ${t.best[0].name}`)),
        h('i', { class: `t${t.color}`, style: `width:${(100 * t.score) / best}%` })),
      h('span', {}, fmt(t.score), t.gain ? h('small', {}, `+${fmt(t.gain)}`) : '')))),
    bar(...moveOn()));
}

const go = (screen, label) => h('button', { type: 'button', id: 'next', class: 'go', onclick: () => ((endScreen = screen), VIEWS.end()) }, label);

/** Everyone's place. Up to 40 players fit at once; the list scrolls inside itself beyond that. */
function results() {
  const { players, teams } = state;
  const teamOf = (p) => teams?.find((t) => t.id === p.team);
  const columns = Math.min(4, Math.max(1, Math.ceil(players.length / 10)));
  // Two names fill a narrow column, so there the team shows as a colour, explained by the list at the top.
  const under = (p) => [realName(p), columns < 3 && teamOf(p)?.name].filter(Boolean).join(', ');
  show(`stage results${columns > 3 ? ' tight' : ''}`, h('div', { class: 'results-top' }, h('h1', {}, 'Final results'),
    teams && h('ul', { class: 'team-scores' }, teams.map((t) => h('li', { class: `team t${t.color}`, dir: 'auto' }, `${t.rank}. ${t.name}: ${fmt(t.score)}`)))),
    h('ol', { tabindex: '0', 'aria-label': 'Final results', style: `--columns:${columns};--rows:${Math.ceil(players.length / columns)}` }, players.map((p) =>
      h('li', { class: p.rank === 1 ? 'first' : '' }, h('b', !teams ? {} : { class: `t${teamOf(p).color}`, title: teamOf(p).name }, p.rank), avatar(p.avatar), h('strong', { dir: 'auto' }, p.name, under(p) && h('small', { dir: 'auto' }, under(p))),
        h('span', {}, h('b', {}, fmt(p.score)), h('small', {}, `${p.right} right`))))),
    bar(emailButton(), go('podium', 'Show the winners')));
}

const picture = (q) => (q.picture ? h('img', { class: 'picture', src: q.picture, alt: 'Picture for this question' }) : null);

const whichQuestion = (q) => `${q.type === 'scramble' ? `Scrambled word, ${LEVELS[q.level].toLowerCase()}. ` : ''}${q.type === 'truefalse' ? 'True or false? ' : q.type === 'write' ? 'Write your answer. ' : ''}Question ${state.number} of ${state.total}${q.type === 'poll' ? `. No wrong answer${q.points ? `, ${fmt(q.points)} points for answering in time` : ''}` : ''}`;

const heading = (q) =>
  h('header', {}, h('p', { dir: 'auto' }, q.format === 'who' ? `Who said this? ${q.prompt}` : q.format === 'what' ? `What did ${q.about.name} say?` : whichQuestion(q)), h('h1', { dir: 'auto' }, q.text));

/** The mixed letters in the places of the word. In a hard word there are more letters than places, so the rest go at the end. */
function mixedRow({ pattern, tiles }) {
  const tile = (c, i) => h('span', { class: 'tile', 'data-tile': i }, c);
  const places = pattern.filter((c) => c === null).length;
  return wordRow(pattern, (n) => tile(tiles[n], n), ...tiles.slice(places).map((c, i) => tile(c, places + i)));
}

/**
 * Shows the mixed letters, then lets them shake, fly to their own places one after another, turn green and take a bow.
 * Letters that do not belong drop off the screen. Returns the seconds until the last one lands.
 */
function unscramble(box, mixed) {
  const before = mixedRow(mixed);
  box.replaceChildren(before);
  const { fontSize } = getComputedStyle(before);
  const from = new Map([...before.querySelectorAll('[data-tile]')].map((t) => [Number(t.dataset.tile), t.getBoundingClientRect()]));
  const after = wordRow(mixed.pattern, (n) => h('span', { class: 'tile', 'data-tile': mixed.solved[n] }, mixed.tiles[mixed.solved[n]]));
  after.classList.add('solved');
  box.replaceChildren(after);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;

  const SHAKE = 500;
  const FLIGHT = 850;
  const letters = [...after.querySelectorAll('[data-tile]')];
  const gap = Math.min(160, 1500 / letters.length);
  const lands = SHAKE + gap * (letters.length - 1) + FLIGHT;
  const mixedLook = { background: 'var(--yellow)', color: 'var(--ink)' };
  const greenLook = { background: 'var(--green)', color: 'var(--white)' };
  letters.forEach((tile, i) => {
    const to = tile.getBoundingClientRect();
    const start = from.get(Number(tile.dataset.tile));
    const x = start.left + start.width / 2 - to.left - to.width / 2;
    const y = start.top + start.height / 2 - to.top - to.height / 2;
    const size = start.width / to.width; // The word alone can be larger than it was with extra letters.
    const at = `translate(${x}px, ${y}px)`;
    const wait = SHAKE + gap * i;
    const lift = (i % 2 ? 1 : -1) * to.height * 1.1; // Every other letter goes under instead of over.
    tile.style.zIndex = letters.length - i;
    tile.animate([
      { transform: `${at} rotate(0deg) scale(${size})`, ...mixedLook },
      { transform: `translate(${x / 2}px, ${y / 2 + lift}px) rotate(${i % 2 ? -180 : 180}deg) scale(1.25)`, ...mixedLook, offset: 0.5 },
      { transform: `translate(0, 0) rotate(${i % 2 ? -360 : 360}deg) scale(1.12)`, ...greenLook, offset: 0.85 },
      { transform: `translate(0, 0) rotate(${i % 2 ? -360 : 360}deg) scale(1)`, ...greenLook },
    ], { delay: wait, duration: FLIGHT, easing: 'ease-in-out', fill: 'backwards' });
    // Added after the flight, so the flight's waiting pose does not cover the shake.
    tile.animate([0, -7, 7, -7, 7, 0].map((turn) => ({ transform: `${at} rotate(${turn}deg) scale(${size})`, ...mixedLook })), { duration: SHAKE });
  });
  // The whole word takes a bow.
  [...after.querySelectorAll('.tile')].forEach((tile, i) => tile.animate([{ translate: '0 0' }, { translate: '0 -28%' }, { translate: '0 0' }], { delay: lands + 60 * i, duration: 380, easing: 'ease-out' }));
  const home = box.getBoundingClientRect();
  for (const [i, spot] of from) {
    if (mixed.solved.includes(i)) continue;
    const tile = h('span', { class: 'tile stray', 'aria-hidden': 'true', style: `left:${spot.left - home.left}px;top:${spot.top - home.top}px;width:${spot.width}px;height:${spot.height}px;font-size:${fontSize}` }, mixed.tiles[i]);
    box.append(tile);
    tile.animate([
      { transform: 'none', opacity: 1 }, { transform: 'translateY(-40%) rotate(-12deg)', opacity: 1, offset: 0.35 }, { transform: 'translateY(60vh) rotate(160deg)', opacity: 0 },
    ], { delay: SHAKE, duration: 1000, easing: 'ease-in', fill: 'both' }).finished.then(() => tile.remove(), () => {});
  }
  return lands / 1000;
}

function options(q) {
  const most = Math.max(1, ...q.options.map((o) => o.count ?? 0));
  const reveal = state.phase === 'reveal';
  return h('div', { class: 'answers' }, q.options.map((o, i) =>
    h('div', { class: `a${i}${reveal && o.correct === false ? ' dim' : ''}` },
      reveal && q.type === 'poll' && h('i', { style: `width:${(100 * o.count) / most}%` }),
      o.avatar ? avatar(o.avatar) : shape(i), h('span', { dir: 'auto' }, o.text), reveal && h('b', {}, o.count))));
}

/** The typed answers to tap. Some arrive just after the time is up, so the list is redrawn in place. */
function drawJudging() {
  const { written } = state.question;
  const list = document.getElementById('written');
  const at = [...list.querySelectorAll('button')].indexOf(document.activeElement);
  list.replaceChildren(...written.map((w) => h('li', {}, h('button', {
    type: 'button', class: w.correct ? 'yes' : '', 'aria-pressed': String(w.correct),
    onclick: () => net.send({ type: 'judge', step: state.step, text: w.text, right: !w.correct }),
  }, h('i', { 'aria-hidden': 'true' }, w.correct ? '✓' : ''), h('span', { dir: 'auto' }, w.text), w.count > 1 && h('b', {}, `×${w.count}`)))));
  list.querySelectorAll('button')[at]?.focus();
  document.getElementById('judge-help').textContent = written.length ? 'Tap every answer that is right.' : 'Waiting for answers…';
  document.getElementById('next').textContent = written.some((w) => w.correct) ? 'Give the points' : 'Nobody was right';
}

let startsAt = 0; // when the time to get ready runs out, on this tab's own clock

/** The time to get ready: how long it will be, or how much is left. */
function showReady() {
  const left = startsAt - performance.now();
  const slot = document.getElementById('ready');
  slot.hidden = !state.ready;
  slot.textContent = !state.startsAt ? `${minutes(state.ready * 1000)} to get ready` : left > 0 ? `Starts in ${minutes(left)}` : 'Time is up';
  slot.classList.toggle('hurry', !!state.startsAt && left <= 10_000);
}

/** Who is here, and who the host may want to wait for before starting. */
function whoIsReady() {
  const n = state.players.length;
  const on = state.players.filter((p) => p.connected).length;
  if (state.waiting) return on ? `${on} ready, ${state.waiting} not yet` : `${state.waiting} getting ready`;
  if (!n) return 'Waiting for the first brave soul';
  if (on < n) return `${on} ready, ${n - on} disconnected`;
  if (state.startsAt) return n === 1 ? '1 person is ready' : `All ${n} are ready`;
  return `${n} ${n === 1 ? 'person' : 'people'} here`;
}

function drawReady() {
  startsAt = performance.now() + state.remaining;
  showReady();
  const button = document.getElementById('clock');
  const running = !!state.startsAt;
  button.hidden = !state.ready;
  button.textContent = running ? 'Add a minute' : 'Start the clock';
  button.onclick = () => net.send({ type: running ? 'minute' : 'clock', step: state.step });
  button.classList.toggle('go', !running);
  const start = document.getElementById('next');
  start.classList.toggle('go', running || !state.ready);
  start.textContent = running ? 'Start now' : 'Start the game'; // The host need not wait for the clock.
}

let movesAt = 0; // when an automatic game moves on, on this tab's own clock

/** The answer stays beside the scores, for anyone who missed it. */
const scoresTop = () => h('header', {}, h('h1', {}, 'The scores so far'),
  h('p', { dir: 'auto' }, h('strong', {}, state.result.text), state.result.note && ` ${state.result.note}`));

/** The buttons under the scores, or the result of a poll without points. In an automatic game the big one counts down, and the other stops it. */
function moveOn() {
  const label = state.last ? 'Show the winners' : 'Next question';
  return [h('button', { type: 'button', id: 'pause', hidden: true, onclick: () => net.send({ type: 'pause', step: state.step }) }, 'Pause'), next(label, { 'data-label': label })];
}

function showMoves() {
  const running = state.moves !== undefined; // no longer, once it is paused
  const button = document.getElementById('next');
  const { label } = button.dataset;
  document.getElementById('pause').hidden = !running;
  button.textContent = running ? `${label} in ${Math.max(1, Math.ceil((movesAt - performance.now()) / 1000))}` : label;
}

function draw() {
  if (state.step !== shown) {
    shown = state.step;
    VIEWS[state.phase]();
    if (state.moves !== undefined) ticker = setInterval(showMoves, 200);
  }
  // Small updates that must not restart the screen's animations.
  if (state.phase === 'lobby') {
    document.getElementById('count').textContent = whoIsReady();
    document.getElementById('next').disabled = !state.players.length;
    drawReady();
    const ids = state.players.map((p) => p.id);
    const badges = (players) => players.map((p) => {
      const b = badge(p);
      if (!seen.has(p.id)) b.classList.add('new');
      return b;
    });
    const items = state.teams?.map((t) => {
      const members = state.players.filter((p) => p.team === t.id);
      return h('li', { class: 'crew-list' }, h('h2', { class: `t${t.color}`, dir: 'auto' }, t.name, h('span', {}, members.length)), h('ul', {}, badges(members)));
    }) ?? badges(state.players);
    // Teams keep their order, half on each side of the code. Players take turns, so nobody changes side when someone joins.
    const onLeft = (i) => (state.teams ? i < items.length / 2 : i % 2 === 0);
    const [left, right] = document.querySelectorAll('.side');
    left.replaceChildren(...items.filter((_, i) => onLeft(i)));
    right.replaceChildren(...items.filter((_, i) => !onLeft(i)));
    if (ids.some((id) => !seen.has(id))) sound('join');
    seen = new Set(ids);
  }
  if (document.getElementById('pause')) {
    movesAt = performance.now() + state.moves;
    showMoves();
  }
  if (state.phase === 'judge') drawJudging();
  if (state.phase === 'question') document.getElementById('tally').textContent = `${state.answered}/${state.guessers}`;
}

applyTheme('host');
const saved = savedRoom();
saved ? live({ saved }) : library();
