import { MAX_TEAMS, blurAt, cleanTeams } from './game.js';
import { checkRelay, cleanAddress, loadRelay, saveRelay } from './relay.js';
import { shrinkPicture } from './photo.js';
import { usualSeconds } from './quiz.js';
import { openRoom, savedRoom } from './room.js';
import { addPhoto, avatar, fmt, h, shape } from './shared.js';
import { sound, soundOn, toggleSound } from './sound.js';
import { deleteQuiz, exportQuiz, importQuiz, listQuizzes, loadQuiz, saveQuiz } from './store.js';

const app = document.getElementById('app');
const status = document.getElementById('status');
const floaters = document.getElementById('floaters');

let room = null;
let state = null;
let shown = '';
let seen = new Set();
let ticker;
let net;
let unsaved = false;
let endScreen = 'podium'; // or 'awards' or 'results'
let celebrated = false;
addEventListener('beforeunload', (e) => unsaved && e.preventDefault());

const show = (cls, ...nodes) => {
  clearInterval(ticker);
  app.className = cls;
  app.replaceChildren(...nodes.flat().filter(Boolean));
  scrollTo(0, 0);
};

const count = (n, thing) => `${n} ${thing}${n === 1 ? '' : 's'}`;
const shortUrl = () => room.joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

// ---- library ----

async function library(note = '', good = '') {
  const quizzes = await listQuizzes();
  const problem = h('p', { id: 'problem', class: 'problem', role: 'alert' }, note);
  const done = h('p', { role: 'status', hidden: !good }, good);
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
    h('header', {}, h('a', { href: './', class: 'logo small-logo' }, 'Front Office Games'),
      h('div', { class: 'row' }, file, h('button', { type: 'button', class: 'quiet', onclick: () => mobileData() }, 'Mobile data'), h('button', { type: 'button', class: 'quiet', onclick: () => file.click() }, 'Upload sheet'), h('button', { type: 'button', onclick: () => editor() }, 'New quiz'))),
    h('h1', {}, 'What are we playing?'), problem, done,
    quizzes.length
      ? h('ul', { class: 'quizzes' }, quizzes.map((q) =>
          h('li', {},
            h('div', {}, h('h2', { dir: 'auto' }, q.title), h('p', {}, `${count(q.questions.length, 'question')}${q.peopleRounds ? `, plus up to ${q.peopleRounds} about the players` : ''}`)),
            h('button', { type: 'button', class: 'quiet', onclick: () => exportQuiz(q) }, 'Download sheet'),
            h('button', { type: 'button', class: 'quiet', onclick: async () => editor(q.id, await loadQuiz(q.id)) }, 'Edit'),
            h('button', { type: 'button', class: 'go', onclick: async () => whoPlays(await loadQuiz(q.id)) }, 'Play'))))
      : h('p', { class: 'empty' }, 'No quizzes yet. Make your first one.'),
    h('p', {}, 'To change questions in Excel or Google Sheets, download a quiz as a sheet, edit it, then upload it. Quizzes are saved in this browser only, so download the ones you want to keep safe or share.'));
}

// ---- individuals or teams ----

const TEAM_COLORS = ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange']; // .t0 to .t5 in the styles
const PLAYERS_KEY = 'hunch-players';

function lastPlayers() {
  try {
    const { byTeam, teams } = JSON.parse(localStorage.getItem(PLAYERS_KEY));
    return { byTeam: !!byTeam, teams: cleanTeams(teams).map(({ name, color }) => ({ name, color: TEAM_COLORS[color] ? color : 0 })) };
  } catch {
    return { byTeam: false, teams: [0, 1].map((color) => ({ name: `${TEAM_COLORS[color]} team`, color })) };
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
      live({ quiz, teams: choice.byTeam ? choice.teams : null });
    },
  },
    h('header', {}, h('h1', {}, 'Who is playing?'), h('button', { type: 'button', class: 'quiet', onclick: () => library() }, 'Back')),
    h('p', { dir: 'auto' }, quiz.title),
    h('div', { class: 'modes', role: 'radiogroup', 'aria-label': 'Who is playing?' },
      mode(false, 'Individuals', 'Everyone plays for themselves.'), mode(true, 'Teams', 'Shifts or departments compete.')),
    teams, problem,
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

