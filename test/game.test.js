import test from 'node:test';
import { avatarSVG, cleanAvatar, randomAvatar, savedAvatar } from '../docs/avatar.js';
import { PEOPLE_PARTS, choicesFor, isWoman } from '../docs/people.js';
import assert from 'node:assert/strict';
import { Game, LAST_CALL_MS, REVEAL_MS, blurAt, cleanTiming, interleave, peopleQuestions } from '../docs/game.js';
import { PROMPTS } from '../docs/prompts.js';
import { cleanQuiz, sameWritten } from '../docs/quiz.js';

const quiz = (extra = {}) =>
  cleanQuiz({
    title: 'T',
    prompts: ['First job?'],
    peopleRounds: 0,
    questions: [
      { type: 'quiz', text: 'Q1', seconds: 10, options: [{ text: 'yes', correct: true }, { text: 'no' }] },
      { type: 'quiz', text: 'Q2', seconds: 10, options: [{ text: 'yes', correct: true }, { text: 'no' }] },
    ],
    ...extra,
  });

function setup(t, q, names) {
  const clock = { t: 1000 };
  const g = new Game(q, { now: () => clock.t });
  t.after(() => g.destroy());
  const players = names.map(([name, answer]) => g.join({ realName: 'Real Person', name, about: { id: 0, answer } }));
  return { g, clock, players };
}

