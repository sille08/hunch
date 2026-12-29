// Adult people with clothes and accessories, drawn as SVG from the small numbers that cleanAvatar in avatar.js lets
// through. The drawings are our own. Shading is a see-through gradient over a flat colour, so every colour works.

const INK = '#2a1a1c';
const GOLD = '#e0a526';

const SKINS = ['#f6d3b8', '#eabf9b', '#d9a47a', '#c28658', '#a66b42', '#87522f', '#6a3d24', '#4d2c1c'];
const DYES = ['#231c1f', '#46291b', '#7a4b2a', '#a3472b', '#d8ab55', '#a8a5aa', '#e05590', '#3a63d8'];
const CLOTHS = ['#f7f5f2', '#2d53b8', '#1d8262', '#d63c31', '#f4c22e', '#ee93b5', '#24a3a4', '#2f2d3a', '#8e1f3a', '#ff7f50', '#8fd0f0', '#7d4fb3', '#c9b48c', '#75823a', '#7b7f88', '#15131a'];
const LOWERS = ['#2f2d3a', '#26406f', '#c9b48c', '#f1ede4', '#6b6f78', '#5b4030', '#2f6b52', '#b8433c', '#15131a', '#8e1f3a', '#8fa8c4', '#ee93b5', '#75823a', '#f4c22e', '#24a3a4', '#7d4fb3'];

/** The colour made lighter (above 1) or darker (below 1). */
const tone = (hex, by) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by)).toString(16).padStart(2, '0')).join('')}`;

// Every drawing carries the same definitions, so it does not matter which copy the browser uses.
const DEFS = `<defs><linearGradient id="p-lit"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient><linearGradient id="p-down" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-opacity="0"/><stop offset="1" stop-opacity=".26"/></linearGradient><radialGradient id="p-warm"><stop offset="0" stop-color="#e8483a" stop-opacity=".2"/><stop offset="1" stop-color="#e8483a" stop-opacity="0"/></radialGradient><clipPath id="p-low"><path d="M-60 245H260V450H-60Z"/></clipPath></defs>`;

const fill = (d, color, more = '') => `<path d="${d}" fill="${color}" ${more}/>`;
const line = (d, w = 2.5, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, color = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const EDGE = 'stroke="#000" stroke-opacity=".28" stroke-linejoin="round"';
/** A shaded piece with a soft edge. */
const shape = (d, color, w = 1, light = 'lit', rule = '') => `<path d="${d}" fill="${color}" ${EDGE} stroke-width="${Math.min(w, 1)}" ${rule}/><path d="${d}" fill="url(#p-${light})" ${rule}/>`;
const ring = (x, y, r, color, w = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${INK}" stroke-width="${w}"/>`;
const crease = (d, w = 1.6, dark = 0.16) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${dark}" stroke-width="${w}" stroke-linecap="round"/>`;
const mirror = (markup) => `<g transform="translate(200) scale(-1 1)">${markup}</g>`;
const flower = (x, y, r, color, middle = '#ffc21a') =>
  [0, 72, 144, 216, 288].map((a) => dot((x + r * Math.sin((a * Math.PI) / 180)).toFixed(1), (y - r * Math.cos((a * Math.PI) / 180)).toFixed(1), r * 0.72, color)).join('') + dot(x, y, r * 0.5, middle);

// ---- the body. The whole figure is 200 wide and 440 high. `b` holds half the width of the shoulders, waist and hips ----
const SOFT = 'M69 66Q68 32 100 32T131 66L130 82Q127 97 113 111 106 119 100 119T87 111Q73 97 70 82Z';
const BUILDS = [
  ['Broad build', { s: 50, w: 36, h: 35, jaw: 'M67 66Q66 32 100 32T133 66L132 86Q131 101 119 112 109 120 100 120T81 112Q69 101 68 86Z' }],
  ['Curvy build', { woman: true, s: 41, w: 28, h: 39, jaw: SOFT }],
  ['Slim build', { s: 43, w: 30, h: 31, jaw: 'M68 66Q67 32 100 32T132 66L131 86Q129 101 116 112 108 119.5 100 119.5T84 112Q71 101 69 86Z' }],
  ['Large build', { s: 54, w: 50, h: 46, jaw: 'M66 66Q65 32 100 32T134 66L135 88Q134 106 120 115 110 121 100 121T80 115Q66 106 65 88Z' }],
  ['Slim build', { woman: true, s: 38, w: 25, h: 32, jaw: SOFT }],
  ['Large build', { woman: true, s: 47, w: 42, h: 48, jaw: 'M67 66Q66 32 100 32T133 66L133 85Q131 102 117 113 108 120 100 120T83 113Q69 102 67 85Z' }],
  ['Sporty build', { woman: true, s: 43, w: 29, h: 34, jaw: SOFT }],
  ['Sporty build', { s: 54, w: 34, h: 34, jaw: 'M67 66Q66 32 100 32T133 66L132 88Q131 103 118 113 109 120 100 120T82 113Q69 103 68 88Z' }],
];

// The outside of the arms sits closer in on a woman. The side of the body runs from under the arm to the waist.
const slim = (b) => (b.woman ? 3 : 0);
const flank = (b, side) => (b.woman ? [101 - b.s, 166, 103 - b.s, 175, 106 - b.s, 191, 98 - b.w, 205] : [109 - b.s, 178, 98 - b.w, 205]).map((n, i) => (i % 2 || side < 0 ? n : 200 - n)).join(' ');
const arms = {
  left: (b) => { const x = 100 - b.s; const o = x + slim(b); return `M${x + 8} 139Q${o - 9} 143 ${o - 11} 170L${o - 14} 204Q${o - 15} 232 ${o - 10} 254H${x + 1}Q${x + 5} 232 ${x + 6} 208L${x + 14} 172Z`; },
  right: (b) => { const x = 100 + b.s; const o = x - slim(b); return `M${x - 8} 139Q${o + 9} 143 ${o + 14} 168L${o + 28} 200Q${o + 32} 210 ${o + 23} 215L${100 + b.h + 6} 240 ${100 + b.h - 1} 230 ${x + 10} 205 ${x - 12} 174Z`; },
};
const hands = (b, skin) => {
  const x = 100 - b.s;
  const y = 100 + b.h;
  return shape(`M${x - 10 + slim(b)} 251Q${x - 15 + slim(b)} 263 ${x - 13 + slim(b)} 273 ${x - 9} 283 ${x - 3} 280 ${x + 2} 276 ${x + 3} 264 ${x + 8} 270 ${x + 9} 264 ${x + 8} 256 ${x + 1} 251Z`, skin) + crease(`M${x - 8} 266V277M${x - 4} 267V278`, 1.2, 0.2) +
    shape(`M${y + 7} 231Q${y + 5} 225 ${y - 4} 228L${y - 17} 237Q${y - 20} 241 ${y - 15} 242 ${y - 19} 246 ${y - 13} 247 ${y - 14} 251 ${y - 8} 250 ${y + 4} 249 ${y + 7} 240Z`, skin) + crease(`M${y - 14} 242 ${y - 5} 237M${y - 12} 247 ${y - 3} 242`, 1.2, 0.2);
};
const LEG = ({ h }) => `M${100 - h} 244H100L97 318Q98 345 94 368L91 404H78L${75 - (h - 35) * 0.3} 370Q${69 - (h - 35) * 0.4} 346 ${73 - (h - 35) * 0.5} 322 ${100 - h - 2} 285 ${100 - h} 244Z`;
const legs = (b, skin) => { const one = shape(LEG(b), skin) + crease('M80 322q6 4 12 0', 1.6, 0.2); return one + mirror(one); };

// ---- tops: `c` is the chosen colour, `k` the skin, `b` the build ----
// A top that stops at the waist, for a dress, is no wider than the waist there.
const hem = (b, end) => (end < 230 ? b.w : b.h);
/** The right side again, from the waist up. */
const flankUp = (b) => (b.woman ? `${102 + b.w} 205Q${94 + b.s} 191 ${97 + b.s} 175 ${99 + b.s} 166 ${98 + b.s} 150` : `${102 + b.w} 205Q${91 + b.s} 178 ${98 + b.s} 150`);
const body = (b, end = 254) => `M85 130L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${flank(b, -1)}L${97 - hem(b, end)} ${end}Q100 ${end + 6} ${103 + hem(b, end)} ${end}L${flankUp(b)}Q${98 + b.s} 138 ${90 + b.s} 136L115 130Q100 143 85 130Z`;
const folds = ({ woman, s, w, h }) => crease(`M${100 - w} 212Q${100 - w + 14} 222 ${100 - w + 22} 220M${100 + w} 206Q${100 + w - 14} 218 ${100 + w - 24} 217M${100 - h + 3} 240Q${100 - 14} 246 ${100 - 8} 238`, 2, 0.13) +
  (woman ? crease(`M${112 - s} 176Q${121 - s} 185 95 179M${88 + s} 176Q${79 + s} 185 105 179`, 2, 0.1) : '');
const short = (b, c, cuff) => {
  const l = 100 - b.s;
  const o = l + slim(b);
  const r = 100 + b.s;
  const e = r - slim(b);
  return shape(`M${l + 12} 135Q${o - 11} 139 ${o - 15} 168L${o - 18} 187Q${l - 4} 194 ${l + 12} 189L${l + 17} 165Z`, c) + shape(`M${r - 12} 135Q${e + 11} 139 ${e + 18} 164L${e + 26} 183Q${r + 16} 193 ${r} 195L${r - 16} 168Z`, c) +
    (cuff ? line(`M${o - 16.5} 183Q${l - 4} 190 ${l + 12} 185M${e + 24} 180Q${r + 15} 189 ${r} 191`, 4, cuff) : crease(`M${o - 17} 183Q${l - 4} 190 ${l + 12} 185M${e + 24} 179Q${r + 15} 188 ${r} 190`, 1.2));
};
const long = (b, c) => `<g stroke="${c}" stroke-width="2" stroke-linejoin="round">${fill(arms.left(b), c)}${fill(arms.right(b), c)}</g>` + shape(arms.left(b), c) + shape(arms.right(b), c) + crease(`M${100 - b.s - 12} 206q8 4 15 0M${100 + b.s + 12} 203q6-6 14-4M${100 - b.s - 11} 247h13`, 1.8);
const neck = (k, d = 'M86 106V131Q100 147 114 131V106Z') => fill(d, k) + fill('M86.5 108H113.5V121Q101 133 86.5 119Z', '#000', 'opacity=".2"');
const VEE = 'M86 106V130L100 163 114 130V106Z';
const collar = (c, tip = 152) => shape(`M85 125Q76 130 78 137L88 ${tip} 100 ${tip + 7}Q92 143 85 125Z`, c) + shape(`M115 125Q124 130 122 137L112 ${tip} 100 ${tip + 7}Q108 143 115 125Z`, c);
const trim = (c) => (['#f7f5f2', '#f4c22e', '#ee93b5', '#8fd0f0', '#c9b48c', '#ff7f50'].includes(c) ? '#26406f' : '#f7f5f2');
const buttons = (from, to, color, x = 100) => Array.from({ length: Math.floor((to - from) / 17) + 1 }, (_, i) => dot(x, from + i * 17, 1.7, color)).join('');
const tee = (b, c, cuff) => short(b, c, cuff) + shape(body(b), c) + folds(b);
const badge = (x, y) => shape(`M${x} ${y}h21v7h-21Z`, GOLD) + line(`M${x + 4} ${y + 3.5}h13`, 1.4);
const skirt = ({ w, h }, c, end, wide) => shape(`M${100 - w - 2} 204L${100 - h - 6} 250Q${100 - h - wide} ${end - 50} ${100 - h - wide - 3} ${end}Q100 ${end + 11} ${100 + h + wide + 3} ${end}Q${100 + h + wide} ${end - 50} ${100 + h + 6} 250L${100 + w + 2} 204Z`, c) + crease(`M86 250Q82 ${end - 40} 78 ${end}M112 246Q117 ${end - 40} 116 ${end + 2}M${100 + h - 4} 262L${100 + h + Math.min(2, wide)} ${end - 2}`, 2.4, 0.14);

