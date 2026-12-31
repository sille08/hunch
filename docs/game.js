import { cleanAvatar, cleanPhoto } from './avatar.js';
import { PROMPTS } from './prompts.js';
import { PEOPLE_ROUNDS, WRITTEN_MAX, sameWritten } from './quiz.js';
import { scramble, spell } from './scramble.js';

export const randomInt = (max) => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * max);
const randomUUID = () => crypto.randomUUID();

export const INTRO_MS = 3500;
export const REVEAL_MS = 3000; // How long the answer shows before the scores follow, which show it too.
export const UNSCRAMBLE_MS = 5500; // A scrambled word needs longer, because its letters fly into place first.
export const LAST_CALL_MS = 2000; // Lets phones that ran out of time send what they have before the game starts.
export const PEOPLE_SECONDS = 30;
export const MAX_PLAYERS = 100;
export const MAX_TEAMS = 6;
export const REAL_NAME_MAX = 24; // Everyone's final results must fit in one message to a phone.
const CLOSE_MS = 5000; // A right answer this near the end counts as cutting it close.
const RUSH = 0.2; // An answer in the first or last fifth of the time gets its own words.
const MAX_AWARDS = 5; // Six cards fit the big screen, and one is for last place.
// The joke is on the points, never on the person.
const LAST_PLACE = [
  ['Late check-out', 'Finished last. Clearly enjoying the stay too much to rush.'],
  ['Do not disturb', 'Finished last. Far too relaxed to chase points.'],
  ['After you, please', 'Finished last. Held the door open for everyone else.'],
  ['Fully booked', 'Finished last. There were no points left at check-in.'],
];

const tidy = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const same = (v) => v.toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu, '') || v;

/** How blurred a question's picture is, from 1 to 0, with `left` ms to go. It is fully clear only when time runs out. Polls are not a race, so theirs starts clear. */
export const blurAt = (q, left) => (q.type === 'poll' ? 0 : Math.min(1, Math.max(0, left / (q.seconds * 1000))));

export function shuffle(list, rand = randomInt) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Turns the host's list of teams into one the game can trust, or throws a readable error. */
export function cleanTeams(raw) {
  const teams = raw.slice(0, MAX_TEAMS).map((t) => ({ name: tidy(t.name, 20), color: t.color }));
  if (teams.length < 2) throw new Error('Add at least two teams.');
  if (teams.some((t) => !t.name)) throw new Error('Give every team a name.');
  if (new Set(teams.map((t) => same(t.name))).size < teams.length) throw new Error('Two teams have the same name.');
  return teams;
}

const byScore = (a, b) => b.score - a.score || a.name.localeCompare(b.name);

/** Gives each player or team its place. Equal scores share one. */
function giveRanks(list) {
  let rank = 0;
  [...list].sort(byScore).forEach((x, i, all) => {
    if (!i || x.score < all[i - 1].score) rank = i + 1;
    x.prevRank = x.rank;
    x.rank = rank;
  });
}

/** Builds questions from what players wrote about themselves, at most one for each person. */
export function peopleQuestions(players, rounds, rand = randomInt) {
  if (players.length < 2) return [];
  const out = [];
  for (const p of shuffle(players.filter((p) => p.about?.answer), rand)) {
    if (out.length >= rounds) break;
    const { question: prompt, answer } = p.about;
    // Someone who gave the same answer would be a second right option.
    const others = shuffle(players.filter((o) => o !== p && same(o.about?.answer ?? '') !== same(answer)), rand);

    const wrongAnswers = [];
    for (const o of others) {
      const a = o.about?.question === prompt && o.about.answer;
      if (a && !wrongAnswers.some((w) => same(w) === same(a))) wrongAnswers.push(a);
    }
    const canAskWhat = wrongAnswers.length >= 2;
    let options;
    let format;
    if (canAskWhat && rand(2) === 0) {
      format = 'what';
      options = [{ text: answer, correct: true }, ...wrongAnswers.slice(0, 3).map((t) => ({ text: t, correct: false }))];
    } else if (others.length) {
      format = 'who';
      options = [p, ...others.slice(0, 3)].map((o) => ({ text: o.name, avatar: o.avatar, correct: o === p }));
    } else continue;

    out.push({
      type: 'people',
      format,
      subject: p.id,
      prompt,
      text: format === 'who' ? `“${answer}”` : prompt,
      about: { name: p.name, avatar: p.avatar },
      seconds: PEOPLE_SECONDS,
      note: '',
      options: shuffle(options, rand),
    });
  }
  return out;
}

