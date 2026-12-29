// The colors and background photo of a page. The host's theme is for the big screen, and each player's is for their own phone.
// Phones start with the host's color. Photos stay in the browser that chose them.
import { cleanPhoto } from './avatar.js';
import { shrinkBackground } from './photo.js';
import { h } from './shared.js';

export const THEMES = {
  pink: { label: 'Pink', page: '#ffb3cf', accent: '#d92f1c' },
  sunset: { label: 'Sunset', page: '#ffc59a', accent: '#b0360c' },
  sand: { label: 'Sand', page: '#f0dfb8', accent: '#8a4b12' },
  lagoon: { label: 'Lagoon', page: '#a3e6da', accent: '#0a6b66' },
  ocean: { label: 'Ocean', page: '#a5dcf5', accent: '#0b5fa8' },
  lavender: { label: 'Lavender', page: '#d3c2ff', accent: '#6b2fb3' },
  silver: { label: 'Silver', page: '#dcdfe6', accent: '#3a4256' },
  night: { label: 'Night', page: '#1b1440', accent: '#ffc21a' },
};
/** Browser storage is about 5 MB and quizzes need most of it. */
export const BACKGROUND_MAX = 350_000;
/** How much of the page color covers a photo, so that white text is readable over any picture. */
export const VEIL = 0.62;