// An open jacket or cardigan: two front panels over whatever is worn underneath.
const panels = (b, c, end = 256) => shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${flank(b, -1)}L${97 - b.h} ${end}H87Q91 190 84 129Z`, c) + shape(`M116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${flank(b, 1)}L${103 + b.h} ${end}H113Q109 190 116 129Z`, c);
const lapels = (c) => shape('M84 126 73 138 79 158 90 176Q90 148 84 126ZM116 126 127 138 121 158 110 176Q110 148 116 126Z', c);

// Maldivian clothes. A feyli is a wrapped cloth, black with white and brown bands above the hem. A libaas is worn over one,
// and its boavalhu is the wide neckline of gold and silver braid.
const hoop = ({ h }, y, wide = 4) => `M${100 - h - wide} ${y}Q100 ${y + 11} ${100 + h + wide} ${y}`;
const feyli = (b, end = 396, base = '#1f1c22') => skirt(b, base, end, 0) + line(hoop(b, end - 52, 0) + hoop(b, end - 30, 0), 6, '#f1ede4') + line(hoop(b, end - 41, 1), 4, '#7a4b2a') + line(hoop(b, end - 18, 2), 1.8, '#f1ede4') + crease(`M108 256Q112 320 106 ${end + 2}`, 2.6, 0.5);
/** Only the part below the waist, so that it does not show beside a shirt. */
const low = (markup) => `<g clip-path="url(#p-low)">${markup}</g>`;
const boavalhu = (bands) => bands.map(([w, color]) => `<path d="M80 129Q79 173 100 175T120 129" fill="none" stroke="${color}" stroke-width="${w}"/>`).join('');
const libaas = (c, k, b, bands, cuff) => low(feyli(b) + skirt(b, c, 334, 4)) + long(b, c) + shape(`M85 130L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${flank(b, -1)}Q${98 - b.h} 240 ${92 - b.h} 336Q100 347 ${108 + b.h} 336Q${102 + b.h} 240 ${flankUp(b)}Q${98 + b.s} 138 ${90 + b.s} 136L115 130Q100 143 85 130Z`, c) + folds(b) + crease(`M84 262Q80 300 78 338M114 258Q119 300 118 340`, 2.4, 0.14) + neck(k, 'M85 106V130Q84 164 100 165T115 130V106Z') + boavalhu(bands) + cuff(98 - b.s);
// Swimwear, drawn like the other clothes: plain shapes that cover well, and no body details.
const swimTop = (c, b) => shape(`M${106 - b.s} 158Q${112 - b.s} 150 82 146L85 134H90L92 152Q100 160 108 152L110 134H115L118 146Q${88 + b.s} 150 ${94 + b.s} 158L${95 + b.s} 182Q100 192 ${105 - b.s} 182Z`, c);
const swimBottom = ({ h }, c) => shape(`M${97 - h} 238Q100 246 ${103 + h} 238L${103 + h} 262Q${93 + h} 272 108 284H92Q${107 - h} 272 ${97 - h} 262Z`, c);
const bare = (b, k, end) => shape(body(b, end), k) + neck(k, 'M86 106V139H114V106Z');
const TOPS = [
  ['T-shirt', (c, k, b) => tee(b, c) + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.22)],
  ['Football shirt', (c, k, b) => tee(b, c, trim(c)) + line(`M${100 - b.w - 1} 200L${100 - b.h - 1} 250M${100 + b.w + 1} 200L${100 + b.h + 1} 250`, 3, trim(c)) + neck(k) + line('M84.5 130Q90 144 100 150 110 144 115.5 130', 4, trim(c)) + fill('M112 162h12v8q0 6-6 9-6-3-6-9Z', trim(c)) + `<path d="M88 184h9v26M88 184q0 0 0 0M106 184h12l-9 26" fill="none" stroke="${trim(c)}" stroke-width="4.5"/>`],
  ['Polo shirt', (c, k, b) => tee(b, c, tone(c, 0.8)) + neck(k, VEE) + crease('M100 160V186', 1.6, 0.3) + dot(103, 168, 1.6, '#fff') + dot(103, 178, 1.6, '#fff') + collar(c)],
  ['Tropical shirt', (c, k, b) => tee(b, c) + [[76, 168, 6], [122, 180, 6.5], [82, 204, 6.5], [117, 226, 6], [79, 238, 5.5], [100 - b.s - 3, 172, 5], [100 + b.s + 6, 172, 5]].map(([x, y, r], i) => fill(`M${x - 11} ${y + 7}q9-9 13-1-6 6-13 1ZM${x + 11} ${y - 7}q-9 0-9 8 8 1 9-8Z`, '#0b6b4c') + flower(x, y, r, i % 2 ? '#ff7f96' : trim(c))).join('') + neck(k, VEE) + crease('M100 162V256', 1.4, 0.3) + buttons(176, 245, '#fff', 102) + collar(c)],
  ['Office shirt', (c, k, b) => long(b, c) + shape(body(b), c) + folds(b) + neck(k, 'M86 106V130L100 150 114 130V106Z') + crease('M100 150V256', 1.4, 0.3) + buttons(160, 245, tone(c, 0.6), 102.5) + crease('M111 172h15v15h-15Z', 1.3, 0.28) + collar(c, 145)],
  ['Resort uniform', (c, k, b) => tee(b, c, trim(c)) + neck(k) + line('M84 127Q86 143 100 148 114 143 116 127', 6, trim(c)) + line('M100 149V257', 5, trim(c)) + buttons(160, 245, GOLD) + badge(110, 166)],
  ['Suit and tie', (c, k, b) => long(b, c) + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + shape('M96 146h8l-1 6 5 44-8 9-8-9 5-44Z', c === '#d63c31' ? '#26406f' : '#b3282d') + shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${flank(b, -1)}L${96 - b.h} 260Q84 264 101 260L100 210Z`, c) + shape(`M116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${flank(b, 1)}L${104 + b.h} 260Q116 264 99 260L100 210Z`, c) + shape('M83 129 74 152 82 157 78 162 100 211Q92 170 83 129Z', tone(c, 0.88)) + shape('M117 129 126 152 118 157 122 162 100 211Q108 170 117 129Z', tone(c, 0.88)) + fill('M118 178h13v-5l-4 2-3-4-3 4-3-2Z', '#fff') + dot(103, 222, 2) + dot(103, 238, 2) + collar('#ffffff', 144)],
  ['Waistcoat and bow tie', (c, k, b) => long(b, '#f7f5f2') + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + shape(`M80 131Q${100 - b.s + 14} 160 ${98 - b.w} 205L${97 - b.h} 250 90 262 100 252 110 262 ${103 + b.h} 250 ${102 + b.w} 205Q${100 + b.s - 14} 160 120 131L100 196Z`, c) + buttons(206, 240, GOLD) + collar('#ffffff', 143) + shape('M100 149 86 142V157ZM100 149 114 142V157Z', c === '#2f2d3a' ? '#b3282d' : '#231c1f') + dot(100, 149.5, 3.5)],
  ['Chef’s jacket', (c, k, b) => long(b, '#f7f5f2') + shape(body(b, 260), '#f7f5f2') + folds(b) + neck(k) + shape('M84 124Q86 138 100 145 114 138 116 124L119 134Q114 148 100 153 86 148 81 134Z', c === '#f7f5f2' ? '#dcd8d2' : c) + crease('M100 153Q84 170 86 260', 1.6, 0.3) + buttons(168, 240, c === '#f7f5f2' ? INK : c, 92) + buttons(168, 240, c === '#f7f5f2' ? INK : c, 114)],
  ['Hoodie', (c, k, b) => long(b, c) + shape('M78 134Q70 112 88 114H112Q130 112 122 134L100 150Z', tone(c, 0.8)) + shape(body(b, 258), c) + folds(b) + neck(k) + shape('M82 124Q76 134 82 141 90 153 100 156 110 153 118 141 124 134 118 124 116 139 100 147 84 139 82 124Z', c) + line('M92 154V178M108 154V174', 2, trim(c)) + crease(`M80 254 86 224H114L120 254`, 1.8, 0.25)],
  ['Denim jacket', (c, k, b) => long(b, '#4a6c9c') + shape(body(b), c) + neck(k) + shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${flank(b, -1)}L${97 - b.h} 246H88Q92 190 84 129Z`, '#4a6c9c') + shape(`M116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${flank(b, 1)}L${103 + b.h} 246H112Q108 190 116 129Z`, '#4a6c9c') + shape('M84 126 72 134 80 152 91 149Q88 138 84 126ZM116 126 128 134 120 152 109 149Q112 138 116 126Z', '#5a7dae') + `<g fill="none" stroke="#e9c27a" stroke-width="1" stroke-dasharray="2.5 1.5"><path d="M87 160V242M113 160V242M${100 - b.w + 4} 172H85V184H${100 - b.w + 4}ZM${100 + b.w - 4} 172H115V184H${100 + b.w - 4}Z"/></g>`],
  ['Life vest', (c, k, b) => tee(b, c) + neck(k) + shape(`M82 132Q${100 - b.s + 14} 146 ${98 - b.w} 205L${98 - b.h} 244H97V166Q86 152 82 132Z`, '#f26a21') + shape(`M118 132Q${100 + b.s - 14} 146 ${102 + b.w} 205L${102 + b.h} 244H103V166Q114 152 118 132Z`, '#f26a21') + line(`M${101 - b.w} 192H97M103 192H${99 + b.w}M${100 - b.h} 222H97M103 222H${100 + b.h}`, 5, '#f7f5f2') + shape('M91 203H109V211H91Z', INK)],
  ['Blouse', (c, k, b) => long(b, c) + shape(body(b, 250), c) + folds(b) + neck(k, 'M86 106V130L100 156 114 130V106Z') + shape('M85 126Q74 134 82 142 78 150 90 152 88 162 100 164 98 148 85 126Z', tone(c, 1.08)) + shape('M115 126Q126 134 118 142 122 150 110 152 112 162 100 164 102 148 115 126Z', tone(c, 1.08)) + buttons(176, 240, GOLD)],
  ['Summer dress', (c, k, b) => shape(body(b), k) + skirt(b, c, 330, 13) + shape(`M${102 - b.w} 208Q${100 - b.s + 10} 184 ${100 - b.s + 13} 166 88 156 100 172 112 156 ${100 + b.s - 13} 166 ${100 + b.s - 10} 184 ${98 + b.w} 208Q100 214 ${102 - b.w} 208Z`, c) + line(`M${100 - b.s + 16} 166 81 133M${100 + b.s - 16} 166 119 133`, 4, c) + neck(k, 'M86 106V139H114V106Z') + crease(`M${102 - b.w} 208Q100 215 ${98 + b.w} 208`, 3, 0.25) + [[82, 240], [108, 232], [96, 268], [122, 272], [72, 290], [104, 304], [128, 312], [82, 318]].map(([x, y]) => flower(x, y, 3.6, trim(c))).join(''), 'whole'],
  ['Long dress', (c, k, b) => long(b, c) + skirt(b, c, 402, 8) + shape(body(b, 212), c) + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.25) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 5, tone(c, 0.7)) + shape('M95 206h10v10h-10Z', GOLD), 'whole'],
  ['Dhivehi libaas', (c, k, b) => libaas(c, k, b, [[19, '#b98518'], [17, GOLD], [12, '#f1ede4'], [9, '#1f1c22'], [6.5, GOLD], [2.4, '#b3282d']], (x) => line(`M${x - 5} 240h8`, 5, GOLD) + line(`M${x - 6} 246h10`, 2.4, '#f1ede4')) + line(hoop(b, 326, 7), 5, GOLD) + line(hoop(b, 331, 7), 1.6, '#f1ede4'), 'whole'],
  ['Vest top', (c, k, b) => shape(body(b), k) + shape(`M80 131 72 134Q74 160 ${108 - b.s} 172 ${106 - b.s} 185 ${98 - b.w} 205L${97 - b.h} 254Q100 260 ${103 + b.h} 254L${102 + b.w} 205Q${94 + b.s} 185 ${92 + b.s} 172 126 160 128 134L120 131Q116 156 100 156T80 131Z`, c) + folds(b) + neck(k, 'M86 106V139H114V106Z')],
  ['Striped T-shirt', (c, k, b) => tee(b, c) + [168, 184, 200, 216, 232, 246].map((y) => line(`M${y < 205 ? 108 - b.s + (y - 168) / 4 : 99 - b.h} ${y}H${y < 205 ? 92 + b.s - (y - 168) / 4 : 101 + b.h}`, 5, trim(c))).join('') + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.22)],
  ['Long-sleeved top', (c, k, b) => long(b, c) + shape(body(b), c) + folds(b) + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.22)],
  ['Knitted jumper', (c, k, b) => long(b, c) + shape(body(b, 258), c) + line(`M${110 - b.s} 172l5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6${b.s > 45 ? ' 5-6 5 6 5-6 5 6' : ''}`, 2.5, trim(c)) + line(`M${100 - b.w + 2} 186H${98 + b.w}`, 3, trim(c)) + crease(`M${98 - b.h} 250Q100 257 ${102 + b.h} 250`, 2, 0.25) + neck(k) + line('M83 129Q100 156 117 129', 6, tone(c, 0.85))],
  ['Cardigan', (c, k, b) => long(b, c) + shape(body(b), '#f7f5f2') + folds(b) + neck(k) + panels(b, c, 262) + buttons(196, 250, GOLD, 90)],
  ['Blazer and T-shirt', (c, k, b) => long(b, c) + shape(body(b), c === '#f7f5f2' ? '#2f2d3a' : '#f7f5f2') + neck(k) + panels(b, c, 264) + lapels(tone(c, 0.85)) + crease(`M${103 - b.h} 226h15M${97 + b.h} 226h-15`, 2, 0.35)],
  ['Leather jacket', (c, k, b) => long(b, '#2b2327') + shape(body(b), c) + neck(k) + panels(b, '#2b2327', 246) + lapels('#3b3136') + line('M89 180 87 244M111 180 113 244', 1.5, '#b9bcc4') + line(`M${104 - b.w} 214l12-5M${96 + b.w} 214l-12-5`, 1.8, '#b9bcc4')],
  ['Kurta', (c, k, b) => skirt(b, c, 330, 3) + long(b, c) + shape(body(b, 246), c) + crease(`M${100 - b.h - 4} 262V326M${100 + b.h + 4} 262V326`, 2, 0.25) + neck(k) + line('M84 127Q86 143 100 148 114 143 116 127', 5, GOLD) + line('M100 148V200', 6, GOLD) + buttons(156, 195, '#fff')],
  ['Spa tunic', (c, k, b) => skirt(b, c, 296, 0) + tee(b, c, trim(c)) + neck(k, VEE) + line('M84 128 100 165 112 200V292M116 128 100 165', 4, trim(c)) + line(`M${98 - b.w} 208Q100 214 ${102 + b.w} 208`, 6, trim(c))],
  ['Shirt and apron', (c, k, b) => long(b, '#f7f5f2') + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + collar('#ffffff', 144) + line('M80 172 84 134M120 172 116 134', 4, tone(c, 0.8)) + shape(`M78 168H122L${100 + b.w} 208 ${104 + b.h} 252 ${102 + b.h} 316Q100 324 ${98 - b.h} 316L${96 - b.h} 252 ${100 - b.w} 208Z`, c) + crease('M82 250H118V276H82ZM100 250V276', 1.8, 0.3)],
  ['Rash vest', (c, k, b) => long(b, trim(c)) + shape(body(b), c) + shape(`M${110 - b.s} 160Q100 176 ${90 + b.s} 160L${92 + b.s} 172Q100 192 ${108 - b.s} 172Z`, trim(c)) + folds(b) + neck(k) + line('M84 127Q100 150 116 127', 6, trim(c))],
  ['Work shirt with safety vest', (c, k, b) => long(b, c) + shape(body(b), c) + neck(k, 'M86 106V130L100 150 114 130V106Z') + panels(b, '#c8e000', 252) + line(`M${101 - b.w} 210H88M112 210H${99 + b.w}M${101 - b.h} 234H87M113 234H${99 + b.h}`, 6, '#e9ecef') + line(`M78 134 ${90 - b.w / 3} 206M122 134 ${110 + b.w / 3} 206`, 5, '#e9ecef') + collar(c, 145)],
  ['Sari', (c, k, b) => short(b, trim(c)) + skirt(b, c, 402, 6) + shape(body(b, 222), trim(c)) + neck(k) + shape(`M${98 - b.h} 268 ${74 + b.s} 133 ${96 + b.s} 142 ${97 + b.s} 158 ${102 + b.w} 205 ${105 + b.h} 262Q100 290 ${98 - b.h} 268Z`, c) + line(`M${98 - b.h} 268 ${74 + b.s} 133`, 5, GOLD) + line(`M${102 - b.h} 396Q100 407 ${98 + b.h} 396`, 6, GOLD) + [[112, 200], [104, 236], [84, 300], [112, 310], [92, 344], [122, 356], [84, 376]].map(([x, y]) => dot(x, y, 2.2, GOLD)).join(''), 'whole'],
  ['Party dress', (c, k, b) => shape(body(b), k) + skirt(b, c, 318, 9) + shape(`M${102 - b.w} 208L${100 - b.s + 12} 162 80 133H86L100 168 114 133H120L${88 + b.s} 162 ${98 + b.w} 208Q100 214 ${102 - b.w} 208Z`, c) + neck(k, 'M86 106V134L100 166 114 134V106Z') + Array.from({ length: 34 }, (_, i) => dot(100 + ((i * 37) % 61) - 30, 180 + i * 3.9, 1.1, '#fff')).join(''), 'whole'],
  ['Abaya', (c, k, b) => long(b, '#1b1920') + skirt(b, '#1b1920', 402, 9) + shape(body(b, 230), '#1b1920') + neck(k) + line('M84 128Q86 144 100 149 114 144 116 128M100 149V400', 4.5, c) + line(`M${86 - b.s} 242h17`, 5, c), 'whole'],
  ['Flowery long dress', (c, k, b) => short(b, c) + skirt(b, c, 398, 10) + shape(body(b, 212), c) + neck(k, VEE) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 5, trim(c)) + [[82, 172], [118, 184], [80, 232], [112, 240], [94, 268], [130, 280], [74, 296], [108, 306], [88, 332], [128, 336], [70, 362], [106, 366], [134, 380], [86, 388]].map(([x, y], i) => flower(x, y, 4, i % 2 ? '#ff9db0' : trim(c))).join(''), 'whole'],
  ['Wrap top', (c, k, b) => long(b, c) + shape(body(b), c) + folds(b) + neck(k, 'M86 106V130L104 166 114 130V106Z') + shape(`M114 127 119 133 ${103 - b.w} 208 ${100 - b.w} 198 104 166Z`, tone(c, 0.9)) + line('M85 128 104 166', 2.4, tone(c, 0.8)) + line(`M${99 - b.w} 206Q100 213 ${101 + b.w} 206`, 6, tone(c, 0.8)) + line(`M${98 - b.w + 8} 208l-5 22M${98 - b.w + 9} 208l5 20`, 3.6, tone(c, 0.8))],
  ['Frilled top', (c, k, b) => short(b, c) + shape(body(b), c) + folds(b) + shape(`M${98 - b.w} 205L${91 - b.h} 260Q${100 - b.h / 2} 270 100 264T${109 + b.h} 260L${102 + b.w} 205Z`, c) + crease(`M88 212 80 262M112 212 120 262M100 212V264`, 2, 0.18) + neck(k) + line(`M${99 - b.w} 206Q100 213 ${101 + b.w} 206`, 4, tone(c, 0.75)) + crease('M83 132Q100 152 117 132', 2, 0.22)],
  ['Fitted jacket and blouse', (c, k, b) => long(b, c) + shape(body(b), c === '#f7f5f2' ? '#ee93b5' : '#f7f5f2') + neck(k, VEE) + panels(b, c, 260) + shape(`M${98 - b.w} 205L${97 - b.h} 258Q88 264 99 262V196L88 180ZM${102 + b.w} 205L${103 + b.h} 258Q112 264 101 262V196L112 180Z`, c) + lapels(tone(c, 0.85)) + dot(100, 206, 2.4, GOLD) + dot(100, 222, 2.4, GOLD) + crease(`M${103 - b.h} 232h15M${97 + b.h} 232h-15`, 2, 0.35)],
  ['Front desk dress', (c, k, b) => short(b, c, trim(c)) + skirt(b, c, 322, -3) + shape(body(b, 212), c) + folds(b) + neck(k, VEE) + line('M85 128 100 164 115 128', 5, trim(c)) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 5, trim(c)) + shape('M95 206h10v10h-10Z', GOLD) + badge(108, 172), 'whole'],
  ['Long tunic', (c, k, b) => skirt(b, c, 312, 2) + long(b, c) + shape(body(b, 230), c) + folds(b) + neck(k) + line('M84 127Q86 143 100 148 114 143 116 127', 4, trim(c)) + line('M100 149V196', 2.4, trim(c)) + buttons(158, 192, GOLD) + line(`M${98 - b.h} 308Q100 319 ${102 + b.h} 308`, 4, trim(c)) + line(`M${90 - b.s} 245h13`, 5, trim(c))],
  ['Modest swimsuit', (c, k, b) => skirt(b, '#2f2d3a', 296, 2) + long(b, '#2f2d3a') + shape(body(b, 236), '#2f2d3a') + neck(k, 'M87 106V126Q100 134 113 126V106Z') + shape(`M${110 - b.s} 136 86 129Q100 138 114 129L${90 + b.s} 136 ${97 + b.s} 150 ${97 + b.s} 164Q100 186 ${103 - b.s} 164L${103 - b.s} 150Z`, c) + line(`M${103 - b.s} 167Q100 189 ${97 + b.s} 167`, 3, trim(c)) + line(`M${98 - b.h} 290Q100 301 ${102 + b.h} 290`, 5, c)],
  ['Evening gown', (c, k, b) => shape(body(b), k) + skirt(b, c, 404, 13) + shape(`M${103 - b.w} 208L${100 - b.s + 7} 164 ${112 - b.s} 137 86 131Q90 156 100 158T114 131L${88 + b.s} 137 ${93 + b.s} 164 ${97 + b.w} 208Q100 214 ${103 - b.w} 208Z`, c) + folds(b) + neck(k, 'M86 106V130Q90 155 100 157T114 130V106Z') + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 6, GOLD) + crease('M88 216Q78 300 60 398M112 216Q118 300 132 400', 3, 0.16), 'whole'],
  ['Jumpsuit', (c, k, b) => trousers(b, c, 402, 6) + short(b, c) + shape(body(b, 250), c) + folds(b) + neck(k, VEE) + collar(c) + crease('M100 164V244', 1.4, 0.3) + buttons(172, 198, GOLD, 102) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 6, tone(c, 0.7)) + shape('M95 206h10v10h-10Z', GOLD), 'whole'],
  ['Linen shirt', (c, k, b) => long(b, c) + shape(body(b, 258), c) + folds(b) + neck(k, 'M86 106V130L100 168 114 130V106Z') + shape('M84 124 80 133 99 172 100 166 87 131ZM116 124 120 133 101 172 100 166 113 131Z', tone(c, 0.92)) + crease('M100 170V260', 1.4, 0.3) + buttons(180, 250, '#fff', 102.5) + crease(`M${112 - b.s} 160Q${106 - b.s + 10} 190 ${106 - b.w} 200M${88 + b.s} 160Q${84 + b.s} 190 ${94 + b.w} 200`, 1.4, 0.12)],
  ['Shirt and tie', (c, k, b) => long(b, c) + shape(body(b), c) + folds(b) + neck(k, 'M86 106V130L100 146 114 130V106Z') + buttons(226, 248, tone(c, 0.6)) + shape('M96 147h8l-1 6 5 52-8 10-8-10 5-52Z', trim(c) === '#26406f' ? '#26406f' : '#e0a526') + crease('M94 178l11-7M93 190l13-8M93 202l14-9', 2, 0.25) + collar(c, 145)],
  ['Three-piece suit', (c, k, b) => long(b, c) + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + shape('M96 146h8l-1 6 5 40-8 9-8-9 5-40Z', c === '#8e1f3a' || c === '#d63c31' ? '#26406f' : '#8e1f3a') + shape(`M82 140 100 194 118 140 ${100 + b.w} 210 ${100 + b.h} 252 108 262 100 252 92 262 ${100 - b.h} 252 ${100 - b.w} 210Z`, tone(c, 0.78)) + buttons(204, 244, GOLD) + panels(b, c, 262) + lapels(tone(c, 0.88)) + collar('#ffffff', 144)],
  ['Dinner jacket', (c, k, b) => long(b, '#1b1920') + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + buttons(166, 200, '#1b1920') + shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${flank(b, -1)}L${96 - b.h} 260Q84 264 101 260L100 214ZM116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${flank(b, 1)}L${104 + b.h} 260Q116 264 99 260L100 214Z`, '#1b1920') + shape('M84 129Q70 158 100 214 90 170 84 129ZM116 129Q130 158 100 214 110 170 116 129Z', '#4a4652') + dot(103, 226, 2, '#6b6f78') + collar('#ffffff', 143) + shape('M100 149 86 142V157ZM100 149 114 142V157Z', c === '#f7f5f2' ? '#1b1920' : c) + dot(100, 149.5, 3.5)],
  ['Basketball vest', (c, k, b) => shape(body(b), k) + shape(`M82 130 73 133Q74 162 ${106 - b.s} 176L${98 - b.w} 205 ${97 - b.h} 256Q100 262 ${103 + b.h} 256L${102 + b.w} 205 ${94 + b.s} 176Q126 162 127 133L118 130Q116 156 100 158T82 130Z`, c) + folds(b) + line('M82 131Q84 156 100 158T118 131', 3.4, trim(c)) + line(`M73 134Q74 162 ${106 - b.s} 176M127 134Q126 162 ${94 + b.s} 176`, 3.4, trim(c)) + neck(k, 'M86 106V139H114V106Z') + `<path d="M90 184 97 180V212M106 182H117V196H106ZM106 196H117V211H106Z" fill="none" stroke="${trim(c)}" stroke-width="4"/>`],
  ['Thobe', (c, k, b) => long(b, c) + skirt(b, c, 402, 2) + shape(body(b, 236), c) + folds(b) + neck(k) + line('M85 126Q87 142 100 147 113 142 115 126', 5, tone(c, 0.9)) + crease('M96 150V206H104V150M100 262V400', 1.4, 0.3) + buttons(158, 200, '#fff') + crease('M112 168h14v14h-14Z', 1.3, 0.25), 'whole'],
  ['Safari shirt', (c, k, b) => tee(b, c, tone(c, 0.85)) + neck(k, VEE) + crease('M100 162V256', 1.4, 0.3) + buttons(174, 250, tone(c, 0.55), 102.5) + [76, 109].map((x) => shape(`M${x} 170h16v18h-16Z`, tone(c, 0.94)) + shape(`M${x - 1} 168h18v6l-9 4-9-4Z`, tone(c, 0.86))).join('') + line(`M${112 - b.s} 137 82 131M${88 + b.s} 137 118 131`, 4, tone(c, 0.75)) + collar(c)],
  ['Wetsuit', (c, k, b) => { const leg = shape(LEG(b), '#23222b') + crease('M79 322q6 4 12 0', 1.8, 0.5) + line('M80 262 78 340', 4, c); return leg + mirror(leg) + long(b, '#23222b') + shape(body(b, 256), '#23222b') + folds(b) + shape(`M${108 - b.s} 160 86 134Q100 146 114 134L${92 + b.s} 160Q100 184 ${108 - b.s} 160Z`, c) + neck(k, 'M87 106V124Q100 132 113 124V106Z') + line('M86 126Q100 137 114 126', 5) + line('M100 138V206', 1.6, '#b9bcc4'); }, 'whole'],
  ['Bikini', (c, k, b) => bare(b, k) + swimBottom(b, c) + swimTop(c, b) + line(`M${98 - b.h} 243Q100 251 ${102 + b.h} 243`, 2.6, trim(c)) + line(`M${106 - b.s} 180Q100 190 ${94 + b.s} 180`, 2.6, trim(c)), 'whole'],
  ['Bikini and sarong', (c, k, b) => bare(b, k) + swimTop(c, b) + line(`M${106 - b.s} 180Q100 190 ${94 + b.s} 180`, 2.6, trim(c)) + skirt(b, trim(c), 356, 1) + [[80, 268], [106, 262], [92, 292], [120, 298], [76, 318], [106, 326], [126, 336], [86, 344]].map(([x, y]) => flower(x, y, 5, c, GOLD)).join('') + shape(`M${98 - b.w} 203Q100 211 ${102 + b.w} 203V213Q100 221 ${98 - b.w} 213Z`, tone(trim(c), 0.9)) + `<g transform="translate(${90 + b.w} 211)">` + shape('M0 0Q-12 -8 -13 2T0 4Q12 10 13 0T0 0ZM-2 3-8 26 0 22 6 27 3 3Z', tone(trim(c), 0.85)) + '</g>', 'whole'],
  ['Swimsuit', (c, k, b) => bare(b, k) + shape(`M80 132 ${108 - b.s} 156 ${103 - b.s} 175Q${106 - b.s} 191 ${98 - b.w} 205L${97 - b.h} 254V262Q${107 - b.h} 272 92 284H108Q${93 + b.h} 272 ${103 + b.h} 262V254L${102 + b.w} 205Q${94 + b.s} 191 ${97 + b.s} 175L${92 + b.s} 156 120 132H114Q114 160 100 160T86 132Z`, c) + line(`M${105 - b.s} 184Q100 196 ${95 + b.s} 184`, 6, trim(c)) + folds(b), 'whole'],
  ['Beach cover-up', (c, k, b) => skirt(b, c, 316, 8) + short(b, c) + shape(body(b, 236), c) + folds(b) + neck(k, VEE) + line('M85 128 100 164 115 128', 4, trim(c)) + line(`M100 164 95 184M100 164 105 184`, 2, trim(c)) + dot(95, 186, 2.6, trim(c)) + dot(105, 186, 2.6, trim(c)) + line(`M${92 - b.h} 303Q100 316 ${108 + b.h} 303`, 3, trim(c)) + Array.from({ length: 13 }, (_, i) => line(`M${94 - b.h + i * ((12 + 2 * b.h) / 12)} ${314 + 9 * Math.sin((i * Math.PI) / 12)}v7`, 1.6, trim(c))).join(''), 'whole'],
  ['Cocktail dress', (c, k, b) => bare(b, k) + skirt(b, c, 322, 5) + shape(`M${103 - b.w} 208L${103 - b.s} 175 ${107 - b.s} 156 78 133H86L90 150Q100 158 110 150L114 133H122L${93 + b.s} 156 ${97 + b.s} 175 ${97 + b.w} 208Q100 214 ${103 - b.w} 208Z`, c) + folds(b) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 7, tone(c, 0.72)) + `<g transform="translate(${104 + b.w - 14} 211)">` + shape('M0 0-11-7-10 7ZM0 0 11-7 10 7ZM-2 2-6 24 1 20 6 24 2 2Z', tone(c, 0.72)) + '</g>', 'whole'],
  ['Fitted party dress', (c, k, b) => bare(b, k) + skirt(b, c, 312, -2) + shape(`M${103 - b.w} 210L${103 - b.s} 175 ${107 - b.s} 160Q92 158 112 132L${90 + b.s} 137Q${97 + b.s} 142 ${98 + b.s} 150L${97 + b.s} 175Q${94 + b.s} 191 ${97 + b.w} 210Q100 216 ${103 - b.w} 210Z`, c) + crease(`M${102 - b.w} 206Q100 200 ${98 + b.w} 190M${100 - b.w} 220Q100 214 ${102 + b.w} 204M${97 - b.h} 240Q100 232 ${102 + b.w} 220`, 2, 0.18) + Array.from({ length: 30 }, (_, i) => dot(100 + ((i * 41) % 57) - 28, 176 + i * 4.3, 1, '#fff')).join(''), 'whole'],
  // Over a vest on a woman.
  ['Open shirt', (c, k, b) => tee(b, b.woman ? trim(c) : k) + neck(k, 'M86 106V139H114V106Z') + (b.woman ? crease('M83 132Q100 152 117 132', 2, 0.22) : '') + short(b, c) + panels(b, c, 260) + shape('M85 125Q74 130 76 138L84 160 92 150Q91 138 85 125ZM115 125Q126 130 124 138L116 160 108 150Q109 138 115 125Z', tone(c, 0.92)) + [[76, 178], [80, 214], [70, 240], [124, 178], [120, 214], [130, 240]].map(([x, y]) => fill(`M${x - 7} ${y + 6}Q${x - 6} ${y - 6} ${x + 7} ${y - 7} ${x + 6} ${y + 5} ${x - 7} ${y + 6}Z`, trim(c), 'opacity=".75"')).join('')],
  ['Silky evening shirt', (c, k, b) => long(b, c) + shape(body(b, 256), c) + folds(b) + neck(k, 'M86 106V130L100 160 114 130V106Z') + crease('M100 162V258', 1.6, 0.35) + buttons(174, 250, GOLD, 102.5) + `<g fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"><path d="M${112 - b.s} 158Q${110 - b.s} 190 ${106 - b.w} 206M88 176Q86 200 90 222M${88 + b.s} 160Q${84 + b.s} 184 ${94 + b.w} 198"/></g>` + collar(c, 150)],
  ['Crop top', (c, k, b) => bare(b, k, 246) + short(b, c) + shape(body(b, 206), c) + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.22) + line(`M${99 - b.w} 205Q100 212 ${101 + b.w} 205`, 4, tone(c, 0.8))],
  ['Sleeveless crop top', (c, k, b) => bare(b, k, 246) + shape(`M80 132 75 134Q76 156 ${106 - b.s} 168L${104 - b.s} 180 ${100 - b.w} 200Q100 208 ${100 + b.w} 200L${96 + b.s} 180 ${94 + b.s} 168Q124 156 125 134L120 132Q116 154 100 154T80 132Z`, c) + line(`M${100 - b.w} 199Q100 207 ${100 + b.w} 199`, 3.4, trim(c))],
  ['Halter party dress', (c, k, b) => bare(b, k) + skirt(b, c, 306, 7) + shape(`M${103 - b.w} 208L${103 - b.s} 176 ${108 - b.s} 160 86 128H91L100 172 109 128H114L${92 + b.s} 160 ${97 + b.s} 176 ${97 + b.w} 208Q100 214 ${103 - b.w} 208Z`, c) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 6, GOLD) + crease(`M92 218 84 306M108 218 116 306`, 2, 0.16), 'whole'],
  ['Mini dress', (c, k, b) => bare(b, k) + skirt(b, c, 294, 0) + shape(`M${103 - b.w} 210L${103 - b.s} 175 ${106 - b.s} 158 ${112 - b.s} 156Q100 164 ${88 + b.s} 156L${94 + b.s} 158 ${97 + b.s} 175 ${97 + b.w} 210Q100 216 ${103 - b.w} 210Z`, c) + line(`M${114 - b.s} 158 82 133M${86 + b.s} 158 118 133`, 3, c) + folds(b) + line(`M${98 - b.h} 286Q100 297 ${102 + b.h} 286`, 4, trim(c)), 'whole'],
  // A woman wears a swim top.
  ['No shirt', (c, k, b) => bare(b, k, 246) + (b.woman ? swimTop(c, b) : crease(`M${114 - b.s} 174Q${128 - b.s} 184 97 176M${86 + b.s} 174Q${72 + b.s} 184 103 176`, 2, 0.12) + crease('M100 186V222', 1.6, 0.08))],
  ['Everyday libaas', (c, k, b) => libaas(c, k, b, [[11, trim(c)], [4, c]], (x) => line(`M${x - 5} 244h8`, 5, trim(c))) + line(hoop(b, 328, 7), 5, trim(c)), 'whole'],
  ['Dhigu hedhun', (c, k, b) => long(b, c) + skirt(b, c, 400, 6) + shape(body(b, 212), c) + folds(b) + neck(k) + crease('M94 152V204M100 150V206M106 152V204', 1.6, 0.16) + [[82, 250], [104, 244], [120, 262], [90, 284], [112, 296], [78, 312], [98, 326], [124, 330], [84, 354], [108, 362]].map(([x, y]) => `<g opacity=".55">${flower(x, y, 4, tone(c, c === '#15131a' ? 3 : 1.3), tone(c, 0.7))}</g>`).join('') + shape('M85 125Q72 132 76 146 88 154 99 145L100 138Q90 134 85 125ZM115 125Q128 132 124 146 112 154 101 145L100 138Q110 134 115 125Z', '#fffaf0') + line('M77 146Q88 153 98 146M123 146Q112 153 102 146', 1.6, '#d9cdb8') + buttons(156, 190, '#fffaf0') + line(`M${93 - b.s} 245h7`, 6, '#fffaf0') + line(hoop(b, 390, 8), 7, '#fffaf0') + line(hoop(b, 390, 8), 1.4, '#d9cdb8'), 'whole'],
  ['Hedhun buri', (c, k, b) => low(skirt(b, '#1f1c22', 312, 6)) + line(hoop(b, 298, 6) + hoop(b, 306, 6), 2.8, '#f1ede4') + line('M112 262Q120 286 118 312', 2.8, '#f1ede4') + crease('M84 262 78 308M94 264 91 314M104 264 105 314', 2, 0.5) + short(b, c, trim(c)) + shape(body(b, 262), c) + folds(b) + [[82, 160], [116, 166], [98, 186], [80, 206], [118, 210], [98, 232], [76, 244], [122, 246]].map(([x, y]) => flower(x, y, 4, trim(c), GOLD)).join('') + neck(k) + line('M84 128Q88 144 100 148 112 144 116 128', 4, trim(c)), 'whole'],
  ['White shirt and feyli', (c, k, b) => low(feyli(b)) + long(b, '#f7f5f2') + shape(body(b, 256), '#f7f5f2') + folds(b) + neck(k, 'M86 106V130L100 148 114 130V106Z') + crease('M100 150V258', 1.4, 0.3) + buttons(164, 250, '#b9b3a8', 102.5) + crease('M110 172h15v15h-15Z', 1.3, 0.25) + collar('#ffffff', 145), 'whole'],
  ['T-shirt and mundu', (c, k, b) => low(mundu(b, c)) + tee(b, '#f7f5f2') + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.22), 'whole'],
];

