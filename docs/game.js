import { cleanAvatar, cleanPhoto } from './avatar.js';

export const randomInt = (max) => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * max);
const randomUUID = () => crypto.randomUUID();

export const INTRO_MS = 3500;
export const PEOPLE_SECONDS = 30;
export const MAX_PLAYERS = 100;
export const REACTIONS = ['👏', '😂', '🔥', '😱', '❤️', '🤔'];

const tidy = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const same = (v) => v.toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu, '') || v;

/** How blurred a question's picture is, from 1 to 0, with `left` ms to go. It is clear halfway through. Polls are not a race, so theirs starts clear. */
export const blurAt = (q, left) => (q.type === 'poll' ? 0 : Math.min(1, Math.max(0, left / (q.seconds * 500) - 1)));

export function shuffle(list, rand = randomInt) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Builds questions from what players wrote about themselves, spreading them over as many people as possible. */
export function peopleQuestions(players, prompts, rounds, rand = randomInt) {
  if (players.length < 2) return [];
  const pool = shuffle(
    players.flatMap((p) => prompts.map((prompt, i) => ({ p, prompt, i, answer: p.about[i] })).filter((e) => e.answer)),
    rand,
  );
  const timesUsed = new Map();
  const out = [];
  while (out.length < rounds && pool.length) {
    // Least-featured player first; the shuffle above settles ties.
    let best = 0;
    pool.forEach((e, k) => {
      if ((timesUsed.get(e.p.id) ?? 0) < (timesUsed.get(pool[best].p.id) ?? 0)) best = k;
    });
    const { p, prompt, i, answer } = pool.splice(best, 1)[0];
    // Someone who gave the same answer would be a second right option.
    const others = shuffle(players.filter((o) => o !== p && same(o.about[i] ?? '') !== same(answer)), rand);

    const wrongAnswers = [];
    for (const o of others) {
      const a = o.about[i];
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

    timesUsed.set(p.id, (timesUsed.get(p.id) ?? 0) + 1);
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

/** Players may ask for a hint halfway through a question. */
export const hintMs = (q) => q.seconds * 500;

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
  constructor(quiz, { onChange = () => {}, onReaction = () => {}, now = Date.now, rand = randomInt } = {}) {
    Object.assign(this, { quiz, onChange, onReaction, now, rand });
    this.players = new Map();
    this.photos = new Map(); // player id -> photo. An avatar only carries the id, because photos are large.
    this.phase = 'lobby';
    this.questions = [];
    this.index = -1;
    this.answers = new Map();
    this.clearHints();
  }

  // ---- surviving a reload ----

  snapshot() {
    const { phase, questions, index, deadline, opened, awards, hintsOpen, removed } = this;
    // Once the game starts `questions` holds everything, and pictures are too large to save twice.
    const quiz = phase === 'lobby' ? this.quiz : { ...this.quiz, questions: [] };
    return { quiz, phase, questions, index, deadline, opened, awards, hintsOpen, removed, hinted: [...this.hinted], players: [...this.players.values()], photos: [...this.photos], answers: [...this.answers], gains: [...(this.gains ?? [])] };
  }

  static restore({ players, photos, answers, gains, hinted = [], ...rest }, options) {
    const g = Object.assign(new Game(rest.quiz, options), rest);
    g.players = new Map(players.map((p) => [p.id, { ...p, connected: false }]));
    g.photos = new Map(photos);
    g.answers = new Map(answers);
    g.gains = new Map(gains);
    g.hinted = new Set(hinted);
    const left = Math.max(0, g.deadline - g.now());
    if (g.phase === 'intro') g.timer = setTimeout(() => g.openQuestion(), left);
    if (g.phase === 'question') g.timer = setTimeout(() => g.closeQuestion(), left);
    if (g.phase === 'question') g.waitForHints();
    return g;
  }

  // ---- people ----

  join({ name, avatar, photo, phrase, about }) {
    if (this.phase === 'end') throw new Error('This game has finished.');
    if (this.players.size >= MAX_PLAYERS) throw new Error('This game is full.');
    const clean = tidy(name, 16);
    if (!clean) throw new Error('Type your name first.');
    for (const p of this.players.values()) {
      if (p.name.toLocaleLowerCase() === clean.toLocaleLowerCase()) throw new Error('Someone here already uses that name.');
    }
    const player = {
      id: randomUUID().slice(0, 8),
      token: randomUUID(),
      name: clean,
      avatar: cleanAvatar(avatar),
      phrase: tidy(phrase, 40),
      about: this.quiz.prompts.map((_, i) => tidy(Array.isArray(about) ? about[i] : '', 50)),
      score: 0,
      streak: 0,
      connected: true,
      rank: 0,
      prevRank: 0,
      worstRank: 0,
      climb: 0,
      stats: { right: 0, peopleRight: 0, fooled: 0, reactions: 0, bestMs: null },
      lastReaction: 0,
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

  react(player, emoji) {
    if (!REACTIONS.includes(emoji) || this.now() - player.lastReaction < 250) return;
    player.lastReaction = this.now();
    player.stats.reactions++;
    this.onReaction(player, emoji);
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
    else if (this.phase === 'reveal') this.question.type === 'poll' ? this.nextQuestion() : this.showBoard();
    else if (this.phase === 'board') this.nextQuestion();
  }

  start() {
    if (!this.players.size) return;
    const extra = peopleQuestions([...this.players.values()], this.quiz.prompts, this.quiz.peopleRounds, this.rand);
    const questions = interleave(this.quiz.questions, extra);
    if (!questions.length) return;
    this.questions = questions;
    this.nextQuestion();
  }

  nextQuestion() {
    clearTimeout(this.timer);
    do this.index++;
    while (this.question?.subject && !this.players.has(this.question.subject));
    this.answers = new Map();
    this.gains = new Map();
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

  waitForHints() {
    if (this.hintsOpen || !canHint(this.question)) return;
    this.hintTimer = setTimeout(() => this.openHints(), Math.max(0, this.opened + hintMs(this.question) - this.now()));
  }

  openHints() {
    if (this.phase !== 'question' || this.hintsOpen || !canHint(this.question)) return;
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
    if (this.phase !== 'question' || p.id === this.question.subject || !canHint(this.question)) return undefined;
    if (this.hinted.has(p.id)) return { state: 'taken', text: this.question.hint, removed: this.removed };
    return { state: this.hintsOpen ? 'open' : 'waiting' };
  }

  answer(player, choice, step) {
    if (this.phase !== 'question' || step !== this.step) return;
    if (player.id === this.question.subject || this.answers.has(player.id)) return;
    if (!Number.isInteger(choice) || !this.question.options[choice]) return;
    if (this.hinted.has(player.id) && this.removed.includes(choice)) return;
    this.answers.set(player.id, { choice, ms: this.now() - this.opened });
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
    this.phase = 'reveal';
    if (this.question.type !== 'poll') this.scoreQuestion();
    this.changed();
  }

  scoreQuestion() {
    const q = this.question;
    let wrong = 0;
    for (const p of this.guessers()) {
      const a = this.answers.get(p.id);
      if (!a || !q.options[a.choice].correct) {
        if (a) wrong++;
        p.streak = 0;
        this.gains.set(p.id, 0);
        continue;
      }
      p.streak++;
      p.stats.right++;
      if (q.type === 'people') p.stats.peopleRight++;
      p.stats.bestMs = Math.min(p.stats.bestMs ?? Infinity, a.ms);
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
    this.rankPlayers();
  }

  addPoints(p, points) {
    p.score += points;
    this.gains.set(p.id, points);
  }

  ranked() {
    return [...this.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  rankPlayers() {
    let rank = 0;
    this.ranked().forEach((p, i, all) => {
      if (!i || p.score < all[i - 1].score) rank = i + 1;
      p.prevRank = p.rank;
      p.rank = rank;
      p.worstRank = Math.max(p.worstRank, rank);
      p.climb = Math.max(p.climb, p.worstRank - rank);
    });
  }

  showBoard() {
    this.phase = 'board';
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
      ['Best poker face', top((p) => p.stats.fooled), (v) => `Fooled ${v} colleague${s(v)}`],
      ['Knows everyone', top((p) => p.stats.peopleRight), (v) => `${v} right about people`],
      ['Biggest comeback', top((p) => p.climb), (v) => `Climbed ${v} place${s(v)}`],
      ['Loudest in the room', top((p) => p.stats.reactions), (v) => `${v} reaction${s(v)}`],
    ];
    // An award shared by half the room is not an award.
    return list
      .filter(([, t]) => t && t.winners.length <= 2)
      .map(([title, t, detail]) => ({ title, detail: detail(t.value), winners: t.winners.map(({ name, avatar }) => ({ name, avatar })) }));
  }

  changed() {
    this.onChange();
  }

  destroy() {
    clearTimeout(this.timer);
    clearTimeout(this.hintTimer);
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
    if (!q || !['intro', 'question', 'reveal'].includes(this.phase)) return null;
    const shown = this.phase === 'reveal';
    return {
      type: q.type,
      format: q.format,
      text: q.text,
      prompt: q.prompt,
      about: q.about && (q.format === 'what' || shown) ? { ...q.about, avatar: this.face(q.about.avatar) } : undefined,
      seconds: q.seconds,
      note: shown ? q.note : undefined,
      options:
        this.phase === 'intro'
          ? []
          : q.options.map((o, i) => ({
              text: o.text,
              avatar: this.face(o.avatar),
              correct: shown && q.type !== 'poll' ? o.correct : undefined,
              count: shown ? [...this.answers.values()].filter((a) => a.choice === i).length : undefined,
            })),
    };
  }

  base() {
    return {
      type: 'state',
      phase: this.phase,
      step: this.step,
      title: this.quiz.title,
      number: this.index + 1,
      total: this.questions.length,
      remaining: ['intro', 'question'].includes(this.phase) ? Math.max(0, this.deadline - this.now()) : 0,
      question: this.publicQuestion(),
    };
  }

  hostView() {
    const card = (p) => ({
      id: p.id, name: p.name, avatar: p.avatar, phrase: p.phrase, connected: p.connected,
      score: p.score, rank: p.rank, prevRank: p.prevRank, streak: p.streak, gain: this.gains?.get(p.id) ?? 0,
      right: this.phase === 'end' ? p.stats.right : undefined,
    });
    const players = this.phase === 'lobby' ? [...this.players.values()] : this.ranked();
    const base = this.base();
    // Only the big screen gets the picture: it is too large to send to a phone in one message.
    if (base.question && this.question.picture) base.question.picture = this.question.picture;
    return {
      ...base,
      players: players.map(card),
      answered: this.answers.size,
      guessers: this.guessers().filter((p) => p.connected || this.answers.has(p.id)).length,
      last: this.index >= this.questions.length - 1,
      awards: this.phase === 'end' ? this.awards.map((a) => ({ ...a, winners: a.winners.map((w) => ({ ...w, avatar: this.face(w.avatar) })) })) : undefined,
    };
  }

  playerView(p) {
    const a = this.answers.get(p.id);
    return {
      ...this.base(),
      me: {
        id: p.id, name: p.name, avatar: p.avatar, phrase: p.phrase, score: p.score, rank: p.rank, streak: p.streak,
        choice: a ? a.choice : null,
        isSubject: !!this.question && this.question.subject === p.id,
        hint: this.hintFor(p),
        hinted: this.phase === 'reveal' && this.hinted.has(p.id),
        gain: this.phase === 'reveal' ? this.gains.get(p.id) ?? 0 : undefined,
      },
      players: this.players.size,
      results: this.phase === 'end' ? this.ranked().map(({ id, name, score, rank }) => ({ id, name, score, rank })) : undefined,
    };
  }
}
