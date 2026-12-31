// Mixes up the letters of a word. Only the host's browser does this: phones get the mixed letters, never the word.

export const WORD_MAX = 24;
/** How hard a scrambled word is. The names are saved in quizzes and typed in sheets. */
export const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const EXTRAS = 2; // letters that do not belong, in a hard word
const COMMON = [...'AEIOURSTLNDMCPGBHFYWK'];

/** Letters as people see them, so a Thaana letter keeps its vowel. All capitals, or a capital would give away the start. */
const split = (word) => [...new Intl.Segmenter().segment(word.normalize('NFC').toLocaleUpperCase('en'))].map((s) => s.segment);
const isLetter = (c) => /[\p{L}\p{N}]/u.test(c);
const mixable = (letters) => new Set(letters).size > 1;

/** Whether a word has enough different letters to mix. */
export function canScramble(word) {
  const letters = split(word).filter(isLetter);
  return letters.length > 2 && mixable(letters);
}

/**
 * `pattern` has one entry for each place: null where a letter is missing, or what already stands there, such as a space.
 * `tiles` are the letters to put there. `solved` says which tile belongs in each empty place, so it is the answer.
 */
export function scramble(word, level, shuffle) {
  const places = split(word);
  const open = (keepEnds) => places.flatMap((c, i) => {
    const inWord = (at) => places[at] !== undefined && places[at] !== ' ';
    return isLetter(c) && !(keepEnds && (!inWord(i - 1) || !inWord(i + 1))) ? i : [];
  });
  let empty = open(level === 'easy');
  if (!mixable(empty.map((i) => places[i]))) empty = open(false); // Too short to keep both ends, such as BOOK.
  const letters = empty.map((i) => places[i]);

  let extra = [];
  if (level === 'hard') {
    const spare = letters.every((c) => /^[A-Z]$/.test(c)) ? COMMON.filter((c) => !places.includes(c)) : [];
    // Other alphabets get two of their own letters twice.
    extra = shuffle(spare.length >= EXTRAS ? spare : letters).slice(0, EXTRAS);
  }

  // The best of many tries, so as few letters as possible are already in their place.
  const right = (tiles) => letters.filter((c, i) => tiles[i] === c).length;
  let tiles = shuffle([...letters, ...extra]);
  for (let n = 0; n < 60 && right(tiles); n++) {
    const next = shuffle([...letters, ...extra]);
    if (right(next) < right(tiles)) tiles = next;
  }
  if (right(tiles) === letters.length) {
    const other = tiles.findIndex((c) => c !== tiles[0]);
    [tiles[0], tiles[other]] = [tiles[other], tiles[0]];
  }

  const used = new Set();
  const solved = letters.map((c) => {
    const at = tiles.findIndex((t, i) => t === c && !used.has(i));
    used.add(at);
    return at;
  });
  return { pattern: places.map((c, i) => (empty.includes(i) ? null : c)), tiles, solved };
}

/** The word a player made, or null unless every place has its own tile. */
export function spell({ pattern, tiles }, picks) {
  const places = pattern.filter((c) => c === null).length;
  if (!Array.isArray(picks) || picks.length !== places || new Set(picks).size !== places) return null;
  if (!picks.every((i) => Number.isInteger(i) && i >= 0 && i < tiles.length)) return null;
  let at = 0;
  return pattern.map((c) => c ?? tiles[picks[at++]]).join('');
}
