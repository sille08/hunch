// Quizzes as spreadsheets: reads .xlsx and .csv, writes .xlsx. No browser screens here, so Node can run and test it.
// An .xlsx file is a zip of XML files. Photos are separate files inside it, pinned to a row.

import { WORD_MAX, canScramble } from './scramble.js';
import { MAX_PROMPTS, PEOPLE_ROUNDS, POINTS_MAX, TRUE_FALSE, usualSeconds } from './quiz.js';

const COLUMNS = ['Number', 'Kind', 'Question', 'Answer A', 'Answer B', 'Answer C', 'Answer D', 'Correct', 'Seconds', 'Points', 'Hint', 'Fun fact', 'Picture'];
const WIDTHS = [9, 18, 50, 24, 24, 24, 24, 10, 10, 10, 40, 40, 20];
const OTHER_NAMES = { type: 'kind', 'correct answer': 'correct', time: 'seconds', note: 'fun fact', photo: 'picture' };
const LETTERS = 'ABCD';
const TRUE_FALSE_KIND = /^(true ?(or|\/|&|and)? ?false|t ?\/ ?f)\??$/;
const POLL_KIND = /^(poll|no (wrong|right) answers?)$/;
const WRITE_KIND = /^(write|(writing|written)( (question|answer))?)$/;
const SCRAMBLE_KIND = /^(scrambled?|unscramble)( ?words?)?([ ,:(-]+(easy|medium|hard)\)?)?$/;
const MAX_QUESTIONS = 60;
const HELP = [
  'How to use this sheet',
  '',
  'Questions tab: one question in each row. The order in the sheet is the order in the game.',
  'Kind: type No wrong answer for a question where every answer is fine, True or false for a statement to judge, Writing question to let players type their own answer, or Scrambled word for letters to put in order. Any other word is only a label for you.',
  'True or false: leave Answer A to Answer D empty, and type True or False under Correct.',
  'Writing question: you decide in the game which answers are right. Answer A to Answer D can hold answers that start out marked right, or stay empty. Leave Correct empty.',
  `Scrambled word: type the word under Answer A, up to ${WORD_MAX} characters, and leave the other answers and Correct empty. The game mixes its letters. Question can hold a clue, or stay empty. For the level, type Scrambled word, easy or Scrambled word, hard under Kind. Without one it is medium.`,
  'Question: up to 160 characters.',
  'Answer A to Answer D: up to 80 characters each. Leave C and D empty if you need only two answers.',
  'Correct: the letter of the right answer. For more than one, type A, C.',
  'Seconds: time to answer, from 5 to 120. Empty means 30, or 20 for a question with no wrong answer.',
  `Points: only for a question with no wrong answer. Everyone who answers in time gets them, from 0 to ${POINTS_MAX}. Empty means no points.`,
  'Hint: up to 120 characters. Players can ask for it halfway through the time, for half the points. If empty, the hint takes away wrong answers instead.',
  'Fun fact: shown after the answer, up to 200 characters. You can leave it empty.',
  'Picture: insert a photo and place it inside the row of its question. Links do not work. It starts blurred and is fully clear when the time runs out. In a question with no wrong answer it is clear from the start.',
  '',
  `Quiz tab: the title, and up to ${MAX_PROMPTS} of your own questions about the players. Each player gets a different one when they join. If yours run out, the game uses its own.`,
  '',
  'When you finish, save the file as .xlsx, open the host page and press Upload sheet.',
  'A sheet with the same title as a quiz you already have replaces that quiz.',
];

const plain = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const key = (v) => plain(v).toLowerCase();

// ---- zip ----

const utf8 = new TextEncoder();
const fromUtf8 = (bytes) => new TextDecoder().decode(bytes);