/**
 * How the host times one game. `seconds` is the time for every question, or null for each question's own time. `hint` is when
 * the hint opens: 'half' way through, after a number of seconds, when the host presses a 'button', or 'off'. `ready` is how
 * many seconds players get to make their avatar and answer their question, or null when only the host starts the game. `auto`
 * is how many seconds the scores stay up before the next question, or null when the host presses a button.
 */
export function cleanTiming({ seconds, hint, ready, auto } = {}) {
  const same = Number.isInteger(seconds) && seconds >= 5 && seconds <= 120 ? seconds : null;
  // A number needs one time for every question, or it could come after a short question has ended.
  const fits = ['button', 'off'].includes(hint) || (same && Number.isInteger(hint) && hint > 0 && hint < same);
  return { seconds: same, hint: fits ? hint : 'half', ready: Number.isInteger(ready) && ready >= 30 && ready <= 1800 ? ready : null, auto: Number.isInteger(auto) && auto >= 3 && auto <= 60 ? auto : null };
}

/** Whether a question changes the scores. A poll does only when the host gave it points. */
export const hasScores = (q) => q.type !== 'poll' || q.points > 0;

/** Whether players make their own answer. Then the question's options are the right answers, so no screen may get them early. */
const ownWords = (q) => ['write', 'scramble'].includes(q.type);

/** Whether a question has a hint to give: its own, or wrong answers to take away. */
export const canHint = (q) =>
  q.type !== 'poll' && (!!q.hint || (q.options.some((o) => o.correct) && q.options.filter((o) => !o.correct).length > 1));

/** Spaces the people questions evenly between the written ones. */
export function interleave(main, extra) {
  const out = [];
  let used = 0;
  main.forEach((q, i) => {
    out.push(q);
    const due = Math.floor(((i + 1) * extra.length) / main.length);
    while (used < due) out.push(extra[used++]);
  });
  return out.concat(extra.slice(used));
}

export class Game {
  constructor(quiz, { teams = null, askAbout = true, timing, onChange = () => {}, now = Date.now, rand = randomInt } = {}) {
    Object.assign(this, { quiz, onChange, now, rand });
    // Null when everyone plays for themselves.
    this.teams = teams && cleanTeams(teams).map((t, id) => ({ id, ...t, score: 0, gain: 0, rank: 0, prevRank: 0 }));
    this.timing = cleanTiming(timing);
    this.id = randomUUID();
    // What players can be asked about themselves: the quiz's own questions first, then the built-in ones.
    const own = askAbout ? quiz.prompts : [];
    const spare = askAbout ? PROMPTS.filter((p) => !own.some((o) => same(o) === same(p))) : [];
    this.pool = [...shuffle(own, rand), ...shuffle(spare, rand)].map((text) => ({ text, dealt: 0 }));
    this.players = new Map();
    this.photos = new Map(); // player id -> photo. An avatar only carries the id, because photos are large.
    this.phase = 'lobby';
    this.startsAt = null; // when the time to get ready runs out, once the host has started that clock
    this.movesAt = null; // when the game goes on by itself, from the answer to the scores or to the next question
    this.questions = [];
    this.index = -1;
    this.answers = new Map();
    this.marks = new Map(); // typed answer -> whether the host says it is right
    this.clearHints();
  }

  // ---- surviving a reload ----

  snapshot() {
    const { id, timing, startsAt, movesAt, pool, started, phase, questions, index, deadline, opened, awards, teams, hintsOpen, removed } = this;
    // Once the game starts `questions` holds everything, and pictures are too large to save twice.
    const quiz = phase === 'lobby' ? this.quiz : { ...this.quiz, questions: [] };
    return { id, timing, startsAt, movesAt, pool, started, quiz, phase, questions, index, deadline, opened, awards, teams, hintsOpen, removed, hinted: [...this.hinted], players: [...this.players.values()], photos: [...this.photos], answers: [...this.answers], marks: [...this.marks], gains: [...(this.gains ?? [])] };
  }

  static restore({ players, photos, answers, gains, marks = [], hinted = [], ...rest }, options) {
    const g = Object.assign(new Game(rest.quiz, options), rest);
    g.players = new Map(players.map((p) => [p.id, { ...p, connected: false }]));
    g.photos = new Map(photos);
    g.answers = new Map(answers);
    g.gains = new Map(gains);
    g.marks = new Map(marks);
    g.hinted = new Set(hinted);
    const left = Math.max(0, g.deadline - g.now());
    if (g.phase === 'lobby' && g.startsAt) g.startAt(g.startsAt);
    if (g.phase === 'intro') g.timer = setTimeout(() => g.openQuestion(), left);
    if (g.phase === 'question') g.timer = setTimeout(() => g.closeQuestion(), left);
    if (g.phase === 'question') g.waitForHints();
    if (g.phase === 'judge') g.timer = setTimeout(() => g.skipJudging(), left);
    if (g.movesAt) g.waitToMove(); // From the start again, so phones have time to reconnect.
    return g;
  }

