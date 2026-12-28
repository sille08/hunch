import { avatarSVG } from './avatar.js';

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

export function avatar(a, cls = '') {
  const span = h('span', { class: `avatar ${cls}` });
  span.innerHTML = avatarSVG(a); // Built only from validated numbers.
  return span;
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

export const fmt = (n) => n.toLocaleString('en');
export const ordinal = (n) => {
  const tens = n % 100;
  return n + (tens > 10 && tens < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
};