async function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('No zip directory');
  const files = new Map();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const start = view.getUint32(at + 42, true);
    const name = fromUtf8(bytes.subarray(at + 46, at + 46 + nameLength));
    const data = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
    files.set(name.toLowerCase(), { method, data: bytes.subarray(data, data + size) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return async (name) => {
    const file = files.get(name.toLowerCase());
    if (!file) return null;
    if (file.method === 0) return file.data;
    const stream = new Blob([file.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  };
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function zip(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  const header = (length, fields) => {
    const view = new DataView(new ArrayBuffer(length));
    for (const [at, size, value] of fields) size === 2 ? view.setUint16(at, value, true) : view.setUint32(at, value, true);
    return new Uint8Array(view.buffer);
  };
  for (const [path, content] of files) {
    const name = utf8.encode(path);
    const data = typeof content === 'string' ? utf8.encode(content) : content;
    let crc = -1;
    for (const b of data) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8);
    crc = ~crc >>> 0;
    // 0x5c21 is 1 January 2026. The files are not compressed: the text is small and photos already are.
    const shared = (at) => [[at, 2, 20], [at + 8, 2, 0x5c21], [at + 10, 4, crc], [at + 14, 4, data.length], [at + 18, 4, data.length], [at + 22, 2, name.length]];
    parts.push(header(30, [[0, 4, 0x04034b50], ...shared(4)]), name, data);
    directory.push(header(46, [[0, 4, 0x02014b50], [4, 2, 20], ...shared(6), [42, 4, offset]]), name);
    offset += 30 + name.length + data.length;
  }
  const size = directory.reduce((sum, d) => sum + d.length, 0);
  parts.push(...directory, header(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, size], [16, 4, offset]]));
  const out = new Uint8Array(offset + size + 22);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// ---- xml ----

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (all, e) => {
  if (e[0] !== '#') return ENTITIES[e] ?? all;
  const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : '';
});
const encode = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const local = (name) => name.slice(name.indexOf(':') + 1);

/** A small XML reader, because Node has none. Name prefixes are dropped: apps choose them freely. */
function parseXml(source) {
  const root = { name: '', attrs: {}, children: [], text: '' };
  const stack = [root];
  const token = /<!--[^]*?-->|<!\[CDATA\[([^]*?)\]\]>|<[?!][^>]*>|<\/[^>]+>|<([^\s/>]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g;
  for (const [all, cdata, name, attrs, closed, text] of source.matchAll(token)) {
    const top = stack.at(-1);
    if (name) {
      const node = { name: local(name), attrs: {}, children: [], text: '' };
      for (const [, k, a, b] of attrs.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) node.attrs[local(k)] = decode(a ?? b);
      top.children.push(node);
      if (!closed) stack.push(node);
    } else if (all.startsWith('</')) stack.length > 1 && stack.pop();
    else if (cdata !== undefined) top.text += cdata;
    else if (text) top.text += decode(text);
  }
  return root;
}

const child = (node, name) => node?.children.find((c) => c.name === name);
const within = (node, name) => (node?.children ?? []).flatMap((c) => (c.name === name ? [c] : within(c, name)));
/** The words of a string, without the pronunciation hints some languages add. */
const words = (node) => node.children.map((c) => (c.name === 't' ? c.text : c.name === 'r' ? words(c) : '')).join('');

// ---- reading .xlsx ----

const NOT_A_SHEET = 'That file could not be read. Save it as an Excel workbook (.xlsx) and upload it again.';
const TYPES = { png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };

/** Reads every tab as { name, rows: Map(row number -> cell texts), pictures: Map(row number -> photos) }. */
async function readXlsx(bytes) {
  const open = await unzip(bytes);
  const xml = async (path) => {
    const data = await open(path);
    return data && parseXml(fromUtf8(data));
  };
  const links = async (path) => {
    const folder = path.slice(0, path.lastIndexOf('/') + 1);
    const rels = await xml(`${folder}_rels/${path.slice(folder.length)}.rels`);
    return new Map(within(rels, 'Relationship').map(({ attrs }) => [attrs.Id, new URL(attrs.Target, `zip:/${folder}`).pathname.slice(1)]));
  };
  const picture = async (path) => {
    const data = path && (await open(decodeURIComponent(path)));
    return data ? new Blob([data], { type: TYPES[path.split('.').pop().toLowerCase()] ?? 'image/jpeg' }) : null;
  };

  const book = await xml('xl/workbook.xml');
  if (!book) throw new Error(NOT_A_SHEET);
  const bookLinks = await links('xl/workbook.xml');
  const strings = within(await xml('xl/sharedStrings.xml'), 'si').map(words);
  const styles = await xml('xl/styles.xml');
  const formats = new Map(within(styles, 'numFmt').map(({ attrs }) => [attrs.numFmtId, attrs.formatCode]));
  const styleFormats = within(within(styles, 'cellXfs')[0], 'xf').map(({ attrs }) => attrs.numFmtId);

  const cellText = (cell) => {
    const { t, s } = cell.attrs;
    const v = child(cell, 'v')?.text ?? '';
    if (t === 's') return strings[v] ?? '';
    if (t === 'inlineStr') return child(cell, 'is') ? words(child(cell, 'is')) : '';
    if (t === 'b') return v === '1' ? 'True' : 'False';
    if (t === 'e') return '';
    if (t === 'str' || v === '') return v;
    const n = Number(Number(v).toPrecision(15));
    const id = Number(styleFormats[s] ?? 0);
    const format = (formats.get(String(id)) ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
    if (id === 9 || id === 10 || format.includes('%')) return `${Number((n * 100).toPrecision(15))}%`;
    // Excel turns 14:00 or 5/11 into a date and forgets what was typed, so ask rather than guess.
    if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (!/general/i.test(format) && /[dmyhs]/i.test(format))) return { date: true };
    return String(n);
  };

  /** Photos put "in a cell" are found through a chain of numbered lists. */
  const inCell = async (cell) => {
    const nth = (nodes, n) => nodes[Number(n)];
    const meta = await xml('xl/metadata.xml');
    const block = nth(within(child(child(meta, 'metadata'), 'valueMetadata'), 'bk'), cell.attrs.vm - 1);
    const future = within(meta, 'futureMetadata').find((f) => f.attrs.name === 'XLRICHVALUE');
    const rich = within(nth(within(future, 'bk'), within(block, 'rc')[0]?.attrs.v), 'rvb')[0]?.attrs.i;
    const value = within(nth(within(await xml('xl/richData/rdrichvalue.xml'), 'rv'), rich), 'v')[0]?.text;
    const rel = nth(within(await xml('xl/richData/richValueRel.xml'), 'rel'), value)?.attrs.id;
    return rel ? picture((await links('xl/richData/richValueRel.xml')).get(rel)) : null;
  };

  const tabs = [];
  for (const { attrs } of within(book, 'sheet')) {
    const path = bookLinks.get(attrs.id);
    const sheet = path && (await xml(path));
    if (!sheet) continue;
    const rows = new Map();
    const heights = new Map();
    const pictures = new Map();
    const addPicture = (row, blob) => blob && pictures.set(row, [...(pictures.get(row) ?? []), blob]);
    let r = 0;
    for (const row of within(sheet, 'row')) {
      r = Number(row.attrs.r) || r + 1;
      if (row.attrs.ht) heights.set(r, Number(row.attrs.ht));
      const cells = [];
      let c = -1;
      for (const cell of row.children.filter((n) => n.name === 'c')) {
        const letters = cell.attrs.r?.match(/^[A-Z]+/)?.[0];
        c = letters ? [...letters].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : c + 1;
        cells[c] = cellText(cell);
        if (cell.attrs.vm) addPicture(r, await inCell(cell));
      }
      rows.set(r, cells);
    }
    const drawing = child(child(sheet, 'worksheet'), 'drawing');
    const drawingPath = drawing && (await links(path)).get(drawing.attrs.id);
    if (drawingPath) {
      const media = await links(drawingPath);
      const usual = Number(within(sheet, 'sheetFormatPr')[0]?.attrs.defaultRowHeight) || 15;
      const drawn = await xml(drawingPath);
      for (const anchor of [...within(drawn, 'oneCellAnchor'), ...within(drawn, 'twoCellAnchor')]) {
        const from = child(anchor, 'from');
        const blip = within(anchor, 'blip')[0];
        if (!from || !blip) continue;
        const row = Number(child(from, 'row').text) + 1;
        // A photo that starts at the very bottom of a row was meant for the next one. 12700 units make a point.
        const low = Number(child(from, 'rowOff')?.text) / 12700 > (heights.get(row) ?? usual) * 0.6;
        addPicture(low ? row + 1 : row, await picture(media.get(blip.attrs.embed)));
      }
    }
    tabs.push({ name: attrs.name, rows, pictures });
  }
  return tabs;
}

// ---- reading .csv ----

function readCsv(bytes, name) {
  let source;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    source = new TextDecoder('windows-1252').decode(bytes); // What Excel saves unless told otherwise.
  }
  const first = source.split('\n', 1)[0];
  const comma = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = new Map();
  let cells = [];
  let cell = '';
  let quoted = false;
  const endCell = () => (cells.push(cell), (cell = ''));
  const endRow = () => (endCell(), rows.set(rows.size + 1, cells), (cells = []));
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === comma) endCell();
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  if (cell || cells.length) endRow();
  return [{ name, rows, pictures: new Map() }];
}

