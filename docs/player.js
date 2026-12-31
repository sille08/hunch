import { FRAME_PARTS, cleanPhoto, randomAvatar, savedAvatar } from './avatar.js';
import { cheer } from './cheers.js';
import { playerLink } from './link.js';
import { PEOPLE_PARTS, choicesFor, coversEars, isOutfit, isWoman } from './people.js';
import { shrinkPhoto } from './photo.js';
import { WRITTEN_MAX } from './quiz.js';
import { addPhoto, avatar, fmt, h, logo, minutes, ordinal, realName, shape, wordRow } from './shared.js';
import { applyTheme, closeThemes, followHost, themeButton } from './theme.js';

const app = document.getElementById('app');
const status = document.getElementById('status');

const read = (store, key) => {
  try {
    return JSON.parse(store.getItem(key));
  } catch {
    return null;
  }
};
const saved = read(localStorage, 'hunch-me') ?? {};
// Before there were screen names, `name` was usually the real one, so it must not become a screen name by itself.
const me = { name: saved.realName ? saved.name ?? '' : '', realName: saved.realName ?? saved.name ?? '', phrase: saved.phrase ?? '', avatar: savedAvatar(saved.avatar), photo: cleanPhoto(saved.photo), answer: '' };

const linked = new URLSearchParams(location.search).get('code');
let session = read(sessionStorage, 'hunch-game') ?? read(localStorage, 'hunch-game');
if (linked && session && session.code !== linked) session = null;
let room = null;
let state = null;
let shown = '';
let message = '';

function keepSession(value) {
  session = value;
  for (const s of [sessionStorage, localStorage]) value ? s.setItem('hunch-game', JSON.stringify(value)) : s.removeItem('hunch-game');
}

const net = playerLink({
  hello: () => (session ? { type: 'rejoin', token: session.token } : { type: room ? 'busy' : 'look' }),
  known: () => !!(session || room),
  onStatus(text) {
    status.hidden = !text;
    status.textContent = text ?? '';
  },
  onMessage(m) {
    if (m.type === 'room') {
      room = m;
      me.answer = '';
      me.team = undefined;
      message = '';
      setClock(m.clock);
      character();
    } else if (m.type === 'joined') keepSession({ code: m.code, token: m.token });
    else if (m.type === 'state') {
      state = m;
      setClock({ left: m.startsAt ? m.remaining : null });
      play();
    } else if (m.type === 'photo') addPhoto(m.id, m.data);
    else if (m.type === 'clock') setClock(m);
    else if (m.type === 'theme') followHost(m.color);
    else if (m.type === 'closed') {
      keepSession(null);
      state = room = null;
      shown = '';
      message = m.reason;
      net.close();
      codeEntry();
      if (!m.reason && linked) net.open(linked);
    } else if (m.type === 'replaced') {
      net.close();
      status.hidden = false;
      status.textContent = 'You are playing in another tab.';
    } else if (m.type === 'error') {
      message = m.message;
      const slot = document.getElementById('problem');
      if (slot) slot.textContent = message;
      app.querySelectorAll('button[type=submit]').forEach((b) => (b.disabled = false));
    }
  },
});

const problem = () => h('p', { id: 'problem', class: 'problem', role: 'alert' }, message);
const show = (cls, ...nodes) => {
  app.className = cls;
  app.replaceChildren(...nodes.flat().filter(Boolean), ...(cls === 'setup' ? [countdown] : []));
  scrollTo(0, 0);
};

// ---- the time to get ready ----

const countdown = h('p', { class: 'countdown', role: 'timer', hidden: true });
let endsAt = null;
let begun = false;

function setClock(clock) {
  endsAt = Number.isFinite(clock?.left) ? performance.now() + clock.left : null;
  begun = !!clock?.begun;
  showClock();
}

