// Players are a few small numbers, drawn as SVG: a person (people.js) or a creature. The game uses cleanAvatar, so nothing
// else can get into the markup.
import { PEOPLE_PARTS, personSVG, randomPerson } from './people.js';

const INK = '#3b0a24';

export const COLORS = ['#f0402c', '#ffc21a', '#2b4fe0', '#12936a', '#ff8a3d', '#8fd3f4', '#c9e265', '#fff4ea'];

const BODIES = [
  'M50 24c25 0 35 17 35 38v44H15V62c0-21 10-38 35-38Z',
  'M24 27h52q9 0 9 9v70H15V36q0-9 9-9Z',
  'M50 23q7 0 11 8l25 75H14l25-75q4-8 11-8Z',
  'M50 26c8-7 19-3 21 6 10 0 16 10 12 18 8 6 8 17 2 22v34H15V72c-6-5-6-16 2-22-4-8 2-18 12-18 2-9 13-13 21-6Z',
  'M50 22l8 10 12-6 2 13 13 1-4 13 9 9-7 8v36H17V70l-7-8 9-9-4-13 13-1 2-13 12 6Z',
  'M34 26q16-6 32 0c14 6 16 20 12 32-3 9 8 18 8 30v18H14V88c0-12 11-21 8-30-4-12-2-26 12-32Z',
];

const white = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const line = (d, w = 3.5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

const EYES = [
  white(39, 54, 8) + white(61, 54, 8) + dot(41, 55, 4) + dot(63, 55, 4),
  white(50, 53, 12) + dot(52, 54, 6),
  line('M32 55q7-8 14 0M54 55q7-8 14 0'),
  dot(39, 54, 4) + dot(61, 54, 4),
  white(39, 54, 8) + white(61, 54, 8) + dot(39, 57, 3.5) + dot(61, 57, 3.5) + line('M29 49h20M51 49h20', 5),
  `<rect x="27" y="47" width="20" height="14" rx="5" fill="${INK}"/><rect x="53" y="47" width="20" height="14" rx="5" fill="${INK}"/>` + line('M46 51h8') + `<path d="M31 51h6M57 51h6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
  white(37, 52, 6) + white(63, 52, 6) + white(50, 46, 6) + dot(38, 53, 3) + dot(62, 53, 3) + dot(50, 47, 3),
];

const MOUTHS = [
  line('M39 72q11 11 22 0'),
  `<path d="M37 70h26q-1 15-13 15T37 70Z" fill="${INK}"/><path d="M43 80q7-5 14 0-3 5-7 5t-7-5Z" fill="#ff7d95"/>`,
  line('M41 75h18'),
  `<ellipse cx="50" cy="76" rx="6" ry="7" fill="${INK}"/>`,
  line('M40 73q8 6 20-3'),
  `<path d="M37 70h26v5q0 6-6 6H43q-6 0-6-6Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/>` + line('M46 71v9M54 71v9', 2),
  line('M38 72q6 6 12 0 6 6 12 0') + `<path d="M46 76h8v5q0 4-4 4t-4-4Z" fill="#ff7d95" stroke="${INK}" stroke-width="2"/>`,
];

const HATS = [
  '',
  `<path d="M50 2 65 31q-15 6-30 0Z" fill="#2b4fe0"/><path d="M44 14l13 4M39 24l22 5" stroke="#ffc21a" stroke-width="4"/><circle cx="50" cy="4" r="4.5" fill="#fff"/>`,
  `<path d="M29 32 26 11l13 9L50 6l11 14 13-9-3 21Z" fill="#ffc21a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`,
  `<rect x="35" y="3" width="30" height="24" rx="2" fill="${INK}"/><rect x="35" y="19" width="30" height="5" fill="#f0402c"/><rect x="24" y="26" width="52" height="6" rx="3" fill="${INK}"/>`,
  `<path d="M26 32q0-22 24-22t24 22Z" fill="#12936a"/><path d="M70 27h20q4 0 3 5H26q0-5 4-5Z" fill="#0b6b4c"/>`,
  `<path d="M50 30V14" stroke="#0b6b4c" stroke-width="4" stroke-linecap="round"/><path d="M50 16Q34 18 32 4q16-2 18 12ZM50 16q0-14 17-13 0 14-17 13Z" fill="#3fae49"/>`,
  `<path d="M22 58V46q0-29 28-29t28 29v12" fill="none" stroke="${INK}" stroke-width="5"/><rect x="13" y="47" width="13" height="22" rx="6" fill="#f0402c"/><rect x="74" y="47" width="13" height="22" rx="6" fill="#f0402c"/>`,
  `<path d="M50 24 26 12v22ZM50 24l24-12v22Z" fill="#ff5fa0" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="23" r="6" fill="#ff5fa0" stroke="${INK}" stroke-width="2.5"/>`,
];

export const CREATURE_PARTS = [
  { key: 'color', label: 'Colour', count: COLORS.length },
  { key: 'body', label: 'Shape', count: BODIES.length },
  { key: 'eyes', label: 'Eyes', count: EYES.length },
  { key: 'mouth', label: 'Mouth', count: MOUTHS.length },
  { key: 'hat', label: 'Hat', count: HATS.length },
];

// `human` says which of the two to draw. Avatars saved before there were people lack it, and stay creatures.
const PARTS = [{ key: 'human', count: 2 }, ...CREATURE_PARTS, ...PEOPLE_PARTS];

export function cleanAvatar(a) {
  return Object.fromEntries(
    PARTS.map(({ key, count }) => {
      const n = a?.[key];
      return [key, Number.isInteger(n) && n >= 0 && n < count ? n : 0];
    }),
  );
}

/** A random person, or a random creature with `human` 0. The other one is random too, ready for a change of mind. `woman` picks which person. */
export const randomAvatar = (human = 1, woman) => ({ ...Object.fromEntries(CREATURE_PARTS.map(({ key, count }) => [key, Math.floor(Math.random() * count)])), ...randomPerson(woman), human });

// PeerJS refuses messages over about 16 KB, and a photo travels in one message with the player's answers.
export const PHOTO_MAX = 11_500;

/** A small JPEG as a data URL, or null for anything else. */
export const cleanPhoto = (v, max = PHOTO_MAX) => (typeof v === 'string' && v.length <= max && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v) ? v : null);

let frames = 0;

/** An empty frame in the character's colour, wearing its hat. The caller sets the photo on the <image>. */
export function frameSVG(raw) {
  const a = cleanAvatar(raw);
  const id = `frame-${++frames}`;
  return `<svg viewBox="0 0 100 106" aria-hidden="true"><path d="${BODIES[0]}" fill="${COLORS[a.color]}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><clipPath id="${id}"><path d="${BODIES[0]}"/></clipPath><g transform="translate(50 106) scale(.86 .93) translate(-50 -106)"><image x="15" y="24" width="70" height="82" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/></g>${HATS[a.hat]}</svg>`;
}

/** `view` matters only for a person: bust, full, face, top or legs. */
export function avatarSVG(raw, view) {
  const a = cleanAvatar(raw);
  if (a.human) return personSVG(a, view);
  return `<svg viewBox="0 0 100 106" aria-hidden="true"><path d="${BODIES[a.body]}" fill="${COLORS[a.color]}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>${EYES[a.eyes]}${MOUTHS[a.mouth]}${HATS[a.hat]}</svg>`;
}