// ---- from tabs to a quiz ----

function findQuestions(tabs) {
  for (const tab of tabs) {
    for (const [row, cells] of [...tab.rows].slice(0, 10)) {
      const at = {};
      [...cells].forEach((c, i) => {
        const name = OTHER_NAMES[key(c)] ?? key(c);
        at[name] ??= i;
      });
      if ('question' in at && 'answer a' in at && 'answer b' in at) return { tab, headerRow: row, at };
    }
  }
  throw new Error('That sheet has no question columns. The first row needs these headings: Question, Answer A, Answer B, Answer C, Answer D and Correct.');
}

function readSettings(tabs, fileName) {
  const tab = tabs.find((t) => key(t.name) === 'quiz');
  const values = new Map([...(tab?.rows.values() ?? [])].map(([label, value]) => [key(label), plain(value?.date ? '' : value)]));
  const prompts = Array.from({ length: MAX_PROMPTS }, (_, i) => values.get(`player prompt ${i + 1}`)).filter(Boolean);
  const fromFile = plain(fileName.replace(/\.[^.]*$/, '').replace(/\s*\(\d+\)$/, '').replace(/[_-]+/g, ' '));
  return { title: values.get('title') || fromFile || 'My quiz', prompts, peopleRounds: values.get('questions about players') || PEOPLE_ROUNDS };
}