// ---- bottoms: `c` is the chosen colour ----
// A mundu is a man's everyday sarong, plain or checked.
const mundu = (b, c) => skirt(b, c, 392, 1) + line([284, 312, 340, 368].map((y) => hoop(b, y, 2)).join(''), 1.8, trim(c)) + line([-28, -14, 0, 14, 28].map((x) => `M${100 + x} 250V${396 - Math.abs(x) / 6}`).join(''), 1.4, trim(c)) + crease('M110 254Q116 320 109 396', 3, 0.3);
const DENIM = '#54749f';
const trousers = ({ h }, c, end = 406, wide = 0) => {
  const k = (h - 35) * 0.7;
  const one = shape(`M${97 - h} 242H101V268L98 ${end}H${72 - wide - k * 0.6}L${70 - wide - k} 330Q${95 - h} 290 ${97 - h} 242Z`, c) + crease(`M94 262Q88 272 ${100 - h + 6} 270M80 326Q88 332 96 326M76 ${end - 12}Q86 ${end - 6} 96 ${end - 12}`, 1.8, 0.18);
  return one + mirror(one);
};
const shorts = ({ h }, c, end = 322) => { const one = shape(`M${97 - h} 242H101V270L98 ${end}Q80 ${end + 5} ${94 - h} ${end - 2}Z`, c) + crease(`M94 262Q88 272 ${100 - h + 6} 270M88 280L86 ${end}`, 1.8, 0.16); return one + mirror(one); };
const BOTTOMS = [
  ['Trousers', (c, b) => trousers(b, c) + crease('M84 290V400M116 290V400', 1.4, 0.25)],
  ['Jeans', (c, b) => trousers(b, DENIM) + `<g fill="#fff" opacity=".13"><ellipse cx="83" cy="300" rx="7" ry="32"/><ellipse cx="117" cy="300" rx="7" ry="32"/></g>` + shape('M71 398H98V406H71ZM102 398H129V406H102Z', '#8ba5c8')],
  ['Shorts', (c, b) => shorts(b, c)],
  ['Denim shorts', (c, b) => shorts(b, DENIM, 316) + line(`M${97 - b.h} 316l3 3 4-2 4 4 4-3 5 3 4-3 4 2M${103 + b.h} 316l-3 3-4-2-4 4-4-3-5 3-4-3-4 2`, 1.6, '#dfe8f4') + `<g fill="#fff" opacity=".13"><ellipse cx="82" cy="286" rx="8" ry="22"/><ellipse cx="118" cy="286" rx="8" ry="22"/></g>`],
  ['Joggers', (c, b) => trousers(b, c, 396) + line('M73 396H97M103 396H127', 6, tone(c, 0.7)) + line(`M${96 - b.h} 262Q${92 - b.h} 300 72 340M${104 + b.h} 262Q${108 + b.h} 300 128 340`, 2.5, trim(c))],
  ['Knee-length skirt', (c, b) => skirt(b, c, 322, 2)],
  ['Long skirt', (c, b) => skirt(b, c, 398, 5)],
  ['Beach sarong', (c, b) => skirt(b, c, 372, 1) + [[80, 280], [108, 270], [92, 306], [122, 312], [76, 336], [106, 342], [126, 356], [86, 364]].map(([x, y]) => flower(x, y, 5, trim(c), GOLD)).join('') + crease('M112 254Q96 300 122 374', 3, 0.25)],
  ['Cargo shorts', (c, b) => shorts(b, c, 326) + shape(`M${94 - b.h} 284H80V308H${93 - b.h}ZM${106 + b.h} 284H120V308H${107 + b.h}Z`, tone(c, 0.92)) + crease(`M${94 - b.h} 291H80M${106 + b.h} 291H120`, 1.8, 0.3)],
  ['Swim shorts', (c, b) => shorts(b, c, 306) + [[78, 270], [90, 294], [112, 274], [124, 296]].map(([x, y]) => flower(x, y, 5.5, trim(c), GOLD)).join('') + line('M97 256 94 270M103 256 106 270', 1.8, '#fff')],
  ['Wide trousers', (c, b) => trousers(b, c, 408, 9) + crease('M80 280 76 402M120 280 124 402', 2, 0.2)],
  ['Leggings', (c, b) => { const one = shape(LEG(b), c) + crease('M79 322q6 4 12 0', 1.6, 0.2); return one + mirror(one); }],
  ['Black jeans', (c, b) => trousers(b, '#26232b') + line('M74 402H96M104 402H126', 3, '#4a4652')],
  ['Ripped jeans', (c, b) => trousers(b, '#7f9cc4') + `<g fill="#fff" opacity=".85"><path d="M75 318h15l-2 8H77ZM110 300h14l-2 6h-10ZM112 336h12l-1 6h-9Z"/></g>` + crease('M76 321h13M77 324h11M111 303h12M113 339h10', 0.9, 0.35)],
  ['Pleated skirt', (c, b) => skirt(b, c, 326, 12) + crease([-34, -24, -12, 0, 12, 24, 34].map((x) => `M${100 + x * 0.8} 252L${100 + x * 1.25} 330`).join(''), 2.2, 0.22)],
  ['Checked trousers', (c, b) => trousers(b, c) + `<g stroke="${trim(c)}" stroke-opacity=".5" stroke-width="1.6" fill="none"><path d="M76 280V402M90 270V402M110 270V402M124 280V402M72 290H128M72 312H128M73 334H127M74 356H126M74 378H126"/></g>`],
  ['Pencil skirt', (c, b) => skirt(b, c, 322, -2) + crease('M106 296V328', 1.8, 0.35)],
  ['Denim skirt', (c, b) => skirt(b, DENIM, 314, 1) + `<path d="M100 256V318M${98 - b.h} 308Q100 319 ${102 + b.h} 308" fill="none" stroke="#e9c27a" stroke-width="1.2" stroke-dasharray="3 2"/>` + buttons(268, 306, GOLD)],
  ['Flared jeans', (c, b) => trousers(b, DENIM, 408, 11) + `<g fill="#fff" opacity=".13"><ellipse cx="82" cy="300" rx="7" ry="30"/><ellipse cx="118" cy="300" rx="7" ry="30"/></g>`],
  ['Cropped trousers', (c, b) => trousers(b, c, 368) + crease('M84 290V362M116 290V362', 1.4, 0.25)],
  ['Frilled long skirt', (c, b) => skirt(b, c, 398, 9) + [306, 352].map((y) => line(`M${95 - b.h - (y - 300) / 12} ${y}q8 7 16 1t16 2 16-1 16 1 ${b.h > 40 ? '16 1 16-2' : '16-2'}`, 3, tone(c, 0.78))).join('')],
  ['Turned-up chinos', (c, b) => trousers(b, c, 394) + shape('M71 386H98V396H71ZM102 386H129V396H102Z', tone(c, 1.15))],
  ['Football shorts', (c, b) => shorts(b, c, 312) + line(`M${96 - b.h} 262 ${93 - b.h} 308M${104 + b.h} 262 ${107 + b.h} 308`, 4, trim(c)) + line(`M${95 - b.h} 311Q82 317 97 312M103 312Q118 317 ${105 + b.h} 311`, 3, trim(c))],
  ['Feyli', (c, b) => feyli(b)],
  ['Swim trunks', (c, b) => shorts(b, c, 292) + line(`M${96 - b.h} 260 ${94 - b.h} 288M${104 + b.h} 260 ${106 + b.h} 288`, 4, trim(c)) + line('M97 256 94 270M103 256 106 270', 1.8, '#fff')],
  ['Mini skirt', (c, b) => skirt(b, c, 298, 3)],
  ['Short shorts', (c, b) => shorts(b, c, 284) + line(`M${97 - b.h} 281Q83 287 98 283M102 283Q117 287 ${103 + b.h} 281`, 3, tone(c, 0.8))],
  ['Short denim shorts', (c, b) => shorts(b, DENIM, 282) + line(`M${97 - b.h} 281l4 3 5-2 4 4 5-3 5 3 4-3M${103 + b.h} 281l-4 3-5-2-4 4-5-3-5 3-4-3`, 1.6, '#dfe8f4')],
  ['Mundu', (c, b) => mundu(b, c)],
  ['Dark red feyli', (c, b) => feyli(b, 396, '#6b1a26')],
];