function showClock() {
  const left = endsAt === null ? null : endsAt - performance.now();
  const waiting = state?.phase === 'lobby';
  countdown.hidden = left === null && !begun;
  countdown.textContent = begun ? 'The game has started. Finish and join in.'
    : waiting ? (left > 0 ? `The game starts in ${minutes(left)}` : 'Here we go')
    : left > 0 ? `${minutes(left)} left, then you join as you are` : 'Time is up. Finish and join in.';
  if (left === null || left > 0) return;
  endsAt = null;
  if (!state) joinNow();
}
setInterval(() => endsAt !== null && showClock(), 200);

/** Time is up, so whoever is still busy joins with what they have. Without names or a team they have to finish first. */
function joinNow() {
  if (!room || !me.realName.trim() || !me.name.trim() || (room.teams && me.team === undefined)) return;
  remember();
  join();
}

// ---- before the game ----

const CROWD = [
  { build: 0, skin: 4, hair: 3, face: 0, beard: 1, top: 1, cloth: 4 },
  { build: 1, skin: 2, face: 2, wear: 1, top: 12, cloth: 6 },
  { build: 7, skin: 5, hair: 0, face: 4, wear: 6, top: 5, cloth: 0 },
  { build: 1, skin: 6, hair: 10, face: 3, top: 3, cloth: 2, ear: 1 },
  { build: 0, skin: 3, hair: 1, face: 1, beard: 4, top: 6, cloth: 1 },
  { build: 1, skin: 1, hair: 5, dye: 3, face: 1, wear: 5, top: 0, cloth: 3 },
];

function codeEntry() {
  const input = h('input', {
    id: 'code', class: 'code', inputmode: 'numeric', autocomplete: 'off', maxlength: 6, placeholder: '000000', 'aria-label': 'Game code', value: linked ?? '',
    oninput: (e) => (e.target.value = e.target.value.replace(/\D/g, '')),
  });
  show(
    'home',
    h('h1', {}, logo()),
    h('p', { class: 'lede' }, 'The quiz about everything, including the people next to you.'),
    h('form', {
      class: 'join',
      onsubmit(e) {
        e.preventDefault();
        if (input.value.length !== 6) return (document.getElementById('problem').textContent = 'The code has six numbers.');
        document.getElementById('problem').textContent = '';
        keepSession(null);
        room = null;
        net.open(input.value);
      },
    }, input, h('button', { type: 'submit', class: 'big' }, 'Join the game')),
    problem(),
    h('div', { class: 'row' }, h('a', { href: 'host.html', class: 'quiet' }, 'Host a game'), themeButton('player')),
    h('div', { class: 'crowd' }, CROWD.map((a) => avatar(a))),
  );
}