  // ---- people ----

  /** Picks what to ask someone who is joining. Nobody shares a question until every one has been given out. */
  deal() {
    if (this.phase !== 'lobby' || !this.pool.length) return null;
    const asked = (q) => [...this.players.values()].filter((p) => p.about?.question === q.text).length;
    // People who opened the join page and left count for less than people who are here.
    const [best] = this.pool.map((q, id) => ({ q, id, asked: asked(q) })).sort((a, b) => a.asked - b.asked || a.q.dealt - b.q.dealt || a.id - b.id);
    best.q.dealt++;
    this.changed();
    return { id: best.id, text: best.q.text };
  }

  join({ name, realName, avatar, photo, phrase, about, team }) {
    if (this.phase === 'end') throw new Error('This game has finished.');
    if (this.players.size >= MAX_PLAYERS) throw new Error('This game is full.');
    const clean = tidy(name, 16);
    const real = tidy(realName, REAL_NAME_MAX);
    if (!real) throw new Error('Type your real name first.');
    if (!clean) throw new Error('Choose a screen name first.');
    for (const p of this.players.values()) {
      if (p.name.toLocaleLowerCase() === clean.toLocaleLowerCase()) throw new Error('Someone here already uses that screen name.');
    }
    if (this.teams && !(Number.isInteger(team) && this.teams[team])) throw new Error('Pick a team first.');
    const player = {
      id: randomUUID().slice(0, 8),
      token: randomUUID(),
      name: clean, // the screen name, which everyone sees
      realName: real, // for the final scoreboard and the host's email only
      avatar: cleanAvatar(avatar),
      phrase: tidy(phrase, 40),
      about: Number.isInteger(about?.id) && this.pool[about.id] ? { question: this.pool[about.id].text, answer: tidy(about.answer, 50) } : null,
      team: this.teams ? team : null,
      score: 0,
      streak: 0,
      connected: true,
      rank: 0,
      prevRank: 0,
      worstRank: 0,
      climb: 0,
      stats: { right: 0, peopleRight: 0, fooled: 0, answered: 0, bestStreak: 0, bestMs: null, leastLeft: null },
    };
    const picture = cleanPhoto(photo);
    if (picture) {
      player.avatar.photo = player.id;
      this.photos.set(player.id, picture);
    }
    this.players.set(player.id, player);
    this.changed();
    return player;
  }

  byToken(token) {
    return [...this.players.values()].find((p) => p.token === token);
  }

  setConnected(player, connected) {
    player.connected = connected;
    this.changed();
    this.closeIfAllIn();
  }

  kick(id) {
    if (!this.players.delete(id)) return;
    this.photos.delete(id);
    this.answers.delete(id);
    this.hinted.delete(id);
    if (this.question?.subject === id && ['intro', 'question'].includes(this.phase)) return this.nextQuestion();
    this.changed();
    this.closeIfAllIn();
  }

  // ---- flow ----

  get question() {
    return this.questions[this.index];
  }

  get step() {
    return `${this.phase}:${this.index}`;
  }

  /** The host's one big button. `step` is what the host was looking at, so a double click cannot skip ahead. */
  next(step) {
    if (step !== this.step) return;
    if (this.phase === 'lobby') this.start();
    else if (this.phase === 'question') this.closeQuestion();
    else if (this.phase === 'judge') this.reveal();
    else if (this.phase === 'reveal') hasScores(this.question) ? this.showBoard() : this.nextQuestion();
    else if (this.phase === 'board') this.nextQuestion();
  }

  /** Whether the answer is up and the scores come next. A poll without points has no scores, so its result counts as the last screen. */
  get scoresNext() {
    return this.phase === 'reveal' && hasScores(this.question);
  }

  /** The scores always follow the answer. From there an automatic game goes on after a while, or sooner if the host presses the button. */
  waitToMove() {
    clearTimeout(this.timer);
    const ms = this.scoresNext ? (this.question.type === 'scramble' ? UNSCRAMBLE_MS : REVEAL_MS) : this.timing.auto && this.timing.auto * 1000;
    this.movesAt = ms && this.now() + ms;
    if (!ms) return;
    // With no phones connected the game waits for the host, so a network problem cannot use up the questions.
    this.timer = setTimeout(() => (this.scoresNext || [...this.players.values()].some((p) => p.connected) ? this.next(this.step) : this.pause(this.step)), ms);
  }