/** Which answers are right: letters such as "A" or "A, C", or the answer itself. Null means it could not tell. */
function rightAnswers(correct, answers) {
  const letters = correct.toUpperCase().split(/[\s,;/&+.]+|\bAND\b/).filter(Boolean);
  if (letters.length && letters.every((l) => l.length === 1 && LETTERS.includes(l))) {
    const picks = letters.map((l) => LETTERS.indexOf(l));
    return picks.every((i) => answers[i]) ? picks : null;
  }
  const same = answers.findIndex((a) => a && key(a) === key(correct));
  return same < 0 ? null : [same];
}

/**
 * Turns an uploaded file into a quiz. A question's `picture` is still the photo's own file here.
 * Throws one error that lists what to fix, by row number, so nothing is dropped quietly.
 */
export async function readSheet(bytes, fileName = '') {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip && bytes.includes(0)) throw new Error(NOT_A_SHEET);
  let tabs;
  try {
    tabs = isZip ? await readXlsx(bytes) : readCsv(bytes, fileName);
  } catch {
    throw new Error(NOT_A_SHEET);
  }
  const { tab, headerRow, at } = findQuestions(tabs);
  const problems = [];
  const questions = [];
  const used = new Set();

  for (const [row, cells] of tab.rows) {
    if (row <= headerRow) continue;
    const say = (what) => problems.push(`Row ${row} ${what}`);
    const get = (name) => {
      const value = cells[at[name]];
      if (!value?.date) return plain(value);
      say(`has a date or time under ${COLUMNS.find((c) => key(c) === name)}. Type an apostrophe before it, like '14:00.`);
      return '?';
    };
    const text = get('question');
    let answers = [...LETTERS].map((l) => get(`answer ${l.toLowerCase()}`));
    if (!text && !answers.some(Boolean)) continue;
    used.add(row);
    const kind = key(get('kind'));
    const scrambled = kind.match(SCRAMBLE_KIND);
    const type = POLL_KIND.test(kind) ? 'poll' : TRUE_FALSE_KIND.test(kind) ? 'truefalse' : WRITE_KIND.test(kind) ? 'write' : /^(un)?scrambl/.test(kind) ? 'scramble' : 'quiz';
    if (type === 'truefalse') {
      const typed = answers.filter(Boolean).map(key).sort().join();
      if (!typed) answers = [...TRUE_FALSE, '', ''];
      else if (typed === 'false,true') answers = answers.map((a) => TRUE_FALSE.find((t) => key(t) === key(a)) ?? '');
      else {
        say('is a true or false question with other answers. Clear its answers, or change its Kind.');
        continue;
      }
    }
    if (type === 'scramble' && !scrambled) say(`has “${kind.slice(0, 40)}” under Kind. Type Scrambled word, easy, or medium or hard in place of easy.`);
    const note = get('fun fact');
    const hint = get('hint');
    const seconds = get('seconds');
    const points = get('points');
    const correct = get('correct');
    const photos = tab.pictures.get(row) ?? [];

    if (!text && type !== 'scramble') say('has answers but no question.');
    if (text.length > 160) say(`has a question of ${text.length} characters. The most is 160.`);
    answers.forEach((a, i) => a.length > 80 && say(`has ${a.length} characters in Answer ${LETTERS[i]}. The most is 80.`));
    if (note.length > 200) say(`has a fun fact of ${note.length} characters. The most is 200.`);
    if (type === 'scramble') {
      if (!answers[0] || answers.slice(1).some(Boolean)) say('is a scrambled word, so it needs the word under Answer A and nothing under the other answers.');
      else if (answers[0].length > WORD_MAX) say(`has a word of ${answers[0].length} characters to scramble. The most is ${WORD_MAX}.`);
      else if (!canScramble(answers[0])) say('needs a word with at least three letters that are not all the same.');
      if (correct) say('is a scrambled word, so its word is always the right answer. Clear its Correct.');
    } else if (type !== 'write' && answers.filter(Boolean).length < 2) say('needs at least two answers.');
    if (seconds && !(Number(seconds) >= 5 && Number(seconds) <= 120)) say('needs a number from 5 to 120 under Seconds.');
    if (hint.length > 120) say(`has a hint of ${hint.length} characters. The most is 120.`);
    if (hint && type === 'poll') say('has no wrong answer, so it cannot have a hint. Clear its Hint.');
    if (points && type !== 'poll') say('has Points, which are only for a question with no wrong answer. Clear them, or type No wrong answer under Kind.');
    else if (points && !(Number.isInteger(Number(points)) && Number(points) >= 0 && Number(points) <= POINTS_MAX)) say(`needs a whole number from 0 to ${POINTS_MAX} under Points.`);
    if (photos.length > 1) say('has more than one picture. Keep one.');
    if (type === 'write' && correct) say('is a writing question, so every answer in it counts as right. Clear its Correct, or change its Kind.');
    const right = type === 'poll' ? [] : ['write', 'scramble'].includes(type) ? [0, 1, 2, 3] : rightAnswers(correct, answers);
    if (type === 'truefalse' && right?.length > 1) say('cannot be both true and false. Type True or False under Correct.');
    if (!right) say(type === 'truefalse' ? 'needs True or False under Correct.' : correct ? `says the correct answer is “${correct.slice(0, 40)}”, which is not one of its answers. Type A, B, C or D.` : 'has no correct answer. Type A, B, C or D under Correct.');
    questions.push({
      type, text, note,
      seconds: Number(seconds) || usualSeconds(type),
      options: answers.map((a, i) => ({ text: a, correct: !!right?.includes(i) })).filter((o) => o.text),
      ...(type === 'scramble' && { level: scrambled?.[4] ?? 'medium' }),
      ...(hint && { hint }),
      ...(Number(points) && { points: Number(points) }),
      ...(photos[0] && { picture: photos[0] }),
    });
  }
  for (const row of tab.pictures.keys()) {
    if (row > headerRow && !used.has(row)) problems.push(`Row ${row} has a picture but no question. Move the picture into its question's row.`);
  }
  if (questions.length > MAX_QUESTIONS) problems.unshift(`The sheet has ${questions.length} questions. The most is ${MAX_QUESTIONS}.`);
  if (problems.length) {
    const more = problems.length - 5;
    throw new Error(['Fix these in the sheet, then upload it again:', ...problems.slice(0, 5), ...(more > 0 ? [`And ${more} more.`] : [])].join('\n'));
  }
  return { ...readSettings(tabs, fileName), questions };
}