function character() {
  let tab = '';
  let more = false; // Also shows the choices made for the other body.
  const people = {}; // The man and the woman made so far, to go back to.
  const preview = h('div', { class: 'preview' });
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'What to change' });
  const choices = h('div', { class: 'parts' });
  const kinds = h('div', { class: 'tabs kinds', role: 'group', 'aria-label': 'What to be' });
  const photoRow = h('div', { class: 'photo' });
  const photoProblem = h('p', { class: 'problem', role: 'alert' });
  const file = h('input', {
    id: 'photo', type: 'file', accept: 'image/*', hidden: true,
    async onchange() {
      const picked = file.files[0];
      if (!picked) return;
      photoProblem.textContent = '';
      try {
        me.photo = await shrinkPhoto(picked);
        me.avatar.hat = 0; // Starts with the face in full view. A hat can go back on.
      } catch (e) {
        photoProblem.textContent = e.message;
      }
      file.value = '';
      draw();
    },
  });
  const look = (change, view) => avatar({ ...me.avatar, ...change, photo: me.photo && 'mine' }, '', view);
  // Keeps the skin and hair colour. Everything else fits the new body.
  const become = (woman) => {
    const was = isWoman(me.avatar);
    if (was !== woman) {
      people[was] = me.avatar;
      const { skin, dye } = me.avatar;
      me.avatar = { ...me.avatar, ...(people[woman] ?? randomAvatar(woman)), skin, dye };
    }
    more = false;
    draw();
  };
  const draw = () => {
    if (me.photo) addPhoto('mine', me.photo);
    const parts = me.photo ? FRAME_PARTS : PEOPLE_PARTS;
    const names = [...new Set(parts.map((p) => p.tab ?? p.label))];
    if (!names.includes(tab)) tab = names[0];
    kinds.hidden = Boolean(me.photo);
    const woman = isWoman(me.avatar);
    kinds.replaceChildren(...[['Man', false], ['Woman', true]].map(([text, kind]) =>
      h('button', { type: 'button', 'aria-pressed': String(woman === kind), onclick: () => become(kind) }, text)));
    preview.replaceChildren(look({}, 'full'));
    photoRow.replaceChildren(
      h('button', { type: 'button', class: 'small', onclick: () => file.click() }, me.photo ? 'Change photo' : 'Use my photo'),
      me.photo ? h('button', { type: 'button', class: 'small quiet', onclick: () => ((me.photo = null), draw()) }, 'Remove photo') : '',
      h('small', {}, 'Everyone in the game will see your photo.'),
    );
    tabs.classList.toggle('many', names.length > 6);
    tabs.replaceChildren(
      ...names.map((name) => h('button', { type: 'button', 'aria-pressed': String(name === tab), onclick: () => ((tab = name), (more = false), draw()) }, name)),
    );
    let hidden = 0;
    // Bottoms do not show under a dress, so picking some changes the dress for a T-shirt.
    const swap = tab === 'Bottoms' && isOutfit(me.avatar) ? { top: 0 } : {};
    const note = swap.top === 0 ? 'Picking one of these changes your outfit to a T-shirt.' : tab === 'Extras' && coversEars(me.avatar) ? 'Your headscarf covers most earrings.' : '';
    const groups = parts.filter((p) => (p.tab ?? p.label) === tab).map((part) => {
      const { key, label, count, names, swatches, view } = part;
      let shown = Array.from({ length: count }, (_, i) => i);
      if (names) {
        const { made, both, other } = choicesFor(part, woman);
        const rest = other.filter((i) => !more && i !== me.avatar[key]);
        hidden += rest.length;
        // "Nothing" and "No beard" stay first.
        shown = [...both.filter((i) => i === 0), ...made, ...both.filter((i) => i > 0), ...other.filter((i) => !rest.includes(i))];
      }
      if (shown.length < 2) return '';
      return h('div', { class: swatches ? 'dyes' : 'choices', role: 'group', 'aria-label': label }, shown.map((i) =>
        h('button', {
          type: 'button', 'aria-label': names?.[i] ?? `${label} ${i + 1}`, 'aria-pressed': String(me.avatar[key] === i),
          style: swatches && `background: ${swatches[i]}`,
          onclick: () => (Object.assign(me.avatar, swap, { [key]: i }), draw()),
        }, swatches ? '' : look({ ...swap, [key]: i }, view))));
    });
    choices.replaceChildren(note && h('small', {}, note), ...groups, hidden ? h('button', { type: 'button', class: 'small', onclick: () => ((more = true), draw()) }, `Show ${hidden} more`) : '');
  };
  draw();
  show(
    'setup',
    h('form', {
      onsubmit(e) {
        e.preventDefault();
        for (const [key, id, text] of [['realName', 'real-name', 'Type your real name first.'], ['name', 'name', 'Choose a screen name first.']]) {
          if (me[key].trim()) continue;
          document.getElementById('problem').textContent = text;
          return document.getElementById(id).focus();
        }
        remember();
        message = '';
        room.teams ? pickTeam() : afterTeam();
      },
    },
      h('header', { class: 'row spread' }, h('h1', {}, 'Make yourself'), themeButton('player')),
      h('div', { class: 'dress' },
        h('div', { class: 'maker' }, preview, h('button', { type: 'button', class: 'small', onclick: () => ((me.avatar = randomAvatar(isWoman(me.avatar))), draw()) }, 'Surprise me')),
        photoRow, file, photoProblem,
        kinds, tabs, choices),
      h('label', { for: 'real-name' }, 'Your real name', h('small', {}, 'Hidden until the final scoreboard. The host can also see it.')),
      h('input', { id: 'real-name', maxlength: 24, autocomplete: 'name', value: me.realName, dir: 'auto', oninput: (e) => (me.realName = e.target.value) }),
      h('label', { for: 'name' }, 'Screen name', h('small', {}, 'The only name others see during the game')),
      h('input', { id: 'name', maxlength: 16, autocomplete: 'off', placeholder: 'Captain Coconut', value: me.name, dir: 'auto', oninput: (e) => (me.name = e.target.value) }),
      h('label', { for: 'phrase' }, 'Victory phrase', h('small', {}, 'Shown on the big screen when you are in the lead')),
      h('input', { id: 'phrase', maxlength: 40, autocomplete: 'off', placeholder: 'Too easy', value: me.phrase, dir: 'auto', oninput: (e) => (me.phrase = e.target.value) }),
      problem(),
      h('button', { type: 'submit', class: 'big' }, room.teams || room.ask ? 'Next' : 'Join')),
  );
}