  /** The host wants to talk about this screen, so it stays until they press the button. */
  pause(step) {
    if (step !== this.step || !this.movesAt || this.scoresNext) return;
    clearTimeout(this.timer);
    this.movesAt = null;
    this.changed();
  }

  /** Starts the clock for getting ready. The game begins by itself when it runs out. */
  startClock(step) {
    if (step !== this.step || this.phase !== 'lobby' || this.startsAt || !this.timing.ready) return;
    this.startAt(this.now() + this.timing.ready * 1000);
    this.changed();
  }

  addMinute(step) {
    if (step !== this.step || this.phase !== 'lobby' || !this.startsAt || this.now() >= this.startsAt) return;
    this.startAt(this.startsAt + 60_000);
    this.changed();
  }

  startAt(time) {
    clearTimeout(this.timer);
    this.startsAt = time;
    this.timer = setTimeout(() => this.timeUp(), Math.max(0, time - this.now()) + LAST_CALL_MS);
  }

  timeUp() {
    if (this.phase !== 'lobby') return;
    this.start();
    if (this.phase !== 'lobby') return;
    this.startsAt = null; // Nobody joined in time, so the host can start the clock again.
    this.changed();
  }

  /** What phones still on the join page need to know: the time left, if a clock is running, and whether the game has begun. */
  clock() {
    return { left: this.startsAt && Math.max(0, this.startsAt - this.now()), begun: this.phase !== 'lobby' };
  }

  start() {
    if (!this.players.size) return;
    const extra = peopleQuestions([...this.players.values()], this.quiz.peopleRounds || PEOPLE_ROUNDS, this.rand);
    const questions = interleave(this.quiz.questions, extra);
    if (!questions.length) return;
    const { seconds } = this.timing;
    // Every game mixes the letters again.
    this.questions = questions.map((q) => ({
      ...q,
      ...(q.type === 'scramble' && { text: q.text || 'Unscramble the word', mixed: scramble(q.options[0].text, q.level, (list) => shuffle(list, this.rand)) }),
      ...(seconds && { seconds }),
    }));
    this.started = this.now();
    this.startsAt = null;
    this.nextQuestion();
  }

  nextQuestion() {
    clearTimeout(this.timer);
    this.movesAt = null;
    do this.index++;
    while (this.question?.subject && !this.players.has(this.question.subject));
    this.answers = new Map();
    this.gains = new Map();
    this.marks = new Map();
    this.clearHints();
    if (!this.question) {
      this.phase = 'end';
      this.rankPlayers();
      this.awards = this.pickAwards();
      return this.changed();
    }
    this.phase = 'intro';
    this.deadline = this.now() + INTRO_MS;
    this.timer = setTimeout(() => this.openQuestion(), INTRO_MS);
    this.changed();
  }

  openQuestion() {
    if (this.phase !== 'intro') return;
    clearTimeout(this.timer);
    this.phase = 'question';
    const ms = this.question.seconds * 1000;
    this.opened = this.now();
    this.deadline = this.opened + ms;
    this.timer = setTimeout(() => this.closeQuestion(), ms);
    this.waitForHints();
    this.changed();
  }

  // ---- hints ----

  clearHints() {
    clearTimeout(this.hintTimer);
    this.hintsOpen = false;
    this.hinted = new Set(); // ids of players who took the hint
    this.removed = []; // wrong answers the hint takes away, the same ones for everyone
  }

  /** Whether this question's hint can still open, or already has. */
  get hasHint() {
    return this.phase === 'question' && this.timing.hint !== 'off' && canHint(this.question);
  }

  /** Seconds until the hint opens, counted from the start of the question. Null when the host opens it. */
  get hintAfter() {
    const { hint } = this.timing;
    return hint === 'button' ? null : hint === 'half' ? this.question.seconds / 2 : hint;
  }

  waitForHints() {
    if (this.hintsOpen || !this.hasHint || this.hintAfter === null) return;
    this.hintTimer = setTimeout(() => this.openHints(), Math.max(0, this.opened + this.hintAfter * 1000 - this.now()));
  }

  /** The host's hint button. */
  giveHint(step) {
    if (step === this.step && this.timing.hint === 'button') this.openHints();
  }

  openHints() {
    if (this.hintsOpen || !this.hasHint) return;
    clearTimeout(this.hintTimer);
    this.hintsOpen = true;
    if (!this.question.hint) {
      const wrong = this.question.options.flatMap((o, i) => (o.correct ? [] : i));
      this.removed = shuffle(wrong, this.rand).slice(1); // One wrong answer always stays, or the hint would be the answer.
    }
    this.changed();
  }

