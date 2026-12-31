import { avatarSVG, frameSVG } from './avatar.js';

/** Builds an element. Text always goes in as text, so names and answers can never become markup. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') node[k] = v;
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

/** The game's name as a picture. */
export const logo = () => h('img', { src: 'logo.svg', alt: 'It’s Quiz Time', class: 'logo', width: 764, height: 650 });

const photos = new Map(); // id -> data URL

/** Photos arrive separately from the screens that use them, so this also fills any frame already waiting for one. */
export function addPhoto(id, data) {
  photos.set(id, data);
  document.querySelectorAll('.avatar image').forEach((el) => el.dataset.photo === id && el.setAttribute('href', data));
}

/** Someone whose name is still a secret. The big screen puts a question mark on it. */
export function mystery() {
  const span = h('span', { class: 'avatar huge' });
  span.innerHTML = '<svg viewBox="0 0 100 106" aria-hidden="true"><path d="M50 8Q80 8 80 40 80 62 64 71V76Q92 80 94 106H6Q8 80 36 76V71Q20 62 20 40 20 8 50 8Z"/></svg>';
  return span;
}

/** `view` picks how much of a person to show. A photo has only one view. */
export function avatar(a, cls = '', view = 'bust') {
  const span = h('span', { class: `avatar ${cls} ${view === 'full' && !a.photo ? 'full' : ''}` });
  span.innerHTML = a.photo ? frameSVG(a) : avatarSVG(a, view); // Built only from validated numbers.
  if (a.photo) {
    const image = span.querySelector('image');
    image.dataset.photo = a.photo;
    if (photos.has(a.photo)) image.setAttribute('href', photos.get(a.photo));
  }
  return span;
}

/** The places of a scrambled word, one group for each word so that lines break between words. `place(n)` draws the nth empty one. */
export function wordRow(pattern, place, ...rest) {
  const words = [[]];
  let n = 0;
  for (const c of pattern) c === ' ' ? words.push([]) : words.at(-1).push(c === null ? place(n++) : h('span', { class: /[\p{L}\p{N}]/u.test(c) ? 'tile set' : 'tile sign' }, c));
  words.at(-1).push(...rest);
  return h('div', { class: 'word-row', dir: 'auto', style: `--longest:${Math.max(...words.map((w) => w.length))};--total:${pattern.length + rest.length}` }, words.map((w) => h('div', { class: 'word' }, w)));
}

const SHAPES = [
  '<circle cx="12" cy="12" r="9"/>',
  '<path d="M12 3 22 21H2Z"/>',
  '<rect x="4" y="4" width="16" height="16" rx="2"/>',
  '<path d="m12 2 3 7 7 .6-5.400 4.700L18.300 22 12 18l-6.300 4 1.700-7.700L2 9.600 9 9Z"/>',
];
export function shape(i) {
  const span = h('span', { class: 'shape' });
  span.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${SHAPES[i]}</svg>`;
  return span;
}

/** A player's real name, for the final scoreboard. Left out when it is the same as the screen name. */
export const realName = (p) => (p.realName !== p.name && p.realName) || '';

/** Milliseconds as minutes and seconds, such as 4:05. */
export const minutes = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const fmt = (n) => n.toLocaleString('en');
export const ordinal = (n) => {
  const tens = n % 100;
  return n + (tens > 10 && tens < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
};