const remember = () => localStorage.setItem('hunch-me', JSON.stringify({ name: me.name, realName: me.realName, phrase: me.phrase, avatar: me.avatar, photo: me.photo }));
const afterTeam = () => (room.ask ? aboutYou() : join());

function pickTeam() {
  show(
    'setup',
    h('form', { onsubmit: (e) => e.preventDefault() },
      h('h1', {}, 'Pick your team'),
      h('div', { class: 'teams' }, room.teams.map((t, i) =>
        h('button', { type: 'button', class: `big t${t.color}`, dir: 'auto', onclick: () => ((me.team = i), afterTeam()) }, t.name))),
      problem(),
      h('button', { type: 'button', class: 'quiet', onclick: () => ((message = ''), character()) }, 'Back')),
  );
}

function aboutYou() {
  show(
    'setup',
    h('form', { onsubmit: (e) => (e.preventDefault(), (e.submitter.disabled = true), join()) },
      h('h1', {}, 'Now, about you'),
      h('p', {}, 'The others may have to guess who said this. Everyone in the game may see it, and the host gets a list of who answered what. Leave it empty if you would rather not share.'),
      h('label', { for: 'about' }, room.ask.text),
      h('input', { id: 'about', maxlength: 50, autocomplete: 'off', value: me.answer, dir: 'auto', oninput: (e) => (me.answer = e.target.value) }),
      problem(),
      h('button', { type: 'submit', class: 'big' }, 'I’m in'),
      h('button', { type: 'button', class: 'quiet', onclick: () => ((message = ''), room.teams ? pickTeam() : character()) }, 'Back')),
  );
}

const join = () => net.send({ type: 'join', name: me.name, realName: me.realName, phrase: me.phrase, avatar: me.avatar, photo: me.photo, team: me.team, about: room.ask && { id: room.ask.id, answer: me.answer } }, { keep: true });

// ---- during the game ----

const card = (cls, title, detail, ...rest) => {
  const says = cheer(state.me.mood, state.me.id, state.number);
  show(`play ${cls}`,
    h('div', { class: 'card-main' }, says && h('p', { class: 'cheer' }, says), avatar(state.me.avatar, '', 'full'), h('h1', { dir: 'auto' }, title), detail && h('p', { dir: 'auto' }, detail), ...rest));
};

/** The hint opens while the answers are on screen, so it is filled in without redrawing them under a thumb. */
function drawHint() {
  const slot = document.getElementById('hint');
  const { hint } = state.me;
  if (!slot || !hint || slot.dataset.state === hint.state) return;
  slot.dataset.state = hint.state;
  if (hint.state === 'taken') {
    slot.replaceChildren(h('p', { role: 'status', dir: 'auto' }, hint.text ? `Hint: ${hint.text}` : hint.removed.length > 1 ? 'Two wrong answers are gone.' : 'One wrong answer is gone.'));
    app.querySelectorAll('.answers button').forEach((b, i) => (b.disabled = hint.removed.includes(i)));
  } else {
    slot.replaceChildren(h('button', { type: 'button', disabled: hint.state === 'waiting', onclick: () => net.send({ type: 'hint', step: state.step }) },
      hint.state === 'waiting' ? (hint.after ? `Hint opens after ${Math.ceil(hint.after)} seconds` : 'The host can open a hint') : 'Get a hint for half the points'));
  }
}