  hint(player, step) {
    if (step !== this.step || !this.hintsOpen || this.phase !== 'question') return;
    if (player.id === this.question.subject || this.answers.has(player.id) || this.hinted.has(player.id)) return;
    this.hinted.add(player.id);
    this.changed();
  }

  /** What a phone shows about the hint. The hint itself goes only to a player who took it. */
  hintFor(p) {
    if (!this.hasHint || p.id === this.question.subject) return undefined;
    if (this.hinted.has(p.id)) return { state: 'taken', text: this.question.hint, removed: this.removed };
    return this.hintsOpen ? { state: 'open' } : { state: 'waiting', after: this.hintAfter };
  }

  answer(player, choice, step) {
    // A phone sends what was typed so far when a writing question closes, so that comes in a moment late.
    const late = this.phase === 'judge' && step === `question:${this.index}` && this.now() <= this.deadline;
    if (!late && (this.phase !== 'question' || step !== this.step)) return;
    if (player.id === this.question.subject || this.answers.has(player.id)) return;
    if (this.question.type === 'write') {
      choice = typeof choice === 'string' ? tidy(choice, WRITTEN_MAX) : '';
      if (!choice) return;
    } else if (this.question.type === 'scramble') {
      choice = spell(this.question.mixed, choice);
      if (!choice) return;
    } else if (!Number.isInteger(choice) || !this.question.options[choice]) return;
    if (this.hinted.has(player.id) && this.removed.includes(choice)) return;
    this.answers.set(player.id, { choice, ms: Math.min(this.now() - this.opened, this.question.seconds * 1000) });
    player.stats.answered++;
    this.changed();
    this.closeIfAllIn();
  }

  guessers() {
    return [...this.players.values()].filter((p) => p.id !== this.question?.subject);
  }

  closeIfAllIn() {
    if (this.phase !== 'question' || !this.answers.size) return;
    if (this.guessers().every((p) => !p.connected || this.answers.has(p.id))) this.closeQuestion();
  }

  closeQuestion() {
    if (this.phase !== 'question') return;
    clearTimeout(this.timer);
    clearTimeout(this.hintTimer);
    if (this.question.type !== 'write') return this.reveal();
    // The host decides what is right, so this waits for them, in an automatic game too.
    this.phase = 'judge';
    this.deadline = this.now() + LAST_CALL_MS;
    this.timer = setTimeout(() => this.skipJudging(), LAST_CALL_MS);
    this.changed();
  }

  /** With no answers there is nothing to decide. */
  skipJudging() {
    if (this.phase === 'judge' && !this.answers.size) this.reveal();
  }

  /** The host says whether a typed answer is right. It counts for everyone who wrote the same. */
  judge(step, text, right) {
    if (this.phase !== 'judge' || step !== this.step || typeof text !== 'string') return;
    this.marks.set(sameWritten(text), !!right);
    this.changed();
  }

  /** Whether a typed answer counts as right: what the host said, or else whether the quiz lists it. */
  isRight(text) {
    const typed = sameWritten(text);
    return this.marks.get(typed) ?? this.question.options.some((o) => sameWritten(o.text) === typed);
  }

  /** The typed answers in the order they came, each different one once. */
  written() {
    const groups = new Map();
    for (const { choice } of this.answers.values()) {
      const typed = sameWritten(choice);
      const group = groups.get(typed) ?? { text: choice, correct: this.isRight(choice), count: 0 };
      group.count++;
      groups.set(typed, group);
    }
    return [...groups.values()];
  }

  /** The right answers players had to make themselves, in words. Only a few, because every phone gets them. */
  rightWords() {
    const all = [...this.question.options, ...this.written()].map((o) => o.text).filter((t) => this.isRight(t));
    return all.filter((t, i) => all.findIndex((o) => sameWritten(o) === sameWritten(t)) === i).slice(0, 3);
  }

  reveal() {
    clearTimeout(this.timer);
    this.phase = 'reveal';
    if (hasScores(this.question)) this.scoreQuestion();
    this.waitToMove();
    this.changed();
  }