// ---- editor ----

const blank = (type) => ({
  type, text: '', seconds: usualSeconds(type), note: '',
  options: Array.from({ length: 4 }, (_, i) => ({ text: '', correct: type === 'quiz' && i === 0 })),
});

function editor(id = `quiz-${Date.now().toString(36)}`, existing = null) {
  const quiz = existing ?? {
    title: '', peopleRounds: 4, questions: [blank('quiz')],
    prompts: ['What was your first ever job?', 'What small thing scares you more than it should?', 'What would you happily eat every day?'],
  };
  const list = h('div', { class: 'questions' });
  const prompts = h('div', { class: 'prompts' });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const touch = () => (unsaved = true);
  const field = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);

  const drawPrompts = () =>
    prompts.replaceChildren(
      ...quiz.prompts.map((p, i) => h('div', { class: 'row' },
        h('input', { value: p, maxlength: 100, dir: 'auto', 'aria-label': `Player prompt ${i + 1}`, oninput: (e) => (quiz.prompts[i] = e.target.value) }),
        h('button', { type: 'button', class: 'quiet', 'aria-label': `Remove player prompt ${i + 1}`, onclick: () => (quiz.prompts.splice(i, 1), touch(), drawPrompts()) }, 'Remove'))),
      quiz.prompts.length < 6 ? h('button', { type: 'button', class: 'small', onclick: () => (quiz.prompts.push(''), touch(), drawPrompts(), prompts.querySelector('.row:last-of-type input').focus()) }, 'Add a prompt') : '');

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
      while (q.options.length < 4) q.options.push({ text: '', correct: false });
      return h('fieldset', {},
        h('legend', {}, `${i + 1}. ${q.type === 'poll' ? 'Poll' : 'Question'}`),
        h('textarea', { rows: 2, maxlength: 160, dir: 'auto', 'aria-label': `Text of question ${i + 1}`, placeholder: q.type === 'poll' ? 'Ask for an opinion' : 'Ask something', oninput: (e) => (q.text = e.target.value) }, q.text),
        pictureRow(q, i),
        h('div', { class: 'options' }, q.options.map((o, k) => h('div', { class: `option a${k}` }, shape(k),
          h('input', { value: o.text, maxlength: 80, dir: 'auto', 'aria-label': `Answer ${k + 1}`, placeholder: k < 2 ? `Answer ${k + 1}` : `Answer ${k + 1} (optional)`, oninput: (e) => (o.text = e.target.value) }),
          q.type === 'quiz' && h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: o.correct, onchange: (e) => (o.correct = e.target.checked) }), 'Correct')))),
        h('div', { class: 'row meta' },
          field('Seconds', h('input', { type: 'number', min: 5, max: 120, value: q.seconds, oninput: (e) => (q.seconds = Number(e.target.value)) })),
          q.type === 'quiz' && field('Hint, for half the points (optional)', h('input', { value: q.hint ?? '', maxlength: 120, dir: 'auto', placeholder: 'If empty, wrong answers are taken away', oninput: (e) => (q.hint = e.target.value) })),
          q.type === 'quiz' && field('Fun fact shown after (optional)', h('input', { value: q.note ?? '', maxlength: 200, dir: 'auto', oninput: (e) => (q.note = e.target.value) }))),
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

  drawPrompts();
  drawQuestions();
  unsaved = false;
  show('library editor',
    h('form', {
      oninput: () => (touch(), (problem.textContent = '')),
      async onsubmit(e) {
        e.preventDefault();
        try {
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
        h('p', {}, 'Everyone answers these while joining. The game turns the answers into “who said this?” questions and mixes them in.'),
        prompts,
        field('How many of these questions to ask', h('input', { type: 'number', min: 0, max: 20, value: quiz.peopleRounds, oninput: (e) => (quiz.peopleRounds = Number(e.target.value)) }))),
      h('h2', {}, 'Questions'), list,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => add('quiz') }, 'Add a question'), h('button', { type: 'button', onclick: () => add('poll') }, 'Add a poll')),
      h('div', { class: 'savebar' }, problem,
        existing && h('button', {
          type: 'button', class: 'quiet',
          async onclick() {
            if (!confirm(`Delete “${quiz.title}”? This cannot be undone.`)) return;
            await deleteQuiz(id);
            unsaved = false;
            library();
          },
        }, 'Delete quiz'),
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
      } else if (m.type === 'state') {
        state = m;
        draw();
      } else if (m.type === 'photo') addPhoto(m.id, m.data);
      else if (m.type === 'reaction') float(m);
      else if (m.type === 'closed') leave(m.reason);
    },
  });
}