const both = (one) => one + mirror(one);
const FOOT = 'M77 398H92L95 412Q95 422 84 423 66 424 65 418 66 410 77 400Z';
const trainer = (c, mark) => both(shape('M76 392H94L97 410Q98 420 86 421 62 422 61 415 62 407 76 400Z', c) + shape('M61 414Q74 419 97 411V419Q96 426 84 426 60 427 60 420Z', '#f7f5f2') + line('M78 401 88 404M75 405 86 408', 1.8, mark) + line('M90 412 94 402', 3, mark));
const heels = (k, c) => both(shape(FOOT, k) + shape('M66 411Q78 414 95 408L95 418Q92 424 80 424 64 425 63 419Z', c, 1, 'down') + line('M93 412V426', 3, tone(c, 0.8)));
const SHOES = [
  ['White trainers', () => trainer('#f2f0ee', '#6b6f78')],
  ['Black trainers', () => trainer('#2f2d3a', '#f7f5f2')],
  ['Smart shoes', () => both(shape('M76 396H94L96 412Q96 421 86 422 62 424 61 418 62 410 76 402Z', '#4b2d20', 1, 'down') + line('M61 421Q78 426 96 418', 3) + fill('M66 412q6-5 11-5-3 5-11 5Z', '#fff', 'opacity=".35"'))],
  ['Sandals', (k) => both(shape(FOOT, k) + crease('M69 415v5M73 416v5M77 416v5', 1.2, 0.3) + line('M63 423Q78 427 96 420', 4, '#5b4030') + line('M72 409Q82 408 90 416M80 400 78 411', 4, '#8a5a35'))],
  ['Heels', (k) => heels(k, '#b3282d')],
  ['Barefoot', (k) => both(shape(FOOT, k) + crease('M69 415v6M73 416v6M77 416v6M81 416v5', 1.2, 0.3))],
  ['Red trainers', () => trainer('#d63c31', '#f7f5f2')],
  ['Blue trainers', () => trainer('#2d53b8', '#f4c22e')],
  ['Boots', () => both(shape('M74 372H96L97 412Q97 422 86 423 62 424 61 417 62 408 75 401Z', '#6b4327', 1, 'down') + line('M61 422Q78 427 97 420', 3.5) + line('M78 386h13M78 393h13M77 400h13', 1.6, '#e0c79a') + crease('M74 377H96', 2, 0.3))],
  ['Flip-flops', (k) => both(shape(FOOT, k) + crease('M69 415v5M73 416v5M77 416v5', 1.2, 0.3) + line('M63 423Q78 427 96 420', 4, '#24a3a4') + line('M71 416Q78 406 90 414', 3, '#24a3a4'))],
  ['Black heels', (k) => both(shape(FOOT, k) + shape('M66 411Q78 414 95 408L95 418Q92 424 80 424 64 425 63 419Z', '#26232b', 1, 'down') + line('M93 412V426', 3, '#26232b') + line('M76 401H93', 2.5, '#26232b'))],
  ['Flat shoes', (k) => both(shape(FOOT, k) + shape('M64 413Q72 416 80 411 88 411 95 406L96 418Q92 424 80 424 63 425 62 419Z', '#c98a5a', 1, 'down') + dot(74, 415, 2, GOLD))],
  ['Diving fins', () => both(shape('M77 398H94L96 412 88 422 50 427Q42 424 46 418L72 408Z', '#24a3a4') + crease('M54 422 78 411M62 423 84 413', 1.8, 0.3) + line('M78 402H94', 4))],
  ['Black sandals', (k) => both(shape(FOOT, k) + crease('M69 415v5M73 416v5M77 416v5', 1.2, 0.3) + line('M63 423Q78 427 96 420', 4, '#26232b') + line('M68 414 90 409M76 403H93', 3.6, '#26232b'))],
  ['White heels', (k) => heels(k, '#f7f5f2')],
  ['Gold heels', (k) => heels(k, GOLD)],
  ['Wedge sandals', (k) => both(shape(FOOT, k) + shape('M63 419Q78 422 95 408L96 424Q78 428 63 424Z', '#c9995f') + crease('M70 424l20-4M76 425l18-3', 1, 0.3) + line('M68 413Q78 408 89 413M77 402H92', 3.6, '#8a5a35'))],
  ['Ankle boots', () => both(shape('M75 382H95L96 410 94 417Q90 423 80 424 63 425 62 418 64 410 75 403Z', '#3a2a2c', 1, 'down') + line('M93 414V426', 3.6, '#23181a') + crease('M88 384V402', 1.8, 0.4))],
  ['Loafers', (k) => both(shape(FOOT, k) + shape('M62 415Q66 407 76 406 88 408 95 402L96 414Q95 422 84 423 62 425 62 415Z', '#7a4526', 1, 'down') + line('M61 422Q78 426 96 419', 2.6) + line('M71 409Q78 413 85 408', 3, '#4b2d20'))],
  ['Black smart shoes', () => both(shape('M76 396H94L96 412Q96 421 86 422 62 424 61 418 62 410 76 402Z', '#1c1a20', 1, 'down') + line('M61 421Q78 426 96 418', 3, '#000') + fill('M66 412q6-5 11-5-3 5-11 5Z', '#fff', 'opacity=".45"') + line('M80 403 89 405M78 407 87 409', 1.4, '#6b6f78'))],
  ['Football boots', () => both(shape('M76 376H94V398H76Z', '#f7f5f2') + line('M76 380H94', 3, '#2d53b8') + shape('M76 395H94L97 410Q98 420 86 421 62 422 61 416 62 407 76 400Z', '#c8e000') + line('M80 402 90 405M77 406 87 409', 1.6) + line('M66 423v2M74 424v2M84 424v2M92 422v2', 3))],
  ['Barefoot with gold anklets', (k) => both(shape(FOOT, k) + crease('M69 415v6M73 416v6M77 416v6M81 416v5', 1.2, 0.3) + line('M76 398Q85 402 94 398', 4, '#b98518') + line('M76 398Q85 402 94 398', 2.6, GOLD) + [79, 85, 91].map((x) => dot(x, 402.5, 1.5, GOLD)).join(''))],
];