  scoreQuestion() {
    const q = this.question;
    let wrong = 0;
    for (const p of this.guessers()) {
      const a = this.answers.get(p.id);
      if (q.type === 'poll') {
        // Nothing to be right about, so speed does not count and a streak neither grows nor ends.
        this.addPoints(p, a ? q.points : 0);
        continue;
      }
      if (!a || !(ownWords(q) ? this.isRight(a.choice) : q.options[a.choice].correct)) {
        if (a) wrong++;
        p.lost = p.streak;
        p.misses = (p.misses ?? 0) + 1;
        p.streak = 0;
        this.gains.set(p.id, 0);
        continue;
      }
      p.streak++;
      p.misses = 0;
      p.stats.right++;
      p.stats.bestStreak = Math.max(p.stats.bestStreak, p.streak);
      if (q.type === 'people') p.stats.peopleRight++;
      p.stats.bestMs = Math.min(p.stats.bestMs ?? Infinity, a.ms);
      const left = q.seconds * 1000 - a.ms;
      if (left <= CLOSE_MS) p.stats.leastLeft = Math.min(p.stats.leastLeft ?? Infinity, left);
      const speed = Math.max(0, 1 - a.ms / (q.seconds * 1000));
      const points = 500 + Math.round(500 * speed) + Math.min(p.streak - 1, 3) * 100;
      this.addPoints(p, this.hinted.has(p.id) ? Math.round(points / 2) : points);
    }
    const subject = this.players.get(q.subject);
    if (subject) {
      // Keeping a straight face pays: the more people guess wrong, the more the subject earns.
      subject.stats.fooled += wrong;
      this.addPoints(subject, this.answers.size ? Math.round((1000 * wrong) / this.answers.size) : 0);
    }
    this.scoreTeams();
    this.rankPlayers();
  }

  /** A team earns the average of what its players earned, so a big team has no advantage. Anyone who has dropped out is not counted. */
  scoreTeams() {
    for (const team of this.teams ?? []) {
      const gains = this.members(team).filter((p) => p.connected || this.answers.has(p.id)).map((p) => this.gains.get(p.id) ?? 0);
      team.gain = gains.length ? Math.round(gains.reduce((a, b) => a + b, 0) / gains.length) : 0;
      team.score += team.gain;
    }
  }

  members(team) {
    return this.ranked().filter((p) => p.team === team.id);
  }

  /** Teams nobody joined stay off the scoreboards. */
  rankedTeams() {
    return this.teams.filter((t) => t.score || this.members(t).length).sort(byScore);
  }

  addPoints(p, points) {
    p.score += points;
    this.gains.set(p.id, points);
  }

  ranked() {
    return [...this.players.values()].sort(byScore);
  }

  rankPlayers() {
    giveRanks(this.players.values());
    for (const p of this.players.values()) {
      p.worstRank = Math.max(p.worstRank, p.rank);
      p.climb = Math.max(p.climb, p.worstRank - p.rank);
    }
    if (this.teams) giveRanks(this.rankedTeams());
  }

  showBoard() {
    this.phase = 'board';
    this.waitToMove();
    this.changed();
  }

  pickAwards() {
    const all = [...this.players.values()];
    const top = (value) => {
      const best = Math.max(0, ...all.map(value));
      return best > 0 ? { value: best, winners: all.filter((p) => value(p) === best) } : null;
    };
    const s = (n) => (n === 1 ? '' : 's');
    const list = [
      ['Fastest finger', top((p) => (p.stats.bestMs === null ? 0 : 1 / Math.max(1, p.stats.bestMs))), (v) => `Right in ${(1 / v / 1000).toFixed(1)} s`],
      ['Longest streak', top((p) => (p.stats.bestStreak > 1 ? p.stats.bestStreak : 0)), (v) => `${v} right in a row`],
      ['Biggest comeback', top((p) => p.climb), (v) => `Climbed ${v} place${s(v)}`],
      ['Best poker face', top((p) => p.stats.fooled), (v) => `Fooled ${v} colleague${s(v)}`],
      ['Knows everyone', top((p) => p.stats.peopleRight), (v) => `${v} right about people`],
      ['Cutting it close', top((p) => (p.stats.leastLeft === null ? 0 : 1 / Math.max(1, p.stats.leastLeft))), (v) => `Right with ${(1 / v / 1000).toFixed(1)} s left`],
    ]
      // An award shared by half the room is not an award.
      .filter(([, t]) => t && t.winners.length <= 2)
      .map(([title, t, detail]) => ({ title, detail: detail(t.value), winners: t.winners }));

    const last = this.lastPlace();
    // Awards that bring in someone new are kept first, so one strong player does not fill the screen.
    const named = new Set(last?.winners);
    const fresh = list.filter(({ winners }) => {
      const isNew = winners.some((p) => !named.has(p));
      winners.forEach((p) => named.add(p));
      return isNew;
    });
    const kept = new Set([...new Set([...fresh, ...list])].slice(0, MAX_AWARDS));
    return [...list.filter((a) => kept.has(a)), ...(last ? [last] : [])]
      .map((a) => ({ ...a, winners: a.winners.map(({ id, name, avatar }) => ({ id, name, avatar })) }));
  }