test('scores speed, resets streaks, and closes once everyone has answered', (t) => {
  const { g, clock, players: [a, b] } = setup(t, quiz(), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  clock.t += 5000;
  g.answer(a, 0, g.step);
  assert.equal(g.phase, 'question');
  g.answer(b, 1, g.step);
  assert.equal(g.phase, 'reveal');
  assert.equal(a.score, 750);
  assert.equal(b.score, 0);
  assert.deepEqual([a.rank, b.rank], [1, 2]);

  g.next(g.step);
  g.next(g.step);
  g.openQuestion();
  g.answer(a, 0, g.step);
  g.answer(b, 0, g.step);
  assert.equal(a.score, 750 + 1100, 'second right answer in a row earns a bonus');
  assert.equal(b.score, 1000);
});

test('a double click, a second answer and a stale answer are ignored', (t) => {
  const { g, players: [a] } = setup(t, quiz(), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.next('lobby:-1');
  assert.equal(g.step, 'intro:0');
  g.answer(a, 0, 'question:0');
  assert.equal(g.answers.size, 0, 'no answers before the question opens');
  g.openQuestion();
  g.answer(a, 1, g.step);
  g.answer(a, 0, g.step);
  assert.equal(g.answers.get(a.id).choice, 1);
  g.next(g.step);
  g.next('question:0');
  assert.equal(g.phase, 'reveal');
});

test('screens never receive the right answer, or who it is about, before the reveal', (t) => {
  const { g, players: [a] } = setup(t, quiz({ questions: [], peopleRounds: 2 }), [['Ana', 'baker'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  assert.equal(g.question.format, 'who');
  for (const view of [g.hostView(), g.playerView(g.guessers()[0])]) {
    assert.ok(view.question.options.every((o) => o.correct === undefined && o.count === undefined));
    assert.equal(view.question.about, undefined);
  }
  assert.equal(g.playerView(a).me.isSubject, true);
});

test('the subject cannot answer and earns points for fooling people', (t) => {
  const { g, players } = setup(t, quiz({ questions: [], peopleRounds: 1 }), [['Ana', 'baker'], ['Ben'], ['Cat']]);
  const [a, b, c] = players;
  g.next('lobby:-1');
  g.openQuestion();
  const right = g.question.options.findIndex((o) => o.correct);
  g.answer(a, right, g.step);
  assert.equal(g.answers.size, 0);
  g.answer(b, right, g.step);
  g.answer(c, (right + 1) % 3, g.step);
  assert.equal(g.phase, 'reveal');
  assert.deepEqual([a.score, b.score, c.score], [500, 1000, 0]);
});

test('people questions have exactly one right option and spread over players', () => {
  const people = ['Ana', 'Ben', 'Cat', 'Dan', 'Eve'].map((name, i) => ({ id: name, name, avatar: {}, about: { question: 'First job?', answer: ['Baker', 'baker!', 'Pilot', 'Nurse', ''][i] } }));
  for (let n = 0; n < 200; n++) {
    const qs = peopleQuestions(people, 4);
    assert.equal(qs.length, 4);
    assert.equal(new Set(qs.map((q) => q.subject)).size, 4);
    for (const q of qs) {
      assert.equal(q.options.filter((o) => o.correct).length, 1);
      assert.ok(q.options.length >= 2);
      if (q.subject === 'Ana' && q.format === 'who') assert.ok(!q.options.some((o) => o.text === 'Ben'), 'Ben gave the same answer');
    }
  }
});

test('removing the person a question is about moves on instead of getting stuck', (t) => {
  const { g } = setup(t, quiz({ questions: [], peopleRounds: 2 }), [['Ana', 'baker'], ['Ben', 'pilot'], ['Cat', 'nurse']]);
  g.next('lobby:-1');
  g.openQuestion();
  g.kick(g.question.subject);
  assert.equal(g.step, 'intro:1');
  g.kick(g.question.subject);
  assert.equal(g.phase, 'end');
});

test('a player who drops out does not hold up the room', (t) => {
  const { g, players: [a, b] } = setup(t, quiz(), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  g.answer(a, 0, g.step);
  g.setConnected(b, false);
  assert.equal(g.phase, 'reveal');
});

test('polls give no points and skip the scoreboard', (t) => {
  const poll = { type: 'poll', text: 'P', options: [{ text: 'a', correct: true }, { text: 'b' }] };
  const { g, players: [a] } = setup(t, quiz({ questions: [poll] }), [['Ana']]);
  g.next('lobby:-1');
  g.openQuestion();
  g.answer(a, 0, g.step);
  assert.equal(a.score, 0);
  assert.equal(g.hostView().question.options[0].correct, undefined);
  g.next(g.step);
  assert.equal(g.phase, 'end');
});

test('a question with no wrong answer gives everyone who answered in time the same points', (t) => {
  const { g, clock, players: [a, b, c] } = setup(t, quiz(), [['Ana'], ['Ben'], ['Cat']]);
  g.quiz.questions.splice(1, 0, ...cleanQuiz({ title: 'T', questions: [{ type: 'poll', text: 'P', seconds: 10, points: 300, options: [{ text: 'Tea' }, { text: 'Coffee' }] }] }).questions);
  g.next('lobby:-1');
  const all = (...choices) => {
    g.openQuestion();
    [a, b, c].forEach((p, i) => choices[i] !== undefined && g.answer(p, choices[i], g.step));
    if (g.phase === 'question') g.closeQuestion();
  };
  all(0, 0, 1);
  g.next(g.step);
  g.next(g.step);
  g.openQuestion();
  assert.equal(g.playerView(a).question.points, 300);
  assert.equal(g.playerView(a).me.hint, undefined);
  g.answer(a, 0, g.step);
  clock.t += 9000;
  g.answer(b, 1, g.step);
  g.closeQuestion();
  assert.deepEqual([a, b, c].map((p) => p.score), [1300, 1300, 0], 'speed does not count, and no answer earns nothing');
  assert.equal(g.playerView(b).me.gain, 300);
  assert.ok(g.hostView().question.options.every((o) => o.correct === undefined));
  assert.equal(a.stats.right, 1);
  g.next(g.step);
  assert.equal(g.phase, 'board', 'points are followed by the scores');
  assert.equal(g.hostView().result.text, 'Most chosen: Tea and Coffee');
  g.next(g.step);
  all(0);
  assert.equal(a.score, 1300 + 1100, 'a streak carries on over it');
});

test('the host’s points are kept between none and the most allowed', () => {
  const points = (type, points) => cleanQuiz({ title: 'T', questions: [{ type, points, text: 'P', options: [{ text: 'a', correct: true }, { text: 'b' }] }] }).questions[0].points;
  assert.deepEqual([points('poll', 250), points('poll', 9999), points('poll', -5), points('poll', 'x'), points('quiz', 250)], [250, 1000, undefined, undefined, undefined]);
});

test('a reloaded host picks the game up where it was', (t) => {
  const { g, clock, players: [a, b] } = setup(t, quiz(), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  clock.t += 2000;
  g.answer(a, 0, g.step);
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: () => clock.t });
  t.after(() => back.destroy());
  assert.equal(back.hostView().remaining, 8000);
  back.setConnected(back.byToken(a.token), true);
  const ben = back.byToken(b.token);
  back.setConnected(ben, true);
  back.answer(ben, 1, back.step);
  assert.equal(back.phase, 'reveal');
  assert.equal(back.byToken(a.token).score, 900);
});

test('names are unique, and bad avatar data falls back to defaults', (t) => {
  const { g } = setup(t, quiz(), [['Ana']]);
  assert.throws(() => g.join({ realName: 'Real Person', name: ' ana ' }), /already uses/);
  assert.throws(() => g.join({ realName: 'Real Person', name: '  ' }), /screen name first/);
  assert.equal(g.join({ realName: 'Real Person', name: 'X', avatar: { color: '"><script>' } }).avatar.color, 0);
});

test('a saved creature becomes a random person, a saved person stays, and a person cannot carry markup', () => {
  for (const old of [{ color: 3, body: 4, eyes: 4, mouth: 5, hat: 2 }, { ...randomAvatar(), human: 0, color: 3, hat: 2 }]) {
    const now = savedAvatar(old);
    assert.deepEqual([now.human, now.color, now.hat], [1, 3, 2]);
    assert.deepEqual(savedAvatar(now), now); // The next visit keeps this person.
    assert.ok(new Set(Array.from({ length: 30 }, () => JSON.stringify(savedAvatar(old)))).size > 1);
  }
  assert.equal(savedAvatar(undefined).human, 1);
  const bad = avatarSVG({ human: 1, skin: '"><script>', hair: 99, top: -1, wear: 1.5, extra: null });
  assert.equal(bad, avatarSVG({ human: 1 }));
});

test('every choice for a person can be drawn, and none looks like another', () => {
  for (const { key, count } of PEOPLE_PARTS) {
    const drawn = Array.from({ length: count }, (_, i) => avatarSVG({ human: 1, hair: 4, [key]: i }, 'full'));
    assert.equal(new Set(drawn).size, count, key);
    assert.ok(drawn.every((svg) => !/undefined|NaN|null/.test(svg)), key);
  }
  for (let i = 0; i < 200; i++) { const a = randomAvatar(); assert.deepEqual(cleanAvatar(a), a); }
});

const TOPS = PEOPLE_PARTS.find((p) => p.key === 'top');
test('a man and a woman each get their own choices, and can still reach every other one', () => {
  for (const woman of [false, true]) {
    for (const part of PEOPLE_PARTS.filter((p) => p.names)) {
      const { made, both, other } = choicesFor(part, woman);
      const all = [...made, ...both, ...other].sort((a, b) => a - b);
      if (part.key === 'build') assert.ok(made.length >= 4 && made.every((i) => isWoman({ build: i }) === woman));
      else assert.deepEqual(all, Array.from({ length: part.count }, (_, i) => i), part.key);
      if (['top', 'bottom', 'shoes', 'hair', 'wear', 'item', 'neck', 'ear', 'glasses'].includes(part.key)) assert.ok(made.length, part.key);
    }
    for (let i = 0; i < 300; i++) {
      const a = randomAvatar(woman);
      assert.doesNotMatch(TOPS.names[a.top], /bikini|swimsuit|crop|mini|no shirt|open shirt/i); // Only for those who choose it.
      assert.equal(isWoman(a), woman);
      for (const part of PEOPLE_PARTS.filter((p) => p.names)) assert.ok(!choicesFor(part, woman).other.includes(a[part.key]), `${part.key} ${a[part.key]}`);
    }
  }
});

const JPEG = `data:image/jpeg;base64,/9j/${'A'.repeat(40)}`;

test('only small JPEG photos are accepted, and anything else leaves the drawn character', (t) => {
  const { g } = setup(t, quiz(), []);
  const good = g.join({ realName: 'Real Person', name: 'Ana', photo: JPEG });
  assert.equal(good.avatar.photo, good.id);
  assert.equal(g.photos.get(good.id), JPEG);
  const bad = ['https://example.com/a.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', `${JPEG}"><script>`, JPEG + 'A'.repeat(20_000), { length: 1 }, null];
  bad.forEach((photo, i) => assert.equal(g.join({ realName: 'Real Person', name: `Bad ${i}`, photo, avatar: { photo: good.id } }).avatar.photo, undefined));
  assert.equal(g.photos.size, 1);
});

test('phones only get photos already on their screen, and photos survive a reload', (t) => {
  const { g } = setup(t, quiz({ questions: [], peopleRounds: 1 }), []);
  const ana = g.join({ realName: 'Real Person', name: 'Ana', about: { id: 0, answer: 'baker' }, photo: JPEG });
  const ben = g.join({ realName: 'Real Person', name: 'Ben' });
  const ids = (game) => game.photosFor(game.playerView(ben)).map((p) => p.id);
  assert.ok(!JSON.stringify(g.playerView(ana)).includes(JPEG), 'views carry an id, not the picture');
  g.next('lobby:-1');
  assert.deepEqual(ids(g), [], 'nothing during the intro');
  g.openQuestion();
  assert.deepEqual(ids(g), [ana.id]);
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())));
  t.after(() => back.destroy());
  assert.deepEqual(ids(back), [ana.id]);
});

test('removing a player also removes their photo from questions that mention them', (t) => {
  const { g } = setup(t, quiz({ questions: [], peopleRounds: 1 }), []);
  g.join({ realName: 'Real Person', name: 'Ana', about: { id: 0, answer: 'baker' } });
  const ben = g.join({ realName: 'Real Person', name: 'Ben', photo: JPEG });
  g.next('lobby:-1');
  g.openQuestion();
  assert.ok(g.hostView().question.options.some((o) => o.avatar.photo));
  g.kick(ben.id);
  assert.equal(g.photos.size, 0);
  assert.ok(g.hostView().question.options.every((o) => !o.avatar.photo));
});

test('interleave keeps every question, in order', () => {
  assert.deepEqual(interleave([1, 2, 3, 4], ['a', 'b']), [1, 2, 'a', 3, 4, 'b']);
  assert.deepEqual(interleave([], ['a', 'b']), ['a', 'b']);
  assert.deepEqual(interleave([1], ['a', 'b', 'c']), [1, 'a', 'b', 'c']);
});

test('quizzes with missing pieces are refused with a readable reason', () => {
  assert.throws(() => cleanQuiz({ title: '' }), /title/);
  assert.throws(() => cleanQuiz({ title: 'x', questions: [] }), /at least one question/);
  assert.throws(() => cleanQuiz({ title: 'x', questions: [{ text: 'q', options: [{ text: 'a' }, { text: 'b' }] }] }), /correct answer/);
});

test('a picture starts blurred and is fully clear only when time runs out, except in a poll', () => {
  const at = (left, type = 'quiz') => blurAt({ type, seconds: 20 }, left);
  assert.deepEqual([20_000, 15_000, 10_000, 5000, -50].map((left) => at(left)), [1, 0.75, 0.5, 0.25, 0]);
  assert.equal(at(20_000, 'poll'), 0);
});

test('a question picture is checked, reaches only the big screen, and survives a reload', (t) => {
  const picture = `data:image/jpeg;base64,/9j/${'A'.repeat(40_000)}`;
  const options = [{ text: 'a', correct: true }, { text: 'b' }];
  const q = quiz({ questions: [{ text: 'Who?', picture, options }] });
  assert.equal(q.questions[0].picture, picture);
  for (const bad of ['https://example.com/a.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', picture + 'A'.repeat(30_000)]) {
    assert.throws(() => quiz({ questions: [{ text: 'Who?', picture: bad, options }] }), /picture that cannot be used/);
  }
  const { g, players: [a] } = setup(t, q, [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  assert.equal(g.hostView().question.picture, picture);
  assert.ok(!JSON.stringify(g.playerView(a)).includes(picture));
  const saved = JSON.stringify(g.snapshot());
  assert.equal(saved.split(picture).length, 2, 'saved once');
  const back = Game.restore(JSON.parse(saved));
  t.after(() => back.destroy());
  assert.equal(back.hostView().question.picture, picture);
});

const four = [{ text: 'yes', correct: true }, { text: 'no' }, { text: 'never' }, { text: 'maybe' }];
const hintQuiz = (q) => quiz({ questions: [{ text: 'Q', seconds: 40, options: four, ...q }] });

test('a hint opens halfway through, reaches only the player who takes it, and halves their points', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { g, clock, players: [a, b] } = setup(t, hintQuiz({ hint: 'Rhymes with chess' }), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  g.hint(a, g.step);
  assert.deepEqual(g.playerView(a).me.hint, { state: 'waiting', after: 20 }, 'too early');
  clock.t += 19_999;
  t.mock.timers.tick(19_999);
  assert.deepEqual(g.playerView(a).me.hint, { state: 'waiting', after: 20 }, 'still too early');
  clock.t += 1;
  t.mock.timers.tick(1);
  assert.deepEqual(g.playerView(a).me.hint, { state: 'open' });
  g.hint(a, 'question:9');
  g.hint(a, g.step);
  assert.equal(g.playerView(a).me.hint.text, 'Rhymes with chess');
  for (const view of [g.playerView(b), g.hostView()]) assert.ok(!JSON.stringify(view).includes('Rhymes'));
  g.answer(a, 0, g.step);
  g.answer(b, 0, g.step);
  assert.deepEqual([a.score, b.score], [375, 750]);
  assert.deepEqual([g.playerView(a).me.hinted, g.playerView(b).me.hinted], [true, false]);
});

test('without a written hint, all but one wrong answer goes, and a reload keeps the same ones', (t) => {
  const { g, clock, players: [a, b] } = setup(t, hintQuiz(), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  clock.t += 20_000;
  g.openHints();
  g.hint(a, g.step);
  const { removed } = g.playerView(a).me.hint;
  assert.equal(removed.length, 2);
  assert.ok(!removed.includes(0));
  g.answer(a, removed[0], g.step);
  assert.equal(g.answers.size, 0, 'a removed answer cannot be chosen');
  g.answer(b, 0, g.step);
  g.hint(b, g.step);
  assert.ok(!g.hinted.has(b.id), 'too late once answered');
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: () => clock.t });
  t.after(() => back.destroy());
  assert.deepEqual(back.playerView(back.byToken(a.token)).me.hint, { state: 'taken', text: undefined, removed });
  back.answer(back.byToken(a.token), 0, back.step);
  back.closeQuestion();
  assert.equal(back.byToken(a.token).score, 375);
});

test('polls, and questions with nothing to take away, offer no hint', (t) => {
  for (const q of [{ options: four.slice(0, 2) }, { type: 'poll' }]) {
    const { g, players: [a] } = setup(t, hintQuiz(q), [['Ana']]);
    g.next('lobby:-1');
    g.openQuestion();
    g.openHints();
    g.hint(a, g.step);
    assert.equal(g.playerView(a).me.hint, undefined);
    assert.equal(g.hinted.size, 0);
  }
});

test('players get different questions about themselves, the quiz’s own ones first', (t) => {
  const { g } = setup(t, quiz(), []);
  const asks = Array.from({ length: PROMPTS.length }, () => g.deal());
  assert.equal(asks[0].text, 'First job?');
  assert.equal(new Set(asks.map((a) => a.text)).size, asks.length);
  assert.ok(asks.every((a) => a.text.length <= 100));
});

test('a question is shared only when all have been given out, and one from someone who left goes first', (t) => {
  const { g } = setup(t, quiz(), []);
  const [first, ...rest] = g.pool.map(() => g.deal()); // The first person leaves without joining.
  rest.forEach((ask, i) => g.join({ realName: 'Real Person', name: `P${i}`, about: { id: ask.id, answer: 'x' } }));
  assert.equal(g.deal().text, first.text);
  assert.equal(Game.restore(JSON.parse(JSON.stringify(g.snapshot())), {}).pool[first.id].dealt, 2, 'survives a reload');
});

test('nobody is asked when the host turns it off, or after the start', (t) => {
  const off = new Game(quiz(), { askAbout: false });
  assert.equal(off.deal(), null);
  const { g } = setup(t, quiz(), [['Ana']]);
  g.next(g.step);
  assert.equal(g.deal(), null);
});

test('what a phone sends about its player is checked', (t) => {
  const { g } = setup(t, quiz(), []);
  const about = (about, i) => g.join({ realName: 'Real Person', name: `P${i}`, about }).about;
  assert.deepEqual([null, 'x', { id: 999, answer: 'x' }, { id: '__proto__', answer: 'x' }, { id: 0, answer: `  ${'y'.repeat(80)}` }].map(about), [null, null, null, null, { question: 'First job?', answer: 'y'.repeat(50) }]);
});

test('the host’s report names who said what, and no screen carries it', (t) => {
  const { g, players } = setup(t, quiz(), [['Ana', 'zookeeper'], ['Ben', '']]);
  assert.equal(g.report(), null, 'not before the game starts');
  g.next(g.step);
  g.join({ realName: 'Real Person', name: 'Cat' });
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), {});
  t.after(() => back.destroy());
  assert.equal(JSON.stringify(back.report()), JSON.stringify(g.report()));
  assert.deepEqual(g.report().players.map((p) => [p.name, p.question, p.answer]), [['Ana', 'First job?', 'zookeeper'], ['Ben', 'First job?', ''], ['Cat', undefined, undefined]]);
  for (const view of [g.hostView(), g.playerView(players[1])]) assert.ok(!JSON.stringify(view).includes('zookeeper'));
});

test('the host sets one time for every question, and when the hint opens', (t) => {
  const start = (timing, q = {}) => {
    const clock = { t: 1000 };
    const g = new Game(hintQuiz(q), { timing, now: () => clock.t });
    t.after(() => g.destroy());
    const a = g.join({ realName: 'Real Person', name: 'Ana', about: { id: 0, answer: 'Baker' } });
    g.join({ realName: 'Real Person', name: 'Ben' });
    g.next(g.step);
    g.openQuestion();
    return { g, a, clock };
  };
  const timed = start({ seconds: 20, hint: 5 });
  assert.ok(timed.g.questions.length > 1 && timed.g.questions.every((q) => q.seconds === 20), 'questions about players too');
  assert.deepEqual(timed.g.playerView(timed.a).me.hint, { state: 'waiting', after: 5 });
  assert.equal(timed.g.hostView().hintButton, false);

  const button = start({ seconds: null, hint: 'button' });
  assert.equal(button.g.question.seconds, 40, 'its own time');
  assert.deepEqual(button.g.playerView(button.a).me.hint, { state: 'waiting', after: null });
  assert.ok(button.g.hostView().hintButton);
  const back = Game.restore(JSON.parse(JSON.stringify(button.g.snapshot())), { now: () => button.clock.t });
  t.after(() => back.destroy());
  assert.ok(back.hostView().hintButton, 'a reload keeps the choice');
  button.g.giveHint('question:9');
  assert.ok(!button.g.hintsOpen);
  button.g.giveHint(button.g.step);
  assert.deepEqual(button.g.playerView(button.a).me.hint, { state: 'open' });
  assert.equal(button.g.hostView().hintButton, false);

  const off = start({ seconds: 30, hint: 'off' });
  off.g.openHints();
  assert.equal(off.g.playerView(off.a).me.hint, undefined);
});

test('timing that makes no sense falls back to something that does', () => {
  assert.deepEqual(cleanTiming(), { seconds: null, hint: 'half', ready: null, auto: null });
  assert.deepEqual(cleanTiming({ seconds: 10, hint: 10 }), { seconds: 10, hint: 'half', ready: null, auto: null }, 'a hint cannot open after the time is up');
  assert.deepEqual(cleanTiming({ seconds: 2, hint: 5, ready: 5, auto: 1 }), { seconds: null, hint: 'half', ready: null, auto: null });
  assert.deepEqual(cleanTiming({ seconds: 30, hint: 20, ready: 300, auto: 8 }), { seconds: 30, hint: 20, ready: 300, auto: 8 });
  assert.equal(cleanTiming({ auto: 3 }).auto, 3);
});

test('the host starts a clock for getting ready, and the game begins when it runs out', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const g = new Game(quiz(), { timing: { ready: 60 }, now: Date.now });
  t.after(() => g.destroy());
  g.startClock('question:0');
  assert.deepEqual(g.clock(), { left: null, begun: false }, 'only the host starts it');
  g.startClock(g.step);
  t.mock.timers.tick(20_000);
  g.startClock(g.step);
  assert.equal(g.clock().left, 40_000, 'a second press does not start it again');
  g.addMinute(g.step);
  assert.equal(g.hostView().remaining, 100_000);

  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: Date.now });
  t.after(() => back.destroy());
  assert.equal(back.clock().left, 100_000, 'a reload keeps the clock');
  const late = back.join({ realName: 'Real Person', name: 'Ana' });
  assert.equal(back.playerView(late).remaining, 100_000);
  t.mock.timers.tick(100_000);
  assert.equal(back.phase, 'lobby', 'phones get a moment to send what they have');
  back.addMinute(back.step);
  assert.equal(back.clock().left, 0, 'too late for more time');
  t.mock.timers.tick(LAST_CALL_MS);
  assert.equal(back.phase, 'intro');
  assert.deepEqual(back.clock(), { left: null, begun: true });

  assert.equal(g.phase, 'lobby', 'nobody joined this one');
  assert.equal(g.clock().left, null, 'so the host can start the clock again');
  const free = new Game(quiz(), { now: Date.now });
  free.startClock(free.step);
  assert.equal(free.clock().left, null, 'no clock without a limit');
});