/** Everyone writes their own answer. What is typed when the time runs out is sent too. */
function writeBox() {
  const { step } = state;
  const input = h('textarea', { id: 'written', rows: 2, maxlength: WRITTEN_MAX, autocomplete: 'off', enterkeyhint: 'send', dir: 'auto', 'aria-label': 'Your answer', placeholder: 'Type your answer', 'data-step': step,
    onkeydown: (e) => e.key === 'Enter' && !e.isComposing && (e.preventDefault(), input.form.requestSubmit()) });
  return h('form', { class: 'write', onsubmit: (e) => (e.preventDefault(), input.value.trim() ? net.send({ type: 'answer', choice: input.value, step }) : input.focus()) },
    input, h('button', { type: 'submit', class: 'big' }, 'Send my answer'));
}

/** Tapping a letter puts it in the first empty place, and tapping a place takes it out again. */
function letterBox() {
  const { step, question: { mixed } } = state;
  const placed = mixed.pattern.filter((c) => c === null).map(() => null); // which tile is in each empty place
  const box = h('form', { class: 'letters', onsubmit: (e) => (e.preventDefault(), send()) });
  const send = () => !placed.includes(null) && net.send({ type: 'answer', choice: placed, step });
  const change = (at, tile) => {
    placed[at] = tile;
    draw();
  };
  const draw = () => box.replaceChildren(
    wordRow(mixed.pattern, (n) => h('button', {
      type: 'button', class: `tile ${placed[n] === null ? 'gap' : ''}`, disabled: placed[n] === null, 'aria-label': placed[n] === null ? `Empty place ${n + 1}` : `Take out ${mixed.tiles[placed[n]]}`, onclick: () => change(n, null),
    }, placed[n] === null ? '' : mixed.tiles[placed[n]])),
    h('div', { class: 'pool', role: 'group', 'aria-label': 'Letters' }, mixed.tiles.map((c, i) => h('button', { type: 'button', class: 'tile', disabled: placed.includes(i) || !placed.includes(null), onclick: () => change(placed.indexOf(null), i) }, c))),
    mixed.tiles.length > placed.length ? h('p', {}, `${mixed.tiles.length - placed.length} letters do not belong.`) : '',
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'quiet', disabled: placed.every((t) => t === null), onclick: () => (placed.fill(null), draw()) }, 'Clear'),
      h('button', { type: 'submit', class: 'big', disabled: placed.includes(null) }, 'Send my word')));
  draw();
  // A finished word counts even if they forget to send it.
  setTimeout(() => box.isConnected && send(), Math.max(0, state.remaining - 700));
  return box;
}