  /** A warm joke for whoever finished last. Someone who never answered was not really playing, so they are passed over. */
  lastPlace() {
    const played = this.ranked().filter((p) => p.stats.answered);
    const worst = played.at(-1)?.score;
    const winners = played.filter((p) => p.score === worst);
    if (!winners.length || winners.length === played.length || winners.length > 3) return null;
    const [title, detail] = LAST_PLACE[this.rand(LAST_PLACE.length)];
    return { title, detail, winners, last: true };
  }

  changed() {
    this.onChange();
  }

  destroy() {
    clearTimeout(this.timer);
    clearTimeout(this.hintTimer);
  }

  /** What players said about themselves, with their real and screen names. Only for the host's email, never for a screen. */
  report() {
    if (!this.started) return null;
    const players = [...this.players.values()].map(({ name, realName, team, about }) => ({ name, realName, team: this.teams?.[team]?.name, question: about?.question, answer: about?.answer }));
    return players.some((p) => p.answer) ? { id: this.id, title: this.quiz.title, when: this.started, players } : null;
  }

  // ---- what each screen is allowed to see ----

  /** Someone who was removed goes back to a drawn character wherever they still appear. */
  face(avatar) {
    if (!avatar?.photo || this.photos.has(avatar.photo)) return avatar;
    const { photo, ...drawn } = avatar;
    return drawn;
  }

  /** The photos a phone needs for a view, taken from the view itself so they cannot give anything extra away. */
  photosFor({ me, question }) {
    const faces = [me.avatar, question?.about?.avatar, ...(question?.options ?? []).map((o) => o.avatar)];
    return [...new Set(faces.map((a) => a?.photo).filter(Boolean))].map((id) => ({ type: 'photo', id, data: this.photos.get(id) }));
  }

  publicQuestion() {
    const q = this.question;
    if (!q || !['intro', 'question', 'judge', 'reveal'].includes(this.phase)) return null;
    const shown = this.phase === 'reveal';
    return {
      type: q.type,
      format: q.format,
      text: q.text,
      prompt: q.prompt,
      about: q.about && (q.format === 'what' || shown) ? { ...q.about, avatar: this.face(q.about.avatar) } : undefined,
      seconds: q.seconds,
      points: q.points,
      note: shown ? q.note : undefined,
      level: q.level,
      // The letters wait until the clock starts, and which goes where until the reveal.
      mixed: q.mixed && this.phase !== 'intro' ? { pattern: q.mixed.pattern, tiles: q.mixed.tiles, solved: shown ? q.mixed.solved : undefined } : undefined,
      right: shown && ownWords(q) ? this.rightWords() : undefined,
      options:
        this.phase === 'intro' || ownWords(q)
          ? []
          : q.options.map((o, i) => ({
              text: o.text,
              avatar: this.face(o.avatar),
              correct: shown && q.type !== 'poll' ? o.correct : undefined,
              count: shown ? [...this.answers.values()].filter((a) => a.choice === i).length : undefined,
            })),
    };
  }

  /** The answer in words, kept beside the scores because its own screen is short. */
  result() {
    const { type, format, about, options, note } = this.question;
    if (type === 'poll') {
      const votes = options.map((_, i) => [...this.answers.values()].filter((a) => a.choice === i).length);
      const most = Math.max(...votes);
      return { text: most ? `Most chosen: ${options.filter((_, i) => votes[i] === most).map((o) => o.text).join(' and ')}` : 'Nobody answered' };
    }
    const right = type === 'write' ? this.rightWords() : options.filter((o) => o.correct).map((o) => o.text);
    if (!right.length) return { text: 'Nobody had it right', note };
    if (type !== 'people') return { text: `Answer: ${right.join(' or ')}`, note };
    return { text: format === 'who' ? `It was ${about.name}!` : `${about.name} said “${right[0]}”` };
  }

  base() {
    return {
      type: 'state',
      phase: this.phase,
      step: this.step,
      title: this.quiz.title,
      number: this.index + 1,
      total: this.questions.length,
      startsAt: this.startsAt ?? undefined,
      remaining: this.startsAt ? this.clock().left : ['intro', 'question'].includes(this.phase) ? Math.max(0, this.deadline - this.now()) : 0,
      question: this.publicQuestion(),
    };
  }