test('an automatic game moves on by itself, and the host can pause it or go sooner', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const q = quiz();
  q.questions.push({ ...q.questions[1], type: 'poll' });
  const g = new Game(q, { timing: { auto: 5 }, now: Date.now });
  t.after(() => g.destroy());
  const ana = g.join({ realName: 'Real Person', name: 'Ana' });
  const play = (game, p) => (game.openQuestion(), game.answer(p, 0, game.step));
  g.next(g.step);
  assert.equal(g.hostView().moves, undefined, 'nothing to count while a question is open');
  play(g, ana);
  g.pause(g.step);
  assert.equal(g.hostView().moves, undefined, 'the answer is not a stop');
  t.mock.timers.tick(REVEAL_MS);
  assert.equal(g.step, 'board:0');
  g.pause('reveal:0');
  assert.equal(g.hostView().moves, 5000, 'a late press does not pause the next screen');
  t.mock.timers.tick(5000);
  assert.equal(g.step, 'intro:1');

  play(g, ana);
  t.mock.timers.tick(REVEAL_MS);
  g.pause(g.step);
  t.mock.timers.tick(60_000);
  assert.equal(g.step, 'board:1', 'a paused screen stays');
  const paused = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: Date.now });
  t.after(() => paused.destroy());
  t.mock.timers.tick(60_000);
  assert.equal(paused.step, 'board:1', 'also after a reload');
  g.next(g.step);
  assert.equal(g.step, 'intro:2', 'the button carries on');
  play(g, ana);
  assert.equal(g.hostView().moves, 5000, 'a poll has no scores, so its result is the last screen');
  t.mock.timers.tick(3000);

  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: Date.now });
  t.after(() => back.destroy());
  g.destroy();
  assert.equal(back.hostView().moves, 5000, 'a reload gives phones time to come back');
  t.mock.timers.tick(5000);
  assert.equal(back.step, 'reveal:2', 'nobody is connected, so it waits');
  assert.equal(back.hostView().moves, undefined);
  const again = back.byToken(ana.token);
  back.setConnected(again, true);
  back.next(back.step);
  assert.equal(back.phase, 'end');
  t.mock.timers.tick(60_000);
  assert.equal(back.phase, 'end');
});