const INK = '#3b0a24';
const WHITE = '#ffffff';
const BLACK = '#000000';
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `share` of the second color in the first. */
export const mix = (a, b, share) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * share).toString(16).padStart(2, '0')).join('')}`;
const light = (hex) => rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export function contrast(a, b) {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
const readable = (back) => [INK, WHITE, BLACK].find((c) => contrast(back, c) >= 4.5);

/** A theme's name, a color like #12ab34, or null. */
export const cleanColor = (v) => (typeof v === 'string' && (Object.hasOwn(THEMES, v) || /^#[0-9a-f]{6}$/.test(v)) ? v : null);

/** Every color a page needs. Any color can be picked, so the rest are worked out to stay readable on it. */
export function palette(color, photo = false) {
  const { page, accent: fixed } = THEMES[color] ?? { page: color };
  const dark = readable(page) === WHITE;
  let accent = fixed ?? page;
  // The buttons must stand out from the page, and their text from them.
  for (let i = 0; !fixed && i < 40 && (contrast(accent, dark ? INK : WHITE) < 4.5 || contrast(accent, page) < 2); i++) accent = mix(accent, dark ? WHITE : BLACK, 0.08);
  const back = photo ? mix(dark ? page : accent, BLACK, 0.8) : page;
  const text = readable(back);
  return {
    page: back,
    pale: mix(page, WHITE, dark ? 0.85 : 0.63),
    accent,
    'accent-text': readable(accent) === WHITE || contrast(accent, WHITE) >= 4.5 ? WHITE : INK,
    logo: photo ? WHITE : accent,
    text,
    ring: text,
    flip: text === WHITE ? back : WHITE,
    problem: ['#9c1408', '#ffc9c0'].find((c) => contrast(back, c) >= 4.5) ?? text,
    focus: text === WHITE ? '#ffc21a' : '#2b4fe0',
  };
}

const KEYS = { host: 'hunch-theme-host', player: 'hunch-theme-player' };
const current = {}; // host or player -> theme, kept here too in case the browser will not save it
let hostColor = null; // what a phone was told

export function loadTheme(who) {
  if (current[who]) return current[who];
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEYS[who]));
  } catch {
    // Starts again with the usual colors.
  }
  return (current[who] = { color: cleanColor(saved?.color), photo: cleanPhoto(saved?.photo, BACKGROUND_MAX) });
}

function saveTheme(who) {
  try {
    localStorage.setItem(KEYS[who], JSON.stringify(current[who]));
    return true;
  } catch {
    return false;
  }
}

export function applyTheme(who) {
  const { color, photo } = loadTheme(who);
  const colors = palette(color ?? hostColor ?? 'pink', !!photo);
  for (const [name, value] of Object.entries(colors)) document.documentElement.style.setProperty(`--${name}`, value);
  document.querySelector('meta[name=theme-color]').content = colors.page;
  let backdrop = document.getElementById('backdrop');
  if (!backdrop) document.body.prepend((backdrop = h('div', { id: 'backdrop', style: `--veil:${VEIL}` })));
  backdrop.hidden = !photo;
  backdrop.style.backgroundImage = photo ? `url(${photo})` : '';
}

/** The host's color, which a phone uses until its player picks one. */
export function followHost(color) {
  hostColor = cleanColor(color);
  applyTheme('player');
}

/** Opens over any screen, so nobody has to leave the game to change it. */
export function themeButton(who, onChange = () => {}) {
  return h('button', { type: 'button', class: 'quiet', onclick: () => openThemes(who, onChange) }, 'Theme');
}

export const closeThemes = () => document.getElementById('themes')?.close();

function openThemes(who, onChange) {
  closeThemes();
  const theme = loadTheme(who);
  const problem = h('p', { class: 'problem', role: 'alert' });
  const swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' });
  const photoRow = h('div', { class: 'row' });
  const change = (next) => {
    Object.assign(theme, next);
    applyTheme(who);
    problem.textContent = saveTheme(who) ? '' : 'This browser could not save the theme, so it will be gone after a reload.';
    draw();
    onChange();
  };
  const own = h('input', {
    type: 'color', id: 'own-color',
    oninput: () => ((theme.color = own.value), applyTheme(who)),
    onchange: () => change({ color: own.value }),
  });
  const file = h('input', {
    type: 'file', id: 'theme-photo', accept: 'image/*', hidden: true,
    async onchange() {
      const picked = file.files[0];
      if (!picked) return;
      try {
        change({ photo: await shrinkBackground(picked, BACKGROUND_MAX) });
      } catch (e) {
        problem.textContent = e.message;
      }
      file.value = '';
    },
  });
  const swatch = (value, label, page) => h('button', { type: 'button', 'aria-pressed': String(theme.color === value), onclick: () => change({ color: value }) },
    h('i', { style: `background:${page}` }), label);
  function draw() {
    const focused = [...swatches.children].indexOf(document.activeElement);
    const start = who === 'player' ? [swatch(null, 'Same as host', palette(hostColor ?? 'pink').page)] : [];
    swatches.replaceChildren(...start, ...Object.entries(THEMES).map(([key, t]) => swatch(key, t.label, t.page)));
    if (who === 'host' && !theme.color) swatches.children[0].setAttribute('aria-pressed', 'true');
    swatches.children[focused]?.focus();
    own.value = theme.color?.startsWith('#') ? theme.color : palette(theme.color ?? hostColor ?? 'pink').page;
    photoRow.replaceChildren(
      h('button', { type: 'button', class: 'small filled', onclick: () => file.click() }, theme.photo ? 'Change photo' : 'Upload a photo'),
      theme.photo ? h('button', { type: 'button', class: 'small quiet', onclick: () => change({ photo: null }) }, 'Remove photo') : '');
  }
  draw();
  const dialog = h('dialog', { id: 'themes', 'aria-labelledby': 'themes-title', onclose: () => dialog.remove(), onclick: (e) => e.target === dialog && dialog.close() },
    h('div', {},
      h('h2', { id: 'themes-title' }, 'Theme'),
      h('p', {}, who === 'host' ? 'For this screen. Phones start with your colour, and players can pick their own.' : 'Only your phone changes.'),
      swatches,
      h('label', { class: 'own' }, own, 'Any other colour'),
      h('h2', {}, 'Background photo'),
      h('p', {}, who === 'host' ? 'Shown behind the game on this screen. It is not sent to phones.' : 'Only you see it.'),
      photoRow, file, problem,
      h('button', { type: 'button', class: 'go', onclick: () => dialog.close() }, 'Done')));
  document.body.append(dialog);
  dialog.showModal();
  swatches.querySelector('[aria-pressed=true]')?.focus();
}