  hostView() {
    const card = (p) => ({
      id: p.id, name: p.name, avatar: p.avatar, phrase: p.phrase, connected: p.connected, team: p.team,
      score: p.score, rank: p.rank, prevRank: p.prevRank, streak: p.streak, gain: this.gains?.get(p.id) ?? 0,
      right: this.phase === 'end' ? p.stats.right : undefined,
      realName: this.phase === 'end' ? p.realName : undefined,
    });
    const players = this.phase === 'lobby' ? [...this.players.values()] : this.ranked();
    const base = this.base();
    // Only the big screen gets the picture: it is too large to send to a phone in one message.
    if (base.question && this.question.picture) base.question.picture = this.question.picture;
    if (this.question?.type === 'write' && ['judge', 'reveal'].includes(this.phase)) {
      base.question.written = this.written();
      base.question.expected = this.question.options.map((o) => o.text);
    }
    if (this.question?.type === 'scramble' && this.phase === 'reveal') base.question.written = this.written();
    return {
      ...base,
      players: players.map(card),
      teams: this.teams && (this.phase === 'lobby' ? this.teams : this.rankedTeams()).map((t) => ({
        ...t, best: this.members(t).slice(0, 3).map(({ name, avatar }) => ({ name, avatar })),
      })),
      ready: this.phase === 'lobby' ? this.timing.ready : undefined,
      hintButton: this.hasHint && this.timing.hint === 'button' && !this.hintsOpen,
      moves: this.movesAt && !this.scoresNext ? Math.max(0, this.movesAt - this.now()) : undefined,
      result: this.phase === 'board' ? this.result() : undefined,
      answered: this.answers.size,
      guessers: this.guessers().filter((p) => p.connected || this.answers.has(p.id)).length,
      last: this.index >= this.questions.length - 1,
      awards: this.phase === 'end' ? this.awards.map((a) => ({ ...a, winners: a.winners.map((w) => ({ ...w, avatar: this.face(w.avatar) })) })) : undefined,
    };
  }

  /** Which of the lists in cheers.js fits a player now. Nothing before the reveal, because it would give the answer away. */
  mood(p) {
    if (this.phase === 'board') {
      const x = this.teams?.[p.team] ?? p;
      const all = this.teams ? this.rankedTeams() : this.ranked();
      if (!x.score) return 'zero';
      if (x.rank === 1) return x.prevRank === 1 ? 'leader' : 'lead';
      if (all.length > 2 && x.rank === Math.max(...all.map((o) => o.rank))) return 'last';
      if (x.prevRank && x.rank !== x.prevRank) return x.rank < x.prevRank ? 'up' : 'down';
      return x.rank <= 3 ? 'podium' : 'steady';
    }
    if (this.phase !== 'reveal') return undefined;
    const q = this.question;
    const a = this.answers.get(p.id);
    const gain = this.gains.get(p.id);
    if (q.subject === p.id) return gain ? 'fooled' : 'known';
    if (!a) return 'slow';
    if (q.type === 'poll') return 'voted';
    if (!gain) return p.lost > 1 ? 'lost' : p.misses > 2 ? 'cold' : 'wrong';
    if (this.hinted.has(p.id)) return 'hinted';
    const used = a.ms / (q.seconds * 1000);
    if (used >= 1 - RUSH) return 'close';
    if (p.streak > 2) return 'streak';
    return used <= RUSH ? 'fast' : 'right';
  }

  playerView(p) {
    const a = this.answers.get(p.id);
    const team = this.teams?.[p.team];
    const place = ({ id, name, score, rank }) => ({ id, name, score, rank });
    return {
      ...this.base(),
      me: {
        id: p.id, name: p.name, avatar: p.avatar, phrase: p.phrase, score: p.score, rank: p.rank, streak: p.streak,
        choice: a ? a.choice : null,
        isSubject: !!this.question && this.question.subject === p.id,
        hint: this.hintFor(p),
        hinted: this.phase === 'reveal' && this.hinted.has(p.id),
        gain: this.phase === 'reveal' ? this.gains.get(p.id) ?? 0 : undefined,
        mood: this.mood(p),
      },
      players: this.players.size,
      team: team && { ...place(team), color: team.color },
      awards: this.phase === 'end' ? this.awards.filter((a) => a.winners.some((w) => w.id === p.id)).map(({ title, detail }) => ({ title, detail })) : undefined,
      // No ids here: with 100 players this list only just fits in one message.
      results: this.phase === 'end' ? this.ranked().map((o) => ({ name: o.name, realName: o.realName, score: o.score, rank: o.rank, me: o === p || undefined })) : undefined,
      teamResults: this.phase === 'end' && this.teams ? this.rankedTeams().map((t) => ({ ...place(t), me: t === team || undefined })) : undefined,
    };
  }
}