function leave(note = '') {
  room = state = null;
  shown = '';
  seen = new Set();
  library(note);
}

function float({ emoji, name, avatar: a }) {
  if (floaters.childElementCount > 40) return;
  const node = h('div', { style: `left:${4 + Math.random() * 84}%` }, h('b', {}, emoji), h('span', {}, avatar(a), name));
  floaters.append(node);
  setTimeout(() => node.remove(), 2600);
}

const next = (label, extra = {}) => h('button', { type: 'button', id: 'next', class: 'go', onclick: () => net.send({ type: 'next', step: state.step }), ...extra }, label);

function bar(...right) {
  const mute = h('button', { type: 'button', class: 'quiet', onclick: () => (mute.textContent = toggleSound() ? 'Sound on' : 'Sound off') }, soundOn() ? 'Sound on' : 'Sound off');
  return h('footer', { class: 'bar' },
    h('span', {}, ['lobby', 'end'].includes(state.phase) ? state.title : `Join at ${shortUrl()} with ${room.code}`),
    h('button', { type: 'button', class: 'quiet', onclick: () => (state.phase === 'end' || confirm('End this game for everyone?')) && (net.send({ type: 'finish' }), leave()) }, state.phase === 'end' ? 'Back to quizzes' : 'End game'),
    mute, ...right);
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
    show('stage lobby',
      h('section', { class: 'ticket' },
        h('p', {}, 'Go to ', h('strong', {}, shortUrl())),
        h('p', { class: 'bigcode', 'aria-label': `Game code ${room.code}` }, room.code.slice(0, 3), h('span', {}, room.code.slice(3))),
        h('img', { src: room.qr, alt: 'QR code that opens the join page', width: 240, height: 240 }),
        h('p', {}, 'or scan with your phone')),
      h('section', { class: 'people' }, h('h1', { id: 'count' }), h('ul', { id: 'badges', class: state.teams && 'by-team' })),
      bar(next('Start the game')));
  },
  intro() {
    const q = state.question;
    show('stage intro', h('div', { class: 'centre' },
      h('p', {}, `Question ${state.number} of ${state.total}`),
      q.about && avatar(q.about.avatar, 'huge'),
      q.type === 'people' && h('p', { class: 'kicker' }, q.format === 'who' ? `Who said this? ${q.prompt}` : `What did ${q.about.name} say?`),
      h('h1', { dir: 'auto' }, q.text),
      h('div', { class: 'fuse' }, h('i', { style: `animation-duration:${state.remaining}ms` }))), bar());
    sound('intro');
  },
  question() {
    const q = state.question;
    const clock = h('div', { class: 'clock', role: 'timer' });
    const end = performance.now() + state.remaining;
    show('stage asking', heading(q),
      h('div', { class: 'middle' }, clock, q.about ? avatar(q.about.avatar, 'huge') : q.format === 'who' ? h('div', { class: 'mystery' }, avatar({ color: 0, body: 0 }, 'huge'), h('b', {}, '?')) : picture(q) ?? h('div'), h('div', { class: 'tally' }, h('b', { id: 'tally' }), h('span', {}, 'answered'))),
      options(q), bar(next('Show the answer')));
    const photo = app.querySelector('.picture');
    let last;
    const tick = () => {
      const ms = end - performance.now();
      if (photo) {
        // Squared, so it clears quickly at first and the last details come slowly. Sized to the picture, so every screen is as hard.
        const blur = blurAt(q, ms) ** 2 * photo.clientHeight * 0.12;
        photo.style.filter = blur ? `blur(${blur.toFixed(1)}px)` : '';
      }
      const left = Math.max(0, Math.ceil(ms / 1000));
      if (left === last) return;
      last = left;
      clock.textContent = left;
      clock.classList.toggle('hurry', left <= 5);
      if (left <= 5 && left > 0) sound('tick');
    };
    tick();
    ticker = setInterval(tick, 100);
  },
  reveal() {
    const q = state.question;
    const who = q.type === 'people' && q.about;
    show('stage asking revealed', heading(q),
      h('div', { class: 'middle' }, who && avatar(who.avatar, 'huge'), picture(q), (who || q.note) && h('p', { class: 'note', dir: 'auto' }, who ? (q.format === 'who' ? `It was ${who.name}!` : `${who.name} said “${q.options.find((o) => o.correct).text}”`) : q.note)),
      options(q), bar(next(q.type !== 'poll' ? 'Show the scores' : state.last ? 'Show the winners' : 'Next question')));
    sound('reveal');
  },
  board() {
    if (state.teams) return teamBoard();
    const top = state.players.slice(0, 6);
    const best = Math.max(1, top[0]?.score ?? 1);
    show('stage board', h('h1', {}, 'The scores so far'),
      h('ol', {}, top.map((p) => h('li', { class: p.rank === 1 ? 'first' : '' }, h('b', {}, p.rank), avatar(p.avatar),
        h('div', {},
          h('p', {}, h('strong', { dir: 'auto' }, p.name),
            p.rank === 1 && p.score > 0 && p.phrase ? h('q', { dir: 'auto' }, p.phrase) : p.streak > 2 ? h('em', {}, `${p.streak} in a row`) : p.prevRank > p.rank ? h('em', {}, `Up ${p.prevRank - p.rank}`) : ''),
          h('i', { style: `width:${(100 * p.score) / best}%` })),
        h('span', {}, fmt(p.score), p.gain ? h('small', {}, `+${fmt(p.gain)}`) : '')))),
      bar(next(state.last ? 'Show the winners' : 'Next question')));
  },
  end() {
    if (endScreen === 'results') return results();
    if (endScreen === 'awards') return awards();
    const { teams } = state;
    const podium = (teams ?? state.players).slice(0, 3);
    const winners = (teams ?? podium).filter((p) => p.rank === 1).map((p) => p.name);
    show('stage end',
      h('h1', {}, podium[0] ? `${winners.join(' and ')} win${winners.length > 1 ? '' : 's'}!` : 'That’s all'),
      h('section', { class: 'podium' }, podium.map((p, i) => h('div', { class: `place p${i + 1}` },
        i === 0 && p.phrase ? h('q', { dir: 'auto' }, p.phrase) : '', teams ? h('div', { class: 'crew' }, p.best.map((m) => avatar(m.avatar))) : avatar(p.avatar), h('div', { class: teams && `t${p.color}` }, h('b', {}, p.rank), h('strong', { dir: 'auto' }, p.name), h('span', {}, fmt(p.score)))))),
      bar(state.awards.length ? go('awards', 'Fun awards') : go('results', 'Full results')));
    if (!celebrated) sound('win');
    celebrated = true;
  },
};

