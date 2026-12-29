// Players are a few small numbers, drawn as SVG: a person (people.js), or a frame with a hat around their own photo. The
// game uses cleanAvatar, so nothing else can get into the markup.
import { PEOPLE_PARTS, personSVG, randomPerson } from './people.js';

const INK = '#3b0a24';

export const COLORS = ['#f0402c', '#ffc21a', '#2b4fe0', '#12936a', '#ff8a3d', '#8fd3f4', '#c9e265', '#fff4ea'];

const FRAME = 'M50 24c25 0 35 17 35 38v44H15V62c0-21 10-38 35-38Z';

const line = (d, w = 3.5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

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

/** What a player with a photo can choose. */
export const FRAME_PARTS = [
  { key: 'color', label: 'Colour', count: COLORS.length },
  { key: 'hat', label: 'Hat', count: HATS.length },
];

const PARTS = [...FRAME_PARTS, ...PEOPLE_PARTS];

// `human` marks a person. There used to be creatures too, and phones that saved one lack it or have 0.
export function cleanAvatar(a) {
  return Object.fromEntries([
    ...PARTS.map(({ key, count }) => {
      const n = a?.[key];
      return [key, Number.isInteger(n) && n >= 0 && n < count ? n : 0];
    }),
    ['human', 1],
  ]);
}

/** A random person. `woman` true or false picks which, and leaving it out allows either. */
export const randomAvatar = (woman) => ({ ...Object.fromEntries(FRAME_PARTS.map(({ key, count }) => [key, Math.floor(Math.random() * count)])), ...randomPerson(woman), human: 1 });

/** What a phone saved last time. A creature becomes a random person, and keeps the colour and hat of its photo frame. */
export const savedAvatar = (saved) => cleanAvatar(saved?.human ? saved : { ...randomAvatar(), ...(saved && { color: saved.color, hat: saved.hat }) });

// PeerJS refuses messages over about 16 KB, and a photo travels in one message with the player's answers.
export const PHOTO_MAX = 11_500;

/** A small JPEG as a data URL, or null for anything else. */
export const cleanPhoto = (v, max = PHOTO_MAX) => (typeof v === 'string' && v.length <= max && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v) ? v : null);

let frames = 0;

/** An empty frame in the player's colour, with their hat on. The caller sets the photo on the <image>. */
export function frameSVG(raw) {
  const a = cleanAvatar(raw);
  const id = `frame-${++frames}`;
  return `<svg viewBox="0 0 100 106" aria-hidden="true"><path d="${FRAME}" fill="${COLORS[a.color]}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><clipPath id="${id}"><path d="${FRAME}"/></clipPath><g transform="translate(50 106) scale(.86 .93) translate(-50 -106)"><image x="15" y="24" width="70" height="82" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/></g>${HATS[a.hat]}</svg>`;
}

/** `view` picks how much to show: see VIEWS in people.js. */
export const avatarSVG = (raw, view) => personSVG(cleanAvatar(raw), view);