test('without the automatic choice, the scores still come by themselves and then wait for the host', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const g = new Game(quiz(), { now: Date.now });
  t.after(() => g.destroy());
  const ana = g.join({ realName: 'Real Person', name: 'Ana' });
  g.next(g.step);
  g.openQuestion();
  g.answer(ana, 0, g.step);
  assert.equal(g.step, 'reveal:0');
  assert.equal(g.hostView().result, undefined);
  t.mock.timers.tick(600_000);
  assert.equal(g.step, 'board:0');
  assert.equal(g.hostView().moves, undefined);
  assert.equal(g.hostView().result.text, 'Answer: yes');
  g.next(g.step);
  g.openQuestion();
  t.mock.timers.tick(10_000);
  t.mock.timers.tick(REVEAL_MS);
  assert.equal(g.step, 'board:1', 'also when time runs out');
});

const writing = (extra = {}) => quiz({ questions: [{ type: 'write', text: 'Capital?', seconds: 10, note: 'On its own island', options: [{ text: 'Malé' }], ...extra }, { type: 'quiz', text: 'Q2', seconds: 10, options: [{ text: 'yes', correct: true }, { text: 'no' }] }] });

test('players type their own answers, and the host decides which are right', (t) => {
  const { g, clock, players: [a, b, c, d] } = setup(t, writing(), [['Ana'], ['Ben'], ['Cat'], ['Dan']]);
  g.next('lobby:-1');
  g.openQuestion();
  g.answer(a, 0, g.step);
  g.answer(a, '   ', g.step);
  g.answer(a, { text: 'x' }, g.step);
  assert.equal(g.answers.size, 0, 'only text counts');
  clock.t += 5000;
  g.answer(a, ' malé. ', g.step);
  g.answer(b, 'Male  City', g.step);
  g.answer(c, "male city!", g.step);
  for (const view of [g.hostView(), g.playerView(d)]) assert.ok(!/mal/i.test(JSON.stringify(view)), 'nothing typed or expected shows before the question closes');
  g.answer(d, 'x'.repeat(200), g.step);
  assert.equal(g.phase, 'judge');
  assert.deepEqual(g.hostView().question.written.map((w) => [w.text, w.correct, w.count]), [['malé.', true, 1], ['Male City', false, 2], ['x'.repeat(60), false, 1]]);
  assert.ok(!/city/i.test(JSON.stringify(g.playerView(a))), 'phones only get their own answer');
  assert.equal(a.score, 0);

  g.judge('judge:9', 'Male City', true);
  assert.equal(b.score + g.rightWords().length, 1, 'a stale tap is ignored');
  g.judge(g.step, 'Male City', true);
  g.next(g.step);
  assert.equal(g.phase, 'reveal');
  assert.deepEqual([a, b, c, d].map((p) => p.score), [750, 750, 750, 0]);
  assert.deepEqual(g.playerView(d).question.right, ['Malé', 'Male City']);
  g.next(g.step);
  assert.deepEqual(g.hostView().result, { text: 'Answer: Malé or Male City', note: 'On its own island' });
});