/** The awards arrive one at a time, and the one for last place comes at the end. */
function awards() {
  const names = (a) => new Intl.ListFormat('en').format(a.winners.map((w) => w.name));
  show('stage awards', h('h1', {}, 'And the awards go to…'),
    h('ul', { class: `n${state.awards.length}` }, state.awards.map((a, i) => h('li', { class: a.last && 'last', style: `animation-delay:${0.3 + i * 0.7}s` },
      h('div', { class: 'faces' }, a.winners.map((w) => avatar(w.avatar))),
      h('h2', {}, a.title), h('strong', { dir: 'auto' }, names(a)), h('p', {}, a.detail)))),
    bar(go('results', 'Full results')));
  sound('reveal');
}

function teamBoard() {
  const best = Math.max(1, state.teams[0]?.score ?? 1);
  show('stage board', h('h1', {}, 'The scores so far'),
    h('ol', {}, state.teams.map((t) => h('li', {}, h('b', {}, t.rank), t.best[0] ? avatar(t.best[0].avatar) : h('span'),
      h('div', {},
        h('p', {}, h('strong', { dir: 'auto' }, t.name), t.prevRank > t.rank && h('em', {}, `Up ${t.prevRank - t.rank}`), t.best[0] && h('em', { dir: 'auto' }, `Top player: ${t.best[0].name}`)),
        h('i', { class: `t${t.color}`, style: `width:${(100 * t.score) / best}%` })),
      h('span', {}, fmt(t.score), t.gain ? h('small', {}, `+${fmt(t.gain)}`) : '')))),
    bar(next(state.last ? 'Show the winners' : 'Next question')));
}