function play() {
  const { phase, question: q, me: mine, team } = state;
  const key = `${state.step}:${mine.choice}`;
  if (key === shown) return drawHint();
  // The question closed while they were still typing, so what they have counts.
  const box = document.getElementById('written');
  if (phase === 'judge' && mine.choice === null && box?.value.trim() && box.dataset.step === `question:${state.number - 1}`) net.send({ type: 'answer', choice: box.value, step: box.dataset.step });
  shown = key;

  if (phase === 'lobby') return card('', `You’re in, ${mine.name}`, 'Look for yourself on the big screen.', countdown, team && h('p', { class: `team t${team.color}`, dir: 'auto' }, team.name), themeButton('player'));
  if (phase === 'intro') return show('play', h('div', { class: 'card-main' }, h('p', {}, `Question ${state.number} of ${state.total}`), h('h1', {}, mine.isSubject ? 'Uh-oh. This one is about you.' : q.type === 'people' ? 'This one is about someone here' : 'Look up')));

  if (phase === 'question') {
    if (mine.isSubject) return card('secret', 'Poker face!', 'This one is about you. Every wrong guess earns you points, so give nothing away.');
    if (mine.choice !== null) return card('', 'Locked in', ['write', 'scramble'].includes(q.type) ? `You ${q.type === 'write' ? 'wrote' : 'made'} “${mine.choice}”.` : q.type === 'poll' ? 'No wrong answers here. Waiting for the others.' : 'Now act confident.');
    closeThemes(); // The clock is running.
    navigator.vibrate?.(40);
    return show('play answering',
      h('p', { class: 'ask', dir: 'auto' }, q.format === 'who' ? `${q.prompt} ${q.text}` : q.format === 'what' ? `${q.about.name}: ${q.text}` : q.text),
      q.type === 'write' ? writeBox() : q.type === 'scramble' ? letterBox() : h('div', { class: 'answers' }, q.options.map((o, i) =>
        h('button', { type: 'button', class: `a${i}`, onclick: () => net.send({ type: 'answer', choice: i, step: state.step }) },
          o.avatar ? avatar(o.avatar) : shape(i), h('span', { dir: 'auto' }, o.text)))),
      mine.hint && h('div', { id: 'hint' })), drawHint();
  }

  if (phase === 'judge') return card('', 'The host is deciding', mine.choice === null ? 'You did not send an answer this time.' : `You wrote “${mine.choice}”.`);

  if (phase === 'reveal') {
    if (q.points) return mine.gain ? card('right', `+${fmt(mine.gain)}`, 'Points for everyone who answered in time.') : card('wrong', 'Too slow', 'Any answer in time earned points.');
    if (q.type === 'poll') return card('', mine.choice === null ? 'No vote this time' : 'Thanks for voting', 'See how the room feels on the big screen.');
    if (mine.isSubject) return card(mine.gain ? 'right' : 'wrong', mine.gain ? `+${fmt(mine.gain)}` : 'They know you too well', mine.gain ? 'You fooled them.' : 'No points for your poker face this time.');
    if (mine.gain) return card('right', `+${fmt(mine.gain)}`, mine.hinted ? 'Half points, because you took the hint.' : mine.streak > 1 ? `${mine.streak} in a row` : '');
    if (q.right) return card('wrong', mine.choice === null ? 'Too slow' : 'Not this time', q.right.length ? `The answer: ${q.right.join(' or ')}.` : 'Nobody had it right.');
    return card('wrong', mine.choice === null ? 'Too slow' : 'Not this time', `It was ${q.options.filter((o) => o.correct).map((o) => o.text).join(' or ')}.`);
  }
  if (phase === 'board' && team) return card('', `${team.name}: ${ordinal(team.rank)}`, `Your team has ${fmt(team.score)} points. You have ${fmt(mine.score)}.`);
  if (phase === 'board') return card('', `You’re ${ordinal(mine.rank)}`, `${fmt(mine.score)} points`);
  if (phase === 'end') {
    const { rank } = team ?? mine;
    const standings = (list) => h('ol', { class: 'standings' }, list.map((p) => h('li', { class: p.me ? 'me' : '' }, h('b', {}, p.rank), h('strong', { dir: 'auto' }, p.name, realName(p) && h('small', { dir: 'auto' }, realName(p))), h('span', {}, fmt(p.score)))));
    card(`finished ${rank === 1 ? 'right' : ''}`, `${team ? 'Your team' : 'You'} ${rank === 1 ? 'won!' : `finished ${ordinal(rank)}`}`,
      team ? `You came ${ordinal(mine.rank)} of ${state.players} with ${fmt(mine.score)} points` : `${fmt(mine.score)} points`,
      state.awards.map((a) => h('div', { class: 'my-award' }, h('small', {}, 'Your award'), h('h2', {}, a.title), h('p', {}, a.detail))),
      team && [h('h2', {}, 'Teams'), standings(state.teamResults)],
      h('h2', {}, team ? 'Players' : 'Final results'), standings(state.results),
      h('button', { type: 'button', class: 'quiet', onclick: () => (keepSession(null), (location.href = './')) }, 'Leave the game'));
  }
}

applyTheme('player');
codeEntry();
if (session || linked) net.open(session?.code ?? linked);