test('an answer still being typed when time runs out counts, but only for a moment', (t) => {
  const { g, clock, players: [a, b] } = setup(t, writing(), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  clock.t += 10_000;
  g.closeQuestion();
  clock.t += 500;
  g.answer(a, 'Malé', 'question:0');
  clock.t += LAST_CALL_MS;
  g.answer(b, 'Malé', 'question:0');
  assert.equal(g.answers.size, 1);
  g.next(g.step);
  assert.deepEqual([a.score, b.score, a.stats.leastLeft], [500, 0, 0]);
});

test('judging waits for the host, survives a reload, and is skipped without answers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { g, players: [a] } = setup(t, quiz({ questions: [{ type: 'write', text: 'One?' }, { type: 'write', text: 'Two?' }] }), [['Ana'], ['Ben']]);
  g.next('lobby:-1');
  g.openQuestion();
  g.answer(a, 'Tea', g.step);
  g.next(g.step);
  g.judge(g.step, 'tea', true);
  const back = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: g.now });
  t.after(() => back.destroy());
  t.mock.timers.tick(600_000);
  assert.equal(back.phase, 'judge');
  assert.equal(back.hostView().question.written[0].correct, true);
  back.judge(back.step, 'Tea', false);
  back.next(back.step);
  assert.equal(back.result().text, 'Nobody had it right');
  back.next(back.step);
  back.next(back.step);
  back.openQuestion();
  back.next(back.step);
  assert.equal(back.phase, 'judge');
  t.mock.timers.tick(LAST_CALL_MS);
  assert.equal(back.phase, 'reveal');
});

test('typed answers match without fuss, but different numbers stay apart', () => {
  assert.equal(sameWritten(' It’s  FINE! '), sameWritten("its fine"));
  assert.equal(sameWritten('male'), sameWritten('Malé'));
  assert.notEqual(sameWritten('ބަ'), sameWritten('ބި'), 'Thaana vowels are letters, not accents');
  assert.notEqual(sameWritten('1.5'), sameWritten('15'));
  assert.notEqual(sameWritten('-5'), sameWritten('5'));
  assert.equal(sameWritten('?!'), '?!');
});

test('a hundred long answers still fit in one message to a phone', (t) => {
  const { g, players } = setup(t, writing(), Array.from({ length: 100 }, (_, i) => [`P${i}`]));
  g.next('lobby:-1');
  g.openQuestion();
  players.forEach((p, i) => g.answer(p, `${i} ${'ޝ'.repeat(60)}`, g.step));
  g.written().forEach((w) => g.judge(g.step, w.text, true));
  g.next(g.step);
  assert.ok(new TextEncoder().encode(JSON.stringify(g.playerView(players[0]))).length < 16_000);
});