const go = (screen, label) => h('button', { type: 'button', id: 'next', class: 'go', onclick: () => ((endScreen = screen), VIEWS.end()) }, label);

/** Everyone's place. Up to 40 players fit at once; the list scrolls inside itself beyond that. */
function results() {
  const { players, teams } = state;
  const teamName = (p) => teams?.find((t) => t.id === p.team)?.name;
  const columns = Math.min(4, Math.max(1, Math.ceil(players.length / 10)));
  show('stage results', h('div', { class: 'results-top' }, h('h1', {}, 'Final results'),
    teams && h('ul', { class: 'team-scores' }, teams.map((t) => h('li', { class: `team t${t.color}`, dir: 'auto' }, `${t.rank}. ${t.name}: ${fmt(t.score)}`)))),
    h('ol', { tabindex: '0', 'aria-label': 'Final results', style: `--columns:${columns};--rows:${Math.ceil(players.length / columns)}` }, players.map((p) =>
      h('li', { class: p.rank === 1 ? 'first' : '' }, h('b', {}, p.rank), avatar(p.avatar), h('strong', { dir: 'auto' }, p.name, teams && h('small', {}, teamName(p))),
        h('span', {}, h('b', {}, fmt(p.score)), h('small', {}, `${p.right} right`))))),
    bar(go('podium', 'Show the winners')));
}

const picture = (q) => (q.picture ? h('img', { class: 'picture', src: q.picture, alt: 'Picture for this question' }) : null);

const heading = (q) =>
  h('header', {}, h('p', { dir: 'auto' }, q.format === 'who' ? `Who said this? ${q.prompt}` : q.format === 'what' ? `What did ${q.about.name} say?` : `${q.type === 'poll' ? 'Poll' : 'Question'} ${state.number} of ${state.total}`), h('h1', { dir: 'auto' }, q.text));

function options(q) {
  const most = Math.max(1, ...q.options.map((o) => o.count ?? 0));
  const reveal = state.phase === 'reveal';
  return h('div', { class: 'answers' }, q.options.map((o, i) =>
    h('div', { class: `a${i}${reveal && o.correct === false ? ' dim' : ''}` },
      reveal && q.type === 'poll' && h('i', { style: `width:${(100 * o.count) / most}%` }),
      o.avatar ? avatar(o.avatar) : shape(i), h('span', { dir: 'auto' }, o.text), reveal && h('b', {}, o.count))));
}

function draw() {
  if (state.step !== shown) {
    shown = state.step;
    VIEWS[state.phase]();
  }
  // Small updates that must not restart the screen's animations.
  if (state.phase === 'lobby') {
    const n = state.players.length;
    document.getElementById('count').textContent = n ? `${n} ${n === 1 ? 'person' : 'people'} here` : 'Waiting for the first brave soul';
    document.getElementById('next').disabled = !n;
    const ids = state.players.map((p) => p.id);
    const badges = (players) => players.map((p) => {
      const b = badge(p);
      if (!seen.has(p.id)) b.classList.add('new');
      return b;
    });
    document.getElementById('badges').replaceChildren(...(state.teams?.map((t) => {
      const members = state.players.filter((p) => p.team === t.id);
      return h('li', { class: 'crew-list' }, h('h2', { class: `t${t.color}`, dir: 'auto' }, t.name, h('span', {}, members.length)), h('ul', {}, badges(members)));
    }) ?? badges(state.players)));
    if (ids.some((id) => !seen.has(id))) sound('join');
    seen = new Set(ids);
  }
  if (state.phase === 'question') document.getElementById('tally').textContent = `${state.answered}/${state.guessers}`;
}

const saved = savedRoom();
saved ? live({ saved }) : library();