// ---- writing .xlsx ----

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels = (list) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${target}"/>`).join('')}</Relationships>`;

// Positions in cellXfs below. Text cells are marked as text, so typing 14:00 or 5/11 stays as typed.
const [NUMBER, TEXT, HEADING] = [0, 1, 2];
const STYLES = `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3B0A24"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const cell = (ref, value, style) => {
  if (value === '' || value === undefined || value === null) return `<c r="${ref}" s="${style}"/>`;
  if (typeof value === 'number') return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${encode(value)}</t></is></c>`;
};
/** `rows` holds [cells, height]. A cell is [value, style]. */
const sheetXml = (rows, widths, { freeze, drawing } = {}) =>
  `${HEAD}<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetViews><sheetView workbookViewId="0">${freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map(([cells, height], r) => `<row r="${r + 1}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells.map(([value, style], c) => cell(`${String.fromCharCode(65 + c)}${r + 1}`, value, style)).join('')}</row>`).join('')}</sheetData>${drawing ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;

/** Width and height, from the JPEG's own frame header. */
function jpegSize(bytes) {
  for (let i = 2; i + 8 < bytes.length; i += 2 + bytes[i + 2] * 256 + bytes[i + 3]) {
    if (bytes[i] !== 0xff) break;
    if (bytes[i + 1] >= 0xc0 && bytes[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(bytes[i + 1])) return [bytes[i + 7] * 256 + bytes[i + 8], bytes[i + 5] * 256 + bytes[i + 6]];
  }
  return [1, 1];
}

/** The bytes of an .xlsx for a quiz. A question may carry a `kind` label to show in place of "MCQ question". */
export function writeSheet({ title, questions, prompts = [], peopleRounds }) {
  const pictures = [];
  const rows = [[COLUMNS.map((c) => [c, HEADING]), 24]];
  questions.forEach((q, i) => {
    const right = q.options.flatMap((o, k) => (o.correct ? (q.type === 'truefalse' ? o.text : LETTERS[k]) : [])).join(', ');
    // Every row gets a set height. Left to choose, some apps resize rows after placing the photos, which moves photos to the wrong question.
    const lines = Math.max(...[[q.text, 2], [q.hint, COLUMNS.indexOf('Hint')], [q.note, COLUMNS.indexOf('Fun fact')], ...q.options.map((o, k) => [o.text, 3 + k])].map(([t, c]) => Math.ceil(((t ?? '').length * 1.2) / WIDTHS[c]) || 1));
    if (q.picture) pictures.push({ row: i + 1, data: Uint8Array.from(atob(q.picture.split(',')[1]), (c) => c.charCodeAt(0)) });
    rows.push([[
      [i + 1, NUMBER], [q.type === 'poll' ? 'No wrong answer' : q.type === 'truefalse' ? 'True or false' : q.type === 'write' ? 'Writing question' : q.type === 'scramble' ? `Scrambled word, ${q.level}` : q.kind || 'MCQ question', TEXT], [q.text, TEXT],
      ...[0, 1, 2, 3].map((k) => [q.options[k]?.text, TEXT]),
      [['poll', 'write', 'scramble'].includes(q.type) ? '' : right, TEXT], [q.seconds, NUMBER], [q.points, NUMBER], [q.hint, TEXT], [q.note, TEXT], ['', TEXT],
    ], Math.max(q.picture ? 96 : 0, 15 * lines)]);
  });
  // Empty rows for new questions, already marked as text.
  while (rows.length <= MAX_QUESTIONS) rows.push([COLUMNS.map((c) => ['', ['Number', 'Seconds', 'Points'].includes(c) ? NUMBER : TEXT])]);

  const settings = [['Title', title], ['Questions about players', peopleRounds || PEOPLE_ROUNDS], ...Array.from({ length: MAX_PROMPTS }, (_, i) => [`Player prompt ${i + 1}`, prompts[i]])]
    .map(([label, value]) => [[[label, HEADING], [value, typeof value === 'number' ? NUMBER : TEXT]]]);
  const help = HELP.map((line, i) => [[[line, i ? TEXT : HEADING]]]);

  const anchor = ({ row, data }, i) => {
    const [w, h] = jpegSize(data);
    const scale = Math.min(135 / w, 116 / h);
    const size = `cx="${Math.round(w * scale * 9525)}" cy="${Math.round(h * scale * 9525)}"`;
    return `<xdr:oneCellAnchor><xdr:from><xdr:col>${COLUMNS.indexOf('Picture')}</xdr:col><xdr:colOff>38100</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from><xdr:ext ${size}/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Picture ${row}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
  };
  const tabs = ['Questions', 'Quiz', 'Help'];
  const type = 'application/vnd.openxmlformats-officedocument';
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="${type}.spreadsheetml.sheet.main+xml"/>${tabs.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="${type}.spreadsheetml.styles+xml"/>${pictures.length ? `<Override PartName="/xl/drawings/drawing1.xml" ContentType="${type}.drawing+xml"/>` : ''}</Types>`],
    ['_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${tabs.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', rels([...tabs.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']])],
    ['xl/styles.xml', STYLES],
    ['xl/worksheets/sheet1.xml', sheetXml(rows, WIDTHS, { freeze: true, drawing: pictures.length })],
    ['xl/worksheets/sheet2.xml', sheetXml(settings, [26, 60])],
    ['xl/worksheets/sheet3.xml', sheetXml(help, [100])],
    ...(pictures.length ? [
      ['xl/worksheets/_rels/sheet1.xml.rels', rels([['drawing', '../drawings/drawing1.xml']])],
      ['xl/drawings/drawing1.xml', `${HEAD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}">${pictures.map(anchor).join('')}</xdr:wsDr>`],
      ['xl/drawings/_rels/drawing1.xml.rels', rels(pictures.map((_, i) => ['image', `../media/image${i + 1}.jpeg`]))],
      ...pictures.map(({ data }, i) => [`xl/media/image${i + 1}.jpeg`, data]),
    ] : []),
  ]);
}