// ---- the head. Hair, hats and glasses use their own smaller scale: a head from 31 to 69 across and 20 to 71 down ----
const HEAD = (markup) => `<g transform="translate(13.15 -2.1) scale(1.737 1.706)">${markup}</g>`;
const SIDES = 'M29.5 47Q27 30 34 27H66Q73 30 70.5 47L67 38Q66 32 62 31H38Q34 32 33 38Z';
const CROP = 'M29.5 45Q24 14 50 14T70.5 45Q69 35 64 31 50 35 36 31 31 35 29.5 45Z';
const LONG = 'M50 13Q76 13 77 42T83 86Q73 92 64 88H36Q27 92 17 86 23 64 23 42T50 13Z';
const PARTED = 'M50 14Q74 14 71 46 66 40 63 32 52 32 44 23 41 33 29 46 26 14 50 14Z';
const HAIR = [
  ['Short hair', 'M30.5 46Q26 26 33 19 40 10 54 11 68 13 69 24 73 32 69.5 46L68 37Q67 32 63 29 50 26 38 29 33 32 32 38Z'],
  ['Side parting', 'M29.5 45Q25 21 38 16 57 8 67 20 73 27 70.5 45 69 35 65 31 48 33 40 24 38 33 33 35 31 38 29.5 45Z'],
  ['Spiky hair', 'M29.5 45Q24 32 28 24L25 17 34 18 35 9 43 14 50 5 56 13 65 8 66 18 75 18 71 26Q75 34 70.5 45L66 32 58 34 52 29 45 34 39 29 34 34Z'],
  ['Tousled hair', 'M29.5 46Q21 42 25 35 20 27 28 23 28 13 38 15 43 7 51 11 60 6 64 14 74 13 73 23 80 28 75 35 79 42 70.5 46 71 38 65 35 60 37 56 32 50 36 45 32 40 37 35 34 30 38 29.5 46Z'],
  ['Long straight hair', PARTED, LONG],
  ['Long wavy hair', PARTED, 'M50 12Q78 12 77 38 84 46 78 54 87 62 80 70 88 80 79 88 70 94 63 87H37Q30 94 21 88 12 80 20 70 13 62 22 54 16 46 23 38 22 12 50 12Z'],
  ['Bob', 'M29 47Q24 13 50 13T71 47Q69 39 67 35H33Q31 39 29 47Z', 'M50 13Q79 13 77 44L80 66Q71 73 62 69H38Q29 73 20 66L23 44Q21 13 50 13Z'],
  ['Hair in a bun', CROP, 'M50 1Q62 1 62 11T50 21 38 11 50 1Z', ''],
  ['Ponytail', CROP, 'M62 17Q80 10 86 28T84 66Q76 62 76 50T66 30Z', 'M66 40Q80 34 84 48T82 78Q75 72 74 62T66 52Z'],
  ['Braids', PARTED, 'M24 44Q17 52 23 58 16 64 22 70 16 77 22 83L20 92H31L29 83Q35 77 29 70 35 64 30 58V44ZM76 44Q83 52 77 58 84 64 78 70 84 77 78 83L80 92H69L71 83Q65 77 71 70 65 64 70 58V44Z'],
  ['Afro', 'M29.5 47Q27 25 50 25T70.5 47Q69 38 64 35 50 31 36 35 31 38 29.5 47Z', 'M50 5Q63 1 70 11 82 13 82 26 90 36 82 46 81 59 69 60H31Q19 59 18 46 10 36 18 26 18 13 30 11 37 1 50 5Z', 'M34 30Q18 28 18 43T32 61H68Q82 58 82 43T66 30Z'],
  ['No hair', ''],
  ['Buzz cut', 'M30.6 45Q27 17.5 50 17.5T69.4 45L68 36Q66 29 60 28H40Q34 29 32 36Z'],
  ['Swept-back hair', 'M30 46Q27 34 29 25 33 8 55 8 71 9 71.5 23 72 35 70 46L68 35Q67 28 62 25 48 29 37 25 33 28 32 35Z'],
  ['Curly hair', 'M30.5 46Q27 38 30 32 22 28 27 20 26 11 36 13 39 5 48 9 55 3 61 10 71 8 71 18 78 23 71 31 74 38 69.5 46L68 36Q64 38 61 32 56 36 51 31 45 36 40 31 35 37 32 36Z'],
  ['Tied-back hair', 'M30 46Q25 14 50 14T70 46L68 35Q61 25 50 25T32 35Z', 'M50 2Q58 2 58 9T50 17 42 9 50 2Z', ''],
  ['Thinning hair', 'M30 50Q25 34 31 25L35.5 27Q33 34 32.5 46ZM70 50Q75 34 69 25L64.5 27Q67 34 67.5 46Z'],
  ['Pixie cut', 'M29.5 50Q23 12 52 12 75 13 70.5 50L68.5 41Q67 34 62 30 52 37 37 35.5 33 38 31.5 47Z'],
  ['Long curly hair', PARTED, 'M50 9Q64 4 72 14 83 16 81 28 90 35 83 45 92 54 84 63 91 75 80 80 76 91 65 86H35Q24 91 20 80 9 75 16 63 8 54 17 45 10 35 19 28 17 16 28 14 36 4 50 9Z'],
  ['Long hair with a fringe', 'M29.5 50Q24 13 50 13T70.5 50L68.5 38.5Q62 35.5 56 37.5 50 35.5 44 37.5 38 35.5 31.5 38.5Z', LONG],
  ['Low side bun', PARTED, 'M70 56Q86 54 86 67T71 81 60 68 70 56Z', ''],
  ['High ponytail', CROP, 'M48 15Q46 1 62 0 88 4 88 34 90 58 79 74 72 62 74 44 73 22 58 16Z', 'M66 40Q80 34 84 48T82 78Q75 72 74 62T66 52Z'],
  ['Half-up hair', PARTED, 'M50 0Q60 0 60 8 60 12 57 14 77 18 77 42T83 86Q73 92 64 88H36Q27 92 17 86 23 64 23 42 23 18 43 14 40 12 40 8 40 0 50 0Z', LONG],
];
// Strands that give each hairstyle some depth, in the same order.
const lock = (d) => line(d, 0.9, '#ffffff38') + `<g transform="translate(.9 .8)">${line(d, 0.9, '#00000040')}</g>`;
const LOCKS = [
  lock('M36 27Q42 19 52 18M44 29Q50 22 60 21'), lock('M40 23Q50 24 60 17M44 26Q54 29 66 25M34 28Q34 22 40 19'), lock('M34 28 32 21M43 28 42 18M51 27V11M60 28 62 15'),
  lock('M30 30Q34 23 40 26M42 20Q48 13 54 19M56 26Q62 20 68 25M44 30Q46 25 52 27'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'),
  lock('M37 33Q38 24 46 18M50 34V18M62 34Q62 24 56 18'), lock('M34 30Q40 20 49 17M50 30V18M66 30Q60 20 52 17'), lock('M36 29Q44 21 62 20M46 30Q54 24 66 25'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'),
  '', '', '', lock('M36 25Q42 15 54 13M44 26Q50 18 62 17M56 26Q62 22 67 24'), lock('M33 24Q36 18 41 21M44 17Q48 12 53 18M57 16Q62 12 65 19M47 27Q50 22 55 27M61 25Q65 22 68 28'), lock('M37 27Q42 20 48 17M50 25V17M63 27Q58 20 52 17'),
  '', lock('M38 22Q50 28 64 25M36 28Q46 32 58 29'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'), lock('M38 34Q38 24 46 18M50 35V18M62 34Q62 24 54 18'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'), lock('M36 30Q42 20 50 17M50 30V18M64 30Q58 20 52 17'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'),
];

// ---- faces ----
const eye = (x, look, lash) =>
  fill(`M${x - 10} 78.5Q${x - 6} 72.5 ${x} 72.5T${x + 10} 77.5Q${x + 6} 84 ${x} 84T${x - 10} 78.5Z`, '#fff') + dot(x + look, 77.3, 5.2, '#4a2a18') + dot(x + look, 77.3, 2.9, '#140b0b') + dot(x + look + 1.7, 75.3, 1.3, '#fff') +
  line(`M${x - 10} 78Q${x - 6} 72.4 ${x} 72.4T${x + 10} 77`, lash ? 2.8 : 2.4) + crease(`M${x - 9} 71.5Q${x} 65.5 ${x + 9} 71`, 1.3, 0.3) + crease(`M${x - 7} 86Q${x} 88.5 ${x + 7} 85.5`, 1.2, 0.09);
const eyes = (look = 0, lash = false) => eye(84.5, look, lash) + eye(115.5, look, lash) + (lash ? line('M75.5 76 71.5 72.5M77.5 73.5 74.5 69.5M124.5 76 128.5 72.5M122.5 73.5 125.5 69.5', lash) : '');
const brow = (up, thin) => { const d = `M71 ${66 - up}Q80 ${58 - up} 94 ${63 - up}L94 ${(thin ? 65.5 : 67.5) - up}Q81 ${(thin ? 61.5 : 63.5) - up} 71 ${66 - up}Z`; return (dye) => fill(d, dye) + mirror(fill(d, dye)); };
const smile = (skin, lip = tone(skin, 0.74)) => fill('M87 104Q95 101 100 103 105 101 113 104 100 109 87 104Z', lip) + fill('M89.5 105.5Q100 109 110.5 105.5 106 112 100 112T89.5 105.5Z', tone(lip, 1.16)) + line('M85.5 103Q100 110.5 114.5 103', 1.6, tone(skin, 0.36));
const grin = (skin, lip = tone(skin, 0.74)) => `<path d="M85 101Q100 105 115 101 112 114.5 100 114.5T85 101Z" fill="#5e1b20" stroke="${lip}" stroke-width="2.4" stroke-linejoin="round"/>` + fill('M87 102.5Q100 106 113 102.5 111.5 109 100 109.5T87 102.5Z', '#fff');
const LIPS = '#b8324f';
/** Two colours, half and half. */
const blend = (a, b) => `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
const lips = (skin, woman) => (woman ? blend(tone(skin, 0.8), '#c2566a') : tone(skin, 0.74));
const FACES = [
  ['Smile', 0, (w) => eyes(0, w && 1.4), (k, w) => smile(k, lips(k, w))],
  ['Big grin', 1, (w) => eyes(0, w && 1.4), (k, w) => grin(k, lips(k, w))],
  ['Smile with make-up', 2, () => eyes(0, 1.8), (k) => smile(k, LIPS), true],
  ['Grin with make-up', 2, () => eyes(0, 1.8), (k) => grin(k, LIPS), true],
  ['Laughing', 2, () => line('M75 79Q84.5 70 94 79M106 79Q115.5 70 125 79', 2.8) + crease('M73 84l-4 2M127 84l4 2', 1.4, 0.25), (k, w) => `<path d="M84 100Q100 103 116 100 114 117 100 117T84 100Z" fill="#5e1b20" stroke="${lips(k, w)}" stroke-width="2.2" stroke-linejoin="round"/>` + fill('M86.5 101.5Q100 104.5 113.5 101.5L112 106.5Q100 109 88 106.5Z', '#fff') + fill('M91 114Q100 108.5 109 114 100 118 91 114Z', '#d9606b')],
  ['Wink', 1, (w) => eye(115.5, 0, w) + line('M75 78Q84.5 83 94 78', 2.8), (k, w) => smile(k, lips(k, w)) + crease('M116 100q3 2 2 5', 1.6, 0.3)],
  ['Thoughtful', -1, (w) => eyes(2.5, w && 1.4), (k, w) => fill('M89 104Q96 101.5 100 103 104 101.5 111 104 104 110.5 100 110.5T89 104Z', w ? lips(k, w) : tone(k, 0.8)) + line('M88 105Q100 106.5 113 103', 1.6, tone(k, 0.36))],
  ['Surprised', 5, (w) => eyes(0, w && 1.4), (k, w) => `<ellipse cx="100" cy="107" rx="6" ry="7" fill="#5e1b20" stroke="${lips(k, w)}" stroke-width="2.2"/>`],
  ['Smile with pink lipstick', 1, () => eyes(0, 1.4), (k) => smile(k, '#e0608c'), true],
  ['Wink with make-up', 2, () => eye(115.5, 0, true) + line('M124.5 76 128.5 72.5M122.5 73.5 125.5 69.5', 1.8) + line('M75 78Q84.5 83 94 78M77 81 74.5 84.5M82 82.5 81 86.5', 2.2), (k) => smile(k, LIPS), true],
  ['Calm smile', 0, () => line('M75 77Q84.5 85 94 77M106 77Q115.5 85 125 77', 2.6), (k, w) => smile(k, lips(k, w))],
];
const nose = (skin) => crease('M95.5 72Q95 83 91.5 90', 2.2, 0.1) + fill('M91 91Q90 96 94.5 96.5 100 99.5 105.5 96.5 110 96 109 91 106 86 100 86T91 91Z', '#000', 'opacity=".07"') + line('M91 91.5Q90 96 94.5 96.5 100 99 105.5 96.5 110 96 109 91.5', 1.5, tone(skin, 0.66)) + `<ellipse cx="99" cy="89" rx="4" ry="4.5" fill="#fff" opacity=".09"/>`;

// Leaves a gap around the mouth, so it still shows against dark hair.
const GAP = 'M84 105.5A16 7 0 0 0 116 105.5A16 5.5 0 0 0 84 105.5Z';
const whiskers = (chin) => `M67.5 74Q71 93 83 96 92 94 100 98.5 108 94 117 96 129 93 132.5 74L133 88Q131 103 119 ${chin - 7} 109 ${chin} 100 ${chin}T81 ${chin - 7}Q69 103 67 88Z${GAP}`;
const BEARDS = [
  ['No beard', () => ''],
  ['Stubble', (c) => fill(whiskers(120), c, 'opacity=".4" fill-rule="evenodd"')],
  ['Moustache', (c) => shape('M100 97.5Q91 95 82 104.5 91 106 100 102 109 106 118 104.5 109 95 100 97.5Z', c)],
  ['Goatee', (c) => shape('M100 97.5Q90 95 84 104 83 121 100 124T116 104Q110 95 100 97.5ZM87.5 105.5A12.5 6.5 0 0 0 112.5 105.5A12.5 4.5 0 0 0 87.5 105.5Z', c, 1, 'lit', 'fill-rule="evenodd"')],
  ['Short beard', (c) => shape(whiskers(124), c, 1, 'lit', 'fill-rule="evenodd"')],
  ['Long beard', (c) => shape(whiskers(150), c, 1, 'lit', 'fill-rule="evenodd"') + crease('M92 122Q93 136 97 144M108 122Q107 136 103 144', 1.6, 0.3)],
  ['Boxed beard', (c) => shape('M67.5 80Q71 96 84 99 92 95 100 98.5 108 95 116 99 129 96 132.5 80L132 92Q129 106 118 116 109 122.5 100 122.5T82 116Q71 106 68 92ZM84 105.5A16 7 0 0 0 116 105.5A16 5.5 0 0 0 84 105.5Z', c, 1, 'lit', 'fill-rule="evenodd"')],
  ['Curled moustache', (c) => shape('M100 98Q90 95 82 103 77 105 76 99 72 107 80 109 91 109 100 102 109 109 120 109 128 107 124 99 123 105 118 103 110 95 100 98Z', c)],
];

const scarf = (c) =>
  shape('M50 10Q78 10 77 44 77 62 85 82 70 97 50 97T15 82Q23 62 23 44 22 10 50 10ZM50 25A16.5 21 0 0 0 33.5 46V51A16.5 18.5 0 0 0 66.5 51V46A16.5 21 0 0 0 50 25Z', c, 1, 'lit', 'fill-rule="evenodd"') +
  line('M34 65Q46 84 72 88M29 76Q38 88 54 91', 1.6, c === '#2f2d3a' ? '#77738a' : tone(c, 0.72));
const HEADWEAR = [
  ['Nothing on the head', () => ''],
  ['Headscarf in the colour of the clothes', (c) => scarf(c), 'all', (c) => c],
  ['Black headscarf', () => scarf('#2f2d3a'), 'all', () => '#2f2d3a'],
  ['Cream headscarf', () => scarf('#f6e6cf'), 'all', () => '#f6e6cf'],
  ['Cap', (c) => shape('M27 32Q26 9 50 9T73 32Z', c) + shape('M44 29Q66 23 86 32 87 36 82 36 64 32 27 34 26 31 28 30Z', c) + dot(50, 9, 2.4), 'top'],
  ['Straw hat', () => shape('M31 27Q32 6 50 6T69 27Z', '#f3d489') + shape('M31 21Q50 27 69 21L70 29H30Z', '#f0402c', 2) + shape('M5 32Q26 23 50 26 74 23 95 32 74 38 50 35 26 38 5 32Z', '#f3d489'), 'top'],
  ['Captain’s cap', () => shape('M29 26Q17 17 27 12 50 2 73 12 83 17 71 26Z', '#fff') + shape('M29 24Q50 19 71 24V32Q50 27 29 32Z', '#25305e') + shape('M31 31Q50 25 69 31 62 38 50 37T31 31Z', INK, 1.5) + ring(50, 17, 4.5, GOLD, 1.8) + line('M50 14.5V19.5M47.5 17.5Q50 21 52.5 17.5', 1.4), 'top'],
  ['Chef’s hat', () => shape('M32 22Q18 18 25 7 33-3 42 3 50-5 58 3 67-3 75 7 82 18 68 22Z', '#fff') + shape('M31 19Q50 24 69 19V32Q50 27 31 32Z', '#fff') + line('M43 7V15M57 7V15', 2), 'top'],
  ['Turban', (c) => shape('M27 37Q17 6 50 5T73 37Q64 27 50 22 36 27 27 37Z', c) + line('M25 28Q38 9 58 6M73 28Q64 12 44 7M27 35Q40 18 50 22', 1.4, tone(c, 0.65)), 'top'],
  ['Dive mask', () => line('M28 32H72', 6) + shape('M32 18H68Q72 18 71 25T62 34Q54 34 50 29 46 34 38 34T29 25Q28 18 32 18Z', '#25b8b4') + shape('M35 21.5H46V27Q44 30 39 30T34.5 24ZM65 21.5H54V27Q56 30 61 30T65.5 24Z', '#d6f5ff', 1.6) + line('M76 58V26Q76 16 82 12', 6) + line('M76 58V26Q76 16 82 12', 2.6, '#ffc21a')],
  ['Headphones', () => line('M27 46Q23 9 50 9T73 46', 7) + line('M27 46Q23 9 50 9T73 46', 2.5, '#fff') + shape('M22 41Q30 39 31 43V56Q30 60 22 58ZM78 41Q70 39 69 43V56Q70 60 78 58Z', '#f0402c')],
  ['Crown', () => shape('M30 27 26 7 38 15 50 3 62 15 74 7 70 27Q50 21 30 27Z', '#ffc21a') + dot(50, 17, 2.6, '#f0402c') + dot(37, 20, 1.9, '#2b4fe0') + dot(63, 20, 1.9, '#2b4fe0')],
  ['Patterned headscarf', (c) => scarf(c) + [[27, 34], [31, 20], [44, 13.5], [58, 14], [69, 22], [73, 36], [27, 52], [73, 54], [26, 68], [40, 80], [54, 82], [68, 74], [77, 72]].map(([x, y]) => flower(x, y, 1.9, trim(c), GOLD)).join(''), 'all', (c) => c],
  ['Sky blue headscarf', () => scarf('#8fd0f0'), 'all', () => '#8fd0f0'],
  ['Cap worn backwards', (c) => shape('M27 33Q26 9 50 9T73 33Q50 26 27 33Z', c) + shape('M42 28Q50 20 58 28L57 30Q50 27 43 30Z', '#000000') + crease('M50 9V22M36 13Q33 20 33 30M64 13Q67 20 67 30', 1, 0.25) + dot(50, 9, 2), 'top'],
  ['Woolly hat', (c) => shape('M28 30Q27 7 50 7T72 30Z', c) + crease('M37 11Q34 18 35 27M50 7V27M63 11Q66 18 65 27', 1.4, 0.2) + shape('M27 25Q50 20 73 25V34Q50 29 27 34Z', tone(c, 0.8)) + dot(50, 6, 4.5, trim(c)), 'top'],
  ['Bucket hat', (c) => shape('M33 26 36 9Q50 5 64 9L67 26Z', c) + shape('M33 23Q50 28 67 23L79 36Q50 30 21 36Z', tone(c, 0.88)), 'top'],
  ['Prayer cap', () => shape('M30 31Q29 11 50 11T70 31Q50 25 30 31Z', '#f7f5f2') + line('M31 27Q50 21 69 27', 0.9, '#b9a36a') + [35, 42, 50, 58, 65].map((x) => dot(x, 20 - (15 - Math.abs(x - 50)) / 6, 1, '#b9a36a')).join(''), 'top'],
  ['Flower crown', () => [[30, 32], [35, 25.5], [42, 21.5], [50, 20], [58, 21.5], [65, 25.5], [70, 32]].map(([x, y], i) => dot(x + 3, y + 1, 2.5, '#2f8a55') + flower(x, y, 3, ['#ff7f96', '#fff', '#ffb35c'][i % 3])).join('')],
  ['Reception headset', () => line('M29 46Q25 12 50 12T71 46', 2.6) + shape('M24 42Q30 40 31 44V54Q30 57 24 56Z', '#2f2d3a') + line('M28 56Q31 67 42 67', 1.5) + dot(43, 67, 2.2)],
  ['White headscarf', () => scarf('#ffffff'), 'all', () => '#ffffff'],
  ['Rose headscarf', () => scarf('#d98a9c'), 'all', () => '#d98a9c'],
  ['Headscarf with a band', (c) => scarf(c) + line('M33.5 45Q34 26 50 26T66.5 45', 3.2, trim(c)), 'all', (c) => c],
  ['Headband', (c) => line('M29.5 33Q34 15 50 15T70.5 33', 5, tone(c, 0.7)) + line('M29.5 33Q34 15 50 15T70.5 33', 3.8, c)],
  ['Bow in the hair', (c) => shape('M66 17 53 9Q51 16 54 23ZM66 17 80 10Q82 18 78 25Z', c) + shape('M66 17 60 31 66 29 71 32Z', tone(c, 0.85)) + dot(66, 17, 2.8, tone(c, 0.8))],
  ['Wide sun hat', (c) => shape('M32 27Q32 8 50 8T68 27Z', '#fbe9d3') + shape('M32 21Q50 27 68 21L69 29H31Z', c) + shape('M0 36Q22 23 50 26 78 23 100 36 78 40 50 36 22 40 0 36Z', '#fbe9d3') + flower(66, 25, 4, trim(c)), 'top'],
  ['Panama hat', () => shape('M32 27 35 9Q43 5 50 9 57 5 65 9L68 27Z', '#f4eee0') + shape('M33 20Q50 25 67 20L68 28H32Z', '#26232b') + shape('M17 30Q32 24 50 26 68 24 83 30 68 36 50 33 32 36 17 30Z', '#f4eee0'), 'top'],
  ['Flat cap', () => shape('M27 33Q23 13 46 11 72 9 74 31Q50 24 27 33Z', '#6b6f78') + shape('M27 33Q50 23 75 31 72 35 50 32 34 34 27 33Z', '#54575f') + crease('M34 16Q44 22 44 28M56 12Q58 20 58 26', 1, 0.25), 'top'],
  ['Head wrap', () => shape('M28 34Q25 11 50 11T72 34Q50 26 28 34Z', '#f7f5f2') + shape('M27 27Q50 17 73 27V35Q50 25 27 35Z', '#1f1c22') + line('M28 31Q50 21 72 31', 1.3, '#f1ede4') + shape('M70 28 82 23 80 31 85 38 72 34Z', '#1f1c22') + crease('M40 14Q36 18 35 23M58 13Q63 17 64 23', 1, 0.3), 'top'],
  ['Thaakihaa', (c) => shape('M31 32Q30 10 50 10T69 32Q50 25 31 32Z', c) + line('M31.5 28Q50 21 68.5 28', 2, trim(c)) + [35, 42.5, 50, 57.5, 65].map((x) => fill(`M${x} ${15.5 + Math.abs(x - 50) / 6}l2.500 3-2.500 3-2.500-3Z`, trim(c))).join(''), 'top'],
  ['Palm leaf hat', () => shape('M50 1 97 33Q74 40 50 36T3 33Z', '#dcc07c') + crease('M50 2 20 35M50 2 36 36M50 2V36M50 2 64 36M50 2 80 35', 1, 0.28) + crease('M27 18Q50 25 73 18M14 27Q50 35 86 27', 1, 0.28), 'top'],
  ['Bun cover', () => shape('M66 20Q70 8 81 12 91 17 87 28 81 37 71 32 65 28 66 20Z', '#b3282d') + line('M69 17Q76 23 74 32M76 12Q83 20 82 33', 1.6, GOLD) + line('M66 21Q66 29 72 32.5', 3.2, GOLD) + dot(79, 22, 2, GOLD)],
  ['Lace veil', () => shape('M32 25Q36 11 50 11T68 25Q80 40 83 76 77 82 73 77 74 48 65 27 50 19 35 27 26 48 27 77 23 82 17 76 20 40 32 25Z', '#fffaf0') + [[22, 72], [24, 58], [26, 46], [30, 34], [78, 72], [76, 58], [74, 46], [70, 34]].map(([x, y]) => dot(x, y, 1.1, '#d9cdb8')).join('') + [38, 44, 50, 56, 62].map((x) => ring(x, 17.5 + Math.abs(x - 50) / 3, 1.5, '#fff', 0.4)).join('')],
];

const GLASSES = [
  ['No glasses', ''],
  ['Round glasses', ring(41, 47, 7.5, 'none', 2.2) + ring(59, 47, 7.5, 'none', 2.2) + line('M48.5 46h3M33.5 46 30 45M66.5 46 70 45', 2.2)],
  ['Square glasses', `<rect x="33" y="41" width="15" height="12" rx="2.5" fill="none" stroke="${INK}" stroke-width="2.8"/><rect x="52" y="41" width="15" height="12" rx="2.5" fill="none" stroke="${INK}" stroke-width="2.8"/>` + line('M48 45.5h4M33 45 30 44M67 45 70 44', 2.6)],
  ['Sunglasses', shape('M32 42H48V48Q47 54 40 54T32 47ZM52 42H68V47Q67 54 60 54T52 48Z', '#241722', 2) + line('M46 43h8M32 43.5 30 43M68 43.5 70 43', 2.6) + line('M36 45.5h5M56 45.5h5', 1.8, '#fff')],
  ['Aviators', shape('M32 42H48Q49 55 40 55T32 42ZM52 42H68Q69 55 60 55T52 42Z', '#ff9a4d', 2) + line('M47 43h6M47 46.5h6', 1.8) + line('M36 45.5l4 4M56 45.5l4 4', 1.8, '#fff')],
  ['Heart glasses', shape('M40.5 55 32 47Q31 41 36 41 39.5 41 40.5 44 41.5 41 45 41 50 41 49 47ZM59.5 55 51 47Q50 41 55 41 58.5 41 59.5 44 60.5 41 64 41 69 41 68 47Z', '#ff5fa0', 2)],
  ['Cat-eye glasses', `<path d="M30.5 41Q40 41 47.5 44 48 54 40 54T32 45ZM69.5 41Q60 41 52.5 44 52 54 60 54T68 45Z" fill="none" stroke="#8e1f3a" stroke-width="2" stroke-linejoin="round"/>` + line('M47.5 45.5h5', 1.8, '#8e1f3a')],
  ['Sports sunglasses', shape('M31 42Q50 39 69 42 70 52 61 53 54 53 50 48 46 53 39 53 30 52 31 42Z', '#2ca6d8', 2) + line('M31 42Q50 39 69 42', 1.6) + line('M36 45.5 42 45M57 45 63 45.5', 1.4, '#fff')],
  ['Large sunglasses', `<rect x="30.5" y="39.5" width="18" height="16.5" rx="7" fill="#4a2a35" stroke="#2a1a1c" stroke-width="1.6"/><rect x="51.5" y="39.5" width="18" height="16.5" rx="7" fill="#4a2a35" stroke="#2a1a1c" stroke-width="1.6"/>` + line('M48 45h4', 2.2) + line('M35 44l5-1M56 44l5-1', 1.8, '#ffffff99')],
  ['Half-rim glasses', line('M33 42.5H47.5M52.5 42.5H67', 3.6) + `<path d="M34 43Q34 53.5 41 53.5T47.5 43M52.5 43Q52.5 53.5 60 53.5T66 43" fill="none" stroke="#b9bcc4" stroke-width="1.3"/>` + line('M47 45h6', 1.6, '#b9bcc4')],
];

const beads = (d, color, w = 5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 0.8}" stroke-linecap="round" stroke-dasharray="0 ${w}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0 ${w}"/>`;
// On the ears or in the hair, in the scale of the head. A headscarf covers the ears.
const both2 = (d, w, color) => line(d, w) + line(d, w * 0.55, color);
const EARS = [
  ['Nothing on the ears', ''],
  ['Gold hoops', both2('M28 54q-4 7 0 8 4-1 1-8M72 54q4 7 0 8-4-1-1-8', 2.6, GOLD), 'ears'],
  ['Silver hoops', both2('M28 54q-4 7 0 8 4-1 1-8M72 54q4 7 0 8-4-1-1-8', 2.6, '#dfe3ea'), 'ears'],
  ['Pearl earrings', ring(29, 55.5, 2.2, '#fffaf0', 0.5) + ring(71, 55.5, 2.2, '#fffaf0', 0.5), 'ears'],
  ['Diamond studs', ring(29, 53.5, 1.5, '#d8f3ff', 0.6) + ring(71, 53.5, 1.5, '#d8f3ff', 0.6), 'ears'],
  ['Long earrings', line('M29 54V63M71 54V63', 0.8, GOLD) + shape('M29 60 31.5 65 29 69 26.5 65ZM71 60 73.5 65 71 69 68.5 65Z', '#24a3a4'), 'ears'],
  ['Earbuds', line('M31 49V54M69 49V54', 2.2, '#f7f5f2') + dot(31, 48, 2, '#f7f5f2') + dot(69, 48, 2, '#f7f5f2'), 'ears'],
  ['Flower in the hair', `<g stroke="${INK}" stroke-opacity=".4" stroke-width=".5">${flower(71, 33, 5, '#ff5fa0')}</g>`],
  ['Stud in one ear', ring(70.8, 51.8, 1.6, '#d8f3ff', 0.7), 'ears'],
  ['Pearl drops', line('M29 54V60M71 54V60', 0.8, GOLD) + ring(29, 62, 2.6, '#fffaf0', 0.5) + ring(71, 62, 2.6, '#fffaf0', 0.5), 'ears'],
  ['Gold bell earrings', dot(29, 54.5, 1.8, GOLD) + dot(71, 54.5, 1.8, GOLD) + shape('M29 57Q25 59 24.5 65H33.5Q33 59 29 57ZM71 57Q67 59 66.5 65H75.5Q75 59 71 57Z', GOLD) + [26, 29, 32, 68, 71, 74].map((x) => dot(x, 66.5, 0.9, '#d63c31')).join(''), 'ears'],
  ['Hair clips', line('M65 24 70 32M62.5 25.5 68 34', 1.8, GOLD)],
];

// Around the neck. These have a scale of their own, with the neck at 79 down.
const NECKS = [
  ['Nothing around the neck', ''],
  ['Pearl necklace', beads('M38 80Q50 99 62 80', '#fff', 4)],
  ['Gold chain', both2('M37 80Q50 104 63 80', 2.4, GOLD) + ring(50, 93, 3, GOLD, 0.7)],
  ['Silver chain', both2('M38 80Q50 99 62 80', 2.4, '#dfe3ea')],
  ['Shell necklace', line('M37 80Q50 102 63 80', 1, '#5b4030') + [[41, 85.5], [45, 89], [55, 89], [59, 85.5]].map(([x, y]) => ring(x, y, 1.8, '#fbe9d3', 0.5)).join('') + shape('M50 89Q56 91 54 96L50 98 46 96Q44 91 50 89Z', '#ffd2b8') + crease('M50 90V97M48 91 48.5 96M52 91 51.5 96', 0.6, 0.3)],
  ['Flower garland', `<g stroke="${INK}" stroke-opacity=".4" stroke-width=".5">${[[31, 84], [34, 93], [42, 100], [51, 102], [60, 99], [67, 92], [69, 83]].map(([x, y], i) => flower(x, y, 4, ['#ff5fa0', '#fff', '#ff8a3d'][i % 3])).join('')}</g>`],
  ['Name tag', both2('M36 80 50 97 64 80', 2.6, '#ffc21a') + shape('M43 96H57V107H43Z', '#fff') + dot(50, 100, 1.8, '#6b6f78') + line('M46.5 104.5h7', 1, '#6b6f78')],
  ['Camera', line('M35 80 41 95M65 80 59 95', 2) + shape('M36 93H43L45 90H55L57 93H64V106H36Z', '#4a4458') + ring(50, 99, 4.6, '#8fd3f4', 1.5) + dot(60, 96, 1.3, '#f0402c')],
  ['Neck scarf', shape('M38 77Q50 90 62 77L64 82Q50 97 36 82Z', '#d63c31') + shape('M48 88 43 101 50 98 53 103 53 88Z', '#d63c31') + [[42, 84], [50, 88], [58, 84], [48, 95]].map(([x, y]) => dot(x, y, 0.9, '#fff')).join('')],
  ['Whistle', both2('M37 80 50 97 63 80', 1.8, '#d63c31') + shape('M46 97H58V100H54Q54 105 50 105T46 100Z', '#f4c22e')],
  ['Gold medal', line('M39 80 49 98M61 80 51 98', 3.4, '#2d53b8') + ring(50, 101, 5, GOLD, 0.7) + `<path d="M50 97.8l1 2.2 2.3.2-1.8 1.5.6 2.3-2.1-1.3-2.1 1.3.6-2.3-1.8-1.5 2.3-.2Z" fill="#fff3c4"/>`],
  ['Binoculars', line('M36 80 43 93M64 80 57 93', 1.8) + shape('M42 91H48V95H52V91H58L60 104H51V99H49V104H40Z', '#3b3a45') + line('M41 104H48M52 104H59', 1.4, '#8fd3f4')],
  ['Heart pendant', line('M38 80Q50 100 62 80', 0.9, GOLD) + shape('M50 98 45 93Q44 89 47.5 89 49.5 89 50 91 50.5 89 52.5 89 56 89 55 93Z', '#d63c31')],
  ['Choker', line('M41.5 77Q50 83 58.5 77', 3, '#26232b') + ring(50, 81, 1.6, GOLD, 0.5)],
  ['Layered necklaces', line('M40 79Q50 93 60 79M38 80Q50 103 62 80M36 81Q50 114 64 81', 1.1, GOLD) + ring(50, 86, 1.4, '#24a3a4', 0.4) + ring(50, 91.5, 1.5, '#fffaf0', 0.4) + ring(50, 97.5, 2.4, GOLD, 0.5)],
  ['Dog tags', line('M38 80Q50 106 62 80', 1.1, '#7b7f88') + `<rect x="46" y="92" width="6" height="10" rx="2.5" fill="#b9bcc4" stroke="#6b6f78" stroke-width=".8" transform="rotate(12 49 97)"/><rect x="49" y="92" width="6" height="10" rx="2.5" fill="#dfe3ea" stroke="#6b6f78" stroke-width=".8" transform="rotate(-8 52 97)"/>`],
  ['Wooden beads', beads('M37 80Q50 104 63 80', '#8a5a35', 4)],
  ['Fattaru bai', both2('M36 81Q50 108 64 81', 2.2, GOLD) + both2('M35 82Q50 126 65 82', 2.2, GOLD) + [[40, 95], [45, 101], [50, 103.5], [55, 101], [60, 95]].map(([x, y]) => ring(x, y, 2.3, GOLD, 0.6)).join('')],
];

// Carried in the hand or worn on the arm. `x` is the middle of the hand that hangs down, at 266 down. The second drawing
// goes behind the person.
const ITEMS = [
  ['Empty hands', () => ''],
  ['Gold watch', (x) => line(`M${x - 6} 248H${x + 5}`, 4, GOLD) + ring(x, 248, 4.5, '#fffaf0', 1.2) + line(`M${x} 246V248H${x + 2}`, 0.9)],
  ['Smart watch', (x) => line(`M${x - 6} 248H${x + 5}`, 5, '#2f2d3a') + `<rect x="${x - 4.5}" y="243" width="9" height="10" rx="2.5" fill="#15131a" stroke="#7b7f88"/>` + line(`M${x - 2} 249l1.5-3 1.5 3 1-1.5`, 0.9, '#4be08a')],
  ['Bracelets', (x) => line(`M${x - 6} 242Q${x} 245 ${x + 5} 242`, 2.4, GOLD) + line(`M${x - 6} 246Q${x} 249 ${x + 5} 246`, 2.4, '#24a3a4') + line(`M${x - 6} 250Q${x} 253 ${x + 5} 250`, 2.4, GOLD)],
  ['Handbag', (x) => line(`M${x - 11} 300Q${x - 8} 268 ${x} 270T${x + 11} 300`, 3, '#7a2f3f') + shape(`M${x - 17} 297H${x + 17}L${x + 20} 326Q${x} 331 ${x - 20} 326Z`, '#a63d53') + shape(`M${x - 17} 297H${x + 17}L${x + 12} 309H${x - 12}Z`, '#8c3146') + dot(x, 309, 2.2, GOLD)],
  ['Backpack', (x, b) => line(`M${112 - b.s} 137Q${116 - b.s} 170 ${108 - b.w} 208M${88 + b.s} 137Q${84 + b.s} 170 ${92 + b.w} 208`, 7, '#2f6b52') + crease(`M${113 - b.s} 172h6M${81 + b.s} 172h6`, 2, 0.4), (b) => shape(`M${106 - b.s} 128Q100 108 ${94 + b.s} 128L${98 + b.s} 232Q100 244 ${102 - b.s} 232Z`, '#3b8063')],
  ['Clipboard', (x) => `<g transform="rotate(-8 ${x} 270)">` + shape(`M${x - 16} 262H${x + 14}V302H${x - 16}Z`, '#a9713f') + fill(`M${x - 13} 267H${x + 11}V299H${x - 13}Z`, '#fff') + line(`M${x - 9} 275H${x + 7}M${x - 9} 281H${x + 7}M${x - 9} 287H${x + 3}`, 1.4, '#7b7f88') + shape(`M${x - 6} 259H${x + 4}V265H${x - 6}Z`, '#b9bcc4') + '</g>'],
  ['Coffee', (x) => shape(`M${x - 8} 256H${x + 8}L${x + 6} 284H${x - 6}Z`, '#f7f5f2') + shape(`M${x - 7.5} 264H${x + 7.5}L${x + 6.5} 276H${x - 6.5}Z`, '#a9713f') + shape(`M${x - 9.5} 252H${x + 9.5}V257H${x - 9.5}Z`, '#4b2d20')],
  ['Coconut drink', (x) => line(`M${x + 2} 260 ${x + 9} 240`, 2.4, '#ff5fa0') + shape(`M${x - 14} 262Q${x - 15} 286 ${x} 286T${x + 14} 262Z`, '#6e4a2c') + `<ellipse cx="${x}" cy="262" rx="14" ry="4.5" fill="#fff" stroke="#6e4a2c" stroke-width="1.5"/>` + flower(x - 9, 259, 4, '#ff7f96')],
  ['Room key card', (x) => `<g transform="rotate(-14 ${x} 278)">` + shape(`M${x - 10} 272H${x + 10}V300H${x - 10}Z`, '#26406f') + line(`M${x - 6} 291H${x + 6}`, 1.6, '#fff') + `<circle cx="${x}" cy="281" r="3" fill="none" stroke="${GOLD}" stroke-width="1.8"/>` + '</g>'],
  ['Walkie-talkie', (x) => line(`M${x - 5} 262V240`, 3) + shape(`M${x - 9} 258H${x + 8}V290H${x - 9}Z`, '#2f2d3a') + fill(`M${x - 6} 262H${x + 5}V269H${x - 6}Z`, '#8fe0b0') + crease(`M${x - 5} 276H${x + 4}M${x - 5} 280H${x + 4}M${x - 5} 284H${x + 4}`, 1.5, 0.6)],
  ['Phone', (x) => `<g transform="rotate(-10 ${x} 272)"><rect x="${x - 8}" y="254" width="16" height="31" rx="3" fill="#15131a"/><rect x="${x - 6.5}" y="257" width="13" height="25" rx="1" fill="#7cc4f0"/></g>` + dot(x - 1, 266, 2.5, '#fff')],
  ['Suitcase', (x) => line(`M${x - 7} 332V276H${x + 7}V332`, 3, '#7b7f88') + shape(`M${x - 20} 330Q${x - 20} 326 ${x - 16} 326H${x + 16}Q${x + 20} 326 ${x + 20} 330V414Q${x + 20} 418 ${x + 16} 418H${x - 16}Q${x - 20} 418 ${x - 20} 414Z`, '#24a3a4') + crease(`M${x - 11} 332V412M${x} 332V412M${x + 11} 332V412`, 2.4, 0.22) + dot(x - 13, 421, 4) + dot(x + 13, 421, 4)],
  ['Umbrella', (x) => line(`M${x} 262V252Q${x} 244 ${x - 8} 245`, 4, '#8a5a35') + shape(`M${x - 5} 274Q${x - 9} 320 ${x} 372 ${x + 9} 320 ${x + 5} 274Z`, '#d63c31') + line(`M${x} 372V382`, 2.5, '#7b7f88') + crease(`M${x - 2} 278 ${x} 366`, 1.5, 0.3)],
  ['Bunch of flowers', (x) => shape(`M${x - 13} 252 ${x} 296 ${x + 13} 252Z`, '#fbe9d3') + [[-11, 246, '#ff5fa0'], [0, 240, '#ffc21a'], [11, 246, '#fff'], [-5, 252, '#ff8a3d'], [6, 252, '#ff5fa0']].map(([dx, y, c]) => dot(x + dx + 4, y + 4, 4, '#2f8a55') + flower(x + dx, y, 5, c, '#8a5a35')).join('')],
  ['Surfboard', () => '', (b) => { const x = 92 - b.s; return shape(`M${x} 96Q${x + 25} 150 ${x + 22} 290 ${x + 18} 400 ${x} 424 ${x - 18} 400 ${x - 22} 290 ${x - 25} 150 ${x} 96Z`, '#fbe9d3') + line(`M${x} 102V420`, 1.5, '#8a5a35') + line(`M${x - 21} 210H${x + 21}M${x - 22} 222H${x + 22}`, 6, '#ff7f50') + line(`M${x - 22} 236H${x + 22}`, 4, '#24a3a4'); }],
  ['Evening bag', (x) => line(`M${x - 11} 288Q${x - 2} 262 ${x + 11} 288`, 1.5, GOLD) + shape(`M${x - 16} 286H${x + 16}V306H${x - 16}Z`, '#2f2d3a') + shape(`M${x - 16} 286H${x + 16}L${x} 299Z`, '#4a4652') + dot(x, 298, 2.2, GOLD)],
  ['Beach bag', (x) => line(`M${x - 12} 302Q${x - 8} 266 ${x} 268T${x + 12} 302`, 3, '#8a5a35') + shape(`M${x - 21} 298H${x + 21}L${x + 16} 338Q${x} 342 ${x - 16} 338Z`, '#e8cf9a') + line(`M${x - 19} 310H${x + 19}M${x - 18} 320H${x + 18}`, 4, '#24a3a4') + flower(x + 8, 330, 3.6, '#ff7f96')],
  ['Hand fan', (x) => shape(`M${x} 268 ${x - 27} 292Q${x - 14} 312 ${x} 312T${x + 27} 292Z`, '#ee93b5') + crease([-18, -9, 0, 9, 18].map((d) => `M${x} 268 ${x + d} ${308 - Math.abs(d) / 3}`).join(''), 1.4, 0.35) + dot(x, 268, 2, GOLD)],
  ['Briefcase', (x) => line(`M${x - 6} 288V280H${x + 6}V288`, 3.4, '#3a2418') + shape(`M${x - 22} 287H${x + 22}V318H${x - 22}Z`, '#6b4327') + shape(`M${x - 22} 287H${x + 22}V300H${x - 22}Z`, '#7d5232') + fill(`M${x - 13} 298h5v5h-5ZM${x + 8} 298h5v5h-5Z`, GOLD)],
  ['Leather watch', (x) => line(`M${x - 6} 248H${x + 5}`, 5, '#5b3420') + ring(x, 248, 4.8, '#1d2f52', 1.4) + line(`M${x} 245.5V248L${x + 2} 249.5`, 0.9, '#fff')],
  ['Football', (x) => ring(x - 1, 294, 14, '#f7f5f2', 1.4) + fill(`M${x - 1} 287l6.500 4.700-2.500 7.600h-8l-2.500-7.600Z`, INK) + line(`M${x - 1} 287V280.500M${x + 5.5} 291.700l6-2M${x + 3} 299.300l4 5.500M${x - 5} 299.300l-4 5.500M${x - 7.5} 291.700l-6-2`, 1.4)],
  ['Beach towel', (x) => shape(`M${x - 15} 268Q${x} 262 ${x + 13} 268V326H${x - 15}Z`, '#f7f5f2') + [280, 294, 308].map((y) => fill(`M${x - 15} ${y}H${x + 13}v7H${x - 15}Z`, '#24a3a4')).join('') + crease(`M${x - 4} 268V326`, 2, 0.2) + shape(`M${x - 12} 262Q${x} 257 ${x + 10} 262L${x + 8} 271H${x - 11}Z`, '#e4e0d8')],
  ['Thick gold bangles', (x) => [240, 245.5, 251].map((y) => line(`M${x - 7} ${y}Q${x} ${y + 3} ${x + 6} ${y}`, 5, '#b98518') + line(`M${x - 7} ${y}Q${x} ${y + 3} ${x + 6} ${y}`, 3.4, GOLD)).join('')],
  ['Bodu beru drum', (x) => line(`M${x - 12} 284Q${x} 258 ${x + 12} 284`, 2.4, '#c9a56b') + shape(`M${x - 15} 282H${x + 15}Q${x + 22} 312 ${x + 13} 342H${x - 13}Q${x - 22} 312 ${x - 15} 282Z`, '#8a4f2a') + line(`M${x - 15} 284 ${x - 8} 340 ${x - 2} 284 ${x + 4} 340 ${x + 9} 284 ${x + 13} 338`, 1.5, '#e8cf9a') + line(`M${x - 18} 304Q${x} 309 ${x + 18} 304`, 3, '#1f1c22') + `<ellipse cx="${x}" cy="282" rx="15" ry="4.500" fill="#f1e2c4" stroke="#6b4327" stroke-width="1.5"/>`],
];

const named = (list) => list.map(([name]) => name);

// Choices made for a man or a woman, in the order the join page shows them: Maldivian clothes first. Everything else suits both. The join page shows these first and hides the other
// ones behind a button, so a player can still pick any of them.
const FOR_MEN = {
  beard: named(BEARDS).slice(1),
  hair: ['Short hair', 'Side parting', 'Spiky hair', 'Buzz cut', 'Swept-back hair', 'Curly hair', 'Tied-back hair', 'Thinning hair'],
  wear: ['Head wrap', 'Thaakihaa', 'Palm leaf hat', 'Turban', 'Prayer cap', 'Panama hat', 'Flat cap'],
  top: ['White shirt and feyli', 'T-shirt and mundu', 'Suit and tie', 'Waistcoat and bow tie', 'Kurta', 'Linen shirt', 'Shirt and tie', 'Three-piece suit', 'Dinner jacket', 'Basketball vest', 'Thobe', 'Safari shirt', 'Open shirt', 'Silky evening shirt', 'No shirt'],
  bottom: ['Feyli', 'Mundu', 'Dark red feyli', 'Swim trunks', 'Cargo shorts', 'Swim shorts', 'Turned-up chinos', 'Football shorts'],
  shoes: ['Smart shoes', 'Loafers', 'Black smart shoes', 'Football boots'],
  glasses: ['Half-rim glasses'], ear: ['Stud in one ear'], neck: ['Dog tags', 'Wooden beads'], item: ['Briefcase', 'Leather watch', 'Football', 'Bodu beru drum'],
};
const FOR_WOMEN = {
  face: FACES.filter(([, , , , made]) => made).map(([name]) => name),
  hair: ['Long straight hair', 'Long wavy hair', 'Bob', 'Hair in a bun', 'Ponytail', 'Braids', 'Pixie cut', 'Long curly hair', 'Long hair with a fringe', 'Low side bun', 'High ponytail', 'Half-up hair'],
  wear: ['Bun cover', 'Lace veil', ...named(HEADWEAR).filter((name) => /headscarf/i.test(name)), 'Flower crown', 'Headband', 'Bow in the hair', 'Wide sun hat'],
  top: ['Dhivehi libaas', 'Everyday libaas', 'Dhigu hedhun', 'Hedhun buri', 'Blouse', 'Summer dress', 'Long dress', 'Cardigan', 'Sari', 'Party dress', 'Abaya', 'Flowery long dress', 'Wrap top', 'Frilled top', 'Fitted jacket and blouse', 'Front desk dress', 'Long tunic', 'Modest swimsuit', 'Evening gown', 'Jumpsuit', 'Bikini', 'Bikini and sarong', 'Swimsuit', 'Beach cover-up', 'Cocktail dress', 'Fitted party dress', 'Halter party dress', 'Mini dress', 'Crop top', 'Sleeveless crop top'],
  bottom: ['Knee-length skirt', 'Long skirt', 'Pleated skirt', 'Leggings', 'Wide trousers', 'Pencil skirt', 'Denim skirt', 'Flared jeans', 'Cropped trousers', 'Frilled long skirt', 'Mini skirt', 'Short shorts', 'Short denim shorts'],
  shoes: ['Barefoot with gold anklets', 'Heels', 'Black heels', 'Flat shoes', 'White heels', 'Gold heels', 'Wedge sandals', 'Ankle boots'],
  glasses: ['Heart glasses', 'Cat-eye glasses', 'Large sunglasses'],
  ear: ['Gold hoops', 'Silver hoops', 'Pearl earrings', 'Long earrings', 'Flower in the hair', 'Pearl drops', 'Gold bell earrings', 'Hair clips'],
  neck: ['Fattaru bai', 'Pearl necklace', 'Heart pendant', 'Choker', 'Layered necklaces'],
  item: ['Thick gold bangles', 'Bodu beru drum', 'Handbag', 'Evening bag', 'Beach bag', 'Hand fan'],
};
export const isOutfit = (a) => Boolean(TOPS[a.top][2]); // A dress or a suit that leaves nothing to see of the bottoms.
export const coversEars = (a) => HEADWEAR[a.wear][2] === 'all';
export const isWoman = (a) => Boolean(BUILDS[a.build][1].woman);

// Colours show as plain swatches on the join page. `tab` groups the parts there, and `view` picks what each choice shows.
export const PEOPLE_PARTS = [
  { key: 'build', tab: 'Body', label: 'Build', names: named(BUILDS), view: 'full' },
  { key: 'skin', tab: 'Body', label: 'Skin', swatches: SKINS },
  { key: 'face', tab: 'Face', label: 'Face', names: named(FACES), view: 'face' },
  { key: 'beard', tab: 'Face', label: 'Beard', names: named(BEARDS), view: 'face' },
  { key: 'hair', tab: 'Hair', label: 'Hair', names: named(HAIR) },
  { key: 'dye', tab: 'Hair', label: 'Hair colour', swatches: DYES },
  { key: 'wear', tab: 'Hats', label: 'Hat', names: named(HEADWEAR) },
  { key: 'top', tab: 'Tops', label: 'Top', names: named(TOPS), view: 'top' },
  { key: 'cloth', tab: 'Tops', label: 'Top colour', swatches: CLOTHS },
  { key: 'bottom', tab: 'Bottoms', label: 'Bottoms', names: named(BOTTOMS), view: 'legs' },
  { key: 'lower', tab: 'Bottoms', label: 'Bottoms colour', swatches: LOWERS },
  { key: 'shoes', tab: 'Shoes', label: 'Shoes', names: named(SHOES), view: 'legs' },
  { key: 'glasses', tab: 'Glasses', label: 'Glasses', names: named(GLASSES), view: 'face' },
  { key: 'ear', tab: 'Extras', label: 'Ears', names: named(EARS) },
  { key: 'neck', tab: 'Extras', label: 'Neck', names: named(NECKS), view: 'upper' },
  { key: 'item', tab: 'Items', label: 'Item', names: named(ITEMS), view: 'carry' },
].map((part) => ({ ...part, count: (part.names ?? part.swatches).length }));

/**
 * The choices of a part for a man or a woman, as positions in its list: `made` for them, for `both`, and for the `other`.
 * A body is a man's or a woman's, so the other bodies are left out.
 */
export function choicesFor({ key, names, count }, woman) {
  const all = Array.from({ length: count }, (_, i) => i);
  if (key === 'build') return { made: all.filter((i) => isWoman({ build: i }) === woman), both: [], other: [] };
  const [mine, theirs] = (woman ? [FOR_WOMEN, FOR_MEN] : [FOR_MEN, FOR_WOMEN]).map((list) => (list[key] ?? []).map((name) => names.indexOf(name)));
  return { made: mine, both: all.filter((i) => !mine.includes(i) && !theirs.includes(i)), other: theirs.filter((i) => !mine.includes(i)) };
}

// What "Surprise me" picks from. Only a starting point: players can choose any mix. Zeros make plain choices more likely.
const names = (list, ...wanted) => wanted.map((name) => list.findIndex(([n]) => n === name));
const ANY = {
  skin: SKINS.map((_, i) => i), dye: [0, 0, 1, 2, 3, 4], cloth: CLOTHS.map((_, i) => i), lower: LOWERS.map((_, i) => i),
  glasses: [0, 0, 0, 0, 0, 1, 2, 3, 4, 7], ear: [0], neck: [0, 0, 0, ...names(NECKS, 'Flower garland', 'Name tag', 'Camera', 'Silver chain')],
};
const LOOKS = [
  {
    ...ANY, build: [0, 0, 2, 3, 7], face: names(FACES, 'Smile', 'Big grin', 'Laughing', 'Wink', 'Thoughtful'), beard: [0, 0, 1, 1, 2, 3, 4, 5],
    hair: names(HAIR, 'Short hair', 'Side parting', 'Spiky hair', 'Tousled hair', 'Afro', 'No hair', 'Buzz cut', 'Swept-back hair', 'Curly hair', 'Tied-back hair', 'Thinning hair'),
    wear: [0, 0, 0, 0, ...names(HEADWEAR, 'Cap', 'Captain’s cap', 'Chef’s hat', 'Dive mask', 'Headphones', 'Cap worn backwards', 'Bucket hat', 'Prayer cap', 'Reception headset', 'Panama hat', 'Flat cap')],
    top: names(TOPS, 'T-shirt', 'Football shirt', 'Polo shirt', 'Tropical shirt', 'Office shirt', 'Resort uniform', 'Suit and tie', 'Waistcoat and bow tie', 'Hoodie', 'Denim jacket', 'Striped T-shirt', 'Long-sleeved top', 'Knitted jumper', 'Blazer and T-shirt', 'Leather jacket', 'Kurta', 'Rash vest', 'Linen shirt', 'Linen shirt', 'Shirt and tie', 'Three-piece suit', 'Dinner jacket', 'Basketball vest', 'Safari shirt', 'White shirt and feyli', 'White shirt and feyli', 'T-shirt and mundu'),
    bottom: names(BOTTOMS, 'Trousers', 'Trousers', 'Jeans', 'Shorts', 'Denim shorts', 'Joggers', 'Cargo shorts', 'Black jeans', 'Checked trousers', 'Turned-up chinos'), shoes: names(SHOES, 'White trainers', 'Black trainers', 'Smart shoes', 'Sandals', 'Red trainers', 'Blue trainers', 'Boots', 'Loafers', 'Black smart shoes'),
  },
  {
    ...ANY, build: [1, 1, 4, 5, 6], face: names(FACES, 'Smile', 'Big grin', 'Smile with make-up', 'Smile with make-up', 'Grin with make-up', 'Grin with make-up', 'Laughing', 'Smile with pink lipstick'), beard: [0],
    hair: names(HAIR, 'Long straight hair', 'Long wavy hair', 'Bob', 'Hair in a bun', 'Ponytail', 'Afro', 'Pixie cut', 'Long curly hair', 'Long hair with a fringe', 'Low side bun', 'High ponytail', 'Half-up hair'),
    wear: [0, 0, 0, 0, ...names(HEADWEAR, 'Headscarf in the colour of the clothes', 'Black headscarf', 'Cream headscarf', 'Patterned headscarf', 'Sky blue headscarf', 'White headscarf', 'Rose headscarf', 'Headscarf with a band', 'Wide sun hat', 'Captain’s cap', 'Reception headset')],
    ear: [0, 1, 2, 3, 4, 5, ...names(EARS, 'Pearl drops', 'Gold bell earrings')], neck: [0, 0, 0, ...names(NECKS, 'Heart pendant', 'Layered necklaces', 'Pearl necklace', 'Gold chain', 'Shell necklace', 'Neck scarf', 'Name tag')],
    top: names(TOPS, 'T-shirt', 'Tropical shirt', 'Resort uniform', 'Denim jacket', 'Blouse', 'Blouse', 'Long dress', 'Dhivehi libaas', 'Dhivehi libaas', 'Everyday libaas', 'Dhigu hedhun', 'Hedhun buri', 'Striped T-shirt', 'Knitted jumper', 'Cardigan', 'Blazer and T-shirt', 'Spa tunic', 'Sari', 'Abaya', 'Flowery long dress', 'Wrap top', 'Frilled top', 'Fitted jacket and blouse', 'Front desk dress', 'Long tunic', 'Evening gown', 'Jumpsuit'),
    bottom: names(BOTTOMS, 'Trousers', 'Jeans', 'Long skirt', 'Beach sarong', 'Wide trousers', 'Black jeans', 'Flared jeans', 'Cropped trousers', 'Frilled long skirt'), shoes: names(SHOES, 'White trainers', 'Sandals', 'Heels', 'Black heels', 'Flat shoes', 'Boots', 'White heels', 'Wedge sandals', 'Ankle boots'),
  },
];
const carried = (theirs) => ITEMS.flatMap(([name], i) => (theirs.item.includes(name) ? [] : [0, i]));
LOOKS[0].item = carried(FOR_WOMEN);
LOOKS[1].item = carried(FOR_MEN);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Clothes that show more skin are left out of LOOKS, so nobody gets it without choosing it.
/** `woman` true or false, or left out for either. */
export const randomPerson = (woman = Math.random() < 0.5) => {
  const a = Object.fromEntries(Object.entries(LOOKS[woman ? 1 : 0]).map(([key, list]) => [key, pick(list)]));
  if (a.skin > 3) a.dye = pick([0, 0, 1]); // Lighter browns are hard to tell from these skin colours.
  return a;
};

// Which part of the figure to show. The bust has the shape of a photo frame, so both fit the same places.
const VIEWS = { bust: '21 -13 158 167', full: '0 -14 200 444', face: '50 24 100 106', top: '22 108 156 165', legs: '45 236 110 194', outfit: '-50 108 300 317', upper: '30 66 140 148', carry: '0 90 200 338' };

/** `a` must have been through cleanAvatar. */
export function personSVG(a, view = 'bust') {
  const skin = SKINS[a.skin];
  const dye = DYES[a.dye];
  const cloth = CLOTHS[a.cloth];
  const [, build] = BUILDS[a.build];
  const { woman = false } = build;
  const [, top, whole] = TOPS[a.top];
  const [, hat, hides, lining] = HEADWEAR[a.wear];
  const [, front, back = '', tucked = back] = HAIR[a.hair];
  const [, ears, covered] = EARS[a.ear];
  const [, item, load] = ITEMS[a.item];
  const [, raised, look, mouth, thin] = FACES[a.face];
  const behind = hides === 'all' ? 'M30 24H70V84H30Z' : hides ? tucked : back;
  const above = hides === 'all' ? '' : hides ? front && SIDES : front;
  const legsShow = ['full', 'legs', 'carry'].includes(view) || whole; // A bust stops above the legs.
  const ear = shape('M69 70Q60 66 60 77T69 92Z', skin) + crease('M66 74q-3 2-1 9', 1.3, 0.3);
  const carries = legsShow || view === 'carry';
  return `<svg class="person" viewBox="${VIEWS[view === 'top' && whole ? 'outfit' : view]}" aria-hidden="true">${DEFS}${[
    load?.(build),
    behind && HEAD(shape(behind, tone(lining?.(cloth) ?? dye, lining ? 0.7 : 0.88), 1, 'down')),
    shape(arms.left(build), skin),
    legsShow && legs(build, skin) + SHOES[a.shoes][1](skin),
    legsShow && !whole && low(BOTTOMS[a.bottom][1](LOWERS[a.lower], build)),
    shape(arms.right(build), skin),
    top(cloth, skin, build),
    hands(build, skin),
    carries && item(97 - build.s, build),
    `<g transform="translate(20 7.6) scale(1.6)">${NECKS[a.neck][1]}</g>`,
    ear, mirror(ear),
    shape(build.jaw, skin),
    `<ellipse cx="79" cy="93" rx="11" ry="9" fill="url(#p-warm)"/><ellipse cx="121" cy="93" rx="11" ry="9" fill="url(#p-warm)"/>`,
    BEARDS[a.beard][1](dye),
    nose(skin), look(woman), brow(raised, woman || thin)(tone(dye, 0.75)), mouth(skin, woman),
    above && HEAD(shape(above, dye, 1, 'down') + (hides ? '' : LOCKS[a.hair] ?? '')),
    HEAD(GLASSES[a.glasses][1] + hat(cloth) + (hides === 'all' && covered ? '' : ears)),
  ].filter(Boolean).join('')}</svg>`;
}
