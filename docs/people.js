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
const DEFS = `<defs><linearGradient id="p-lit"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient><linearGradient id="p-down" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-opacity="0"/><stop offset="1" stop-opacity=".26"/></linearGradient><radialGradient id="p-warm"><stop offset="0" stop-color="#e8483a" stop-opacity=".2"/><stop offset="1" stop-color="#e8483a" stop-opacity="0"/></radialGradient></defs>`;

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
const BUILDS = [
  ['Broad build', { s: 50, w: 36, h: 35, jaw: 'M67 66Q66 32 100 32T133 66L132 86Q131 101 119 112 109 120 100 120T81 112Q69 101 68 86Z' }],
  ['Curvy build', { s: 41, w: 28, h: 38, jaw: 'M68 66Q67 32 100 32T132 66L131 84Q128 99 114 112 106 119.5 100 119.5T86 112Q72 99 69 84Z' }],
  ['Slim build', { s: 43, w: 30, h: 31, jaw: 'M68 66Q67 32 100 32T132 66L131 86Q129 101 116 112 108 119.5 100 119.5T84 112Q71 101 69 86Z' }],
  ['Large build', { s: 54, w: 50, h: 46, jaw: 'M66 66Q65 32 100 32T134 66L135 88Q134 106 120 115 110 121 100 121T80 115Q66 106 65 88Z' }],
];

const arms = {
  left: ({ s }) => { const x = 100 - s; return `M${x + 8} 139Q${x - 9} 143 ${x - 11} 170L${x - 14} 204Q${x - 15} 232 ${x - 10} 254H${x + 1}Q${x + 5} 232 ${x + 6} 208L${x + 14} 172Z`; },
  right: ({ s, h }) => { const x = 100 + s; return `M${x - 8} 139Q${x + 9} 143 ${x + 14} 168L${x + 28} 200Q${x + 32} 210 ${x + 23} 215L${100 + h + 6} 240 ${100 + h - 1} 230 ${x + 10} 205 ${x - 12} 174Z`; },
};
const hands = (b, skin) => {
  const x = 100 - b.s;
  const y = 100 + b.h;
  return shape(`M${x - 10} 251Q${x - 15} 263 ${x - 13} 273 ${x - 9} 283 ${x - 3} 280 ${x + 2} 276 ${x + 3} 264 ${x + 8} 270 ${x + 9} 264 ${x + 8} 256 ${x + 1} 251Z`, skin) + crease(`M${x - 8} 266V277M${x - 4} 267V278`, 1.2, 0.2) +
    shape(`M${y + 7} 231Q${y + 5} 225 ${y - 4} 228L${y - 17} 237Q${y - 20} 241 ${y - 15} 242 ${y - 19} 246 ${y - 13} 247 ${y - 14} 251 ${y - 8} 250 ${y + 4} 249 ${y + 7} 240Z`, skin) + crease(`M${y - 14} 242 ${y - 5} 237M${y - 12} 247 ${y - 3} 242`, 1.2, 0.2);
};
const LEG = ({ h }) => `M${100 - h} 244H100L97 318Q98 345 94 368L91 404H78L${75 - (h - 35) * 0.3} 370Q${69 - (h - 35) * 0.4} 346 ${73 - (h - 35) * 0.5} 322 ${100 - h - 2} 285 ${100 - h} 244Z`;
const legs = (b, skin) => { const one = shape(LEG(b), skin) + crease('M80 322q6 4 12 0', 1.6, 0.2); return one + mirror(one); };

// ---- tops: `c` is the chosen colour, `k` the skin, `b` the build ----
const body = ({ s, w, h }, end = 254) => `M85 130L${110 - s} 136Q${102 - s} 138 ${102 - s} 150Q${109 - s} 178 ${100 - w - 2} 205L${100 - h - 3} ${end}Q100 ${end + 6} ${100 + h + 3} ${end}L${100 + w + 2} 205Q${91 + s} 178 ${98 + s} 150Q${98 + s} 138 ${90 + s} 136L115 130Q100 143 85 130Z`;
const folds = ({ w, h }) => crease(`M${100 - w} 212Q${100 - w + 14} 222 ${100 - w + 22} 220M${100 + w} 206Q${100 + w - 14} 218 ${100 + w - 24} 217M${100 - h + 3} 240Q${100 - 14} 246 ${100 - 8} 238`, 2, 0.13);
const short = (b, c, cuff) => {
  const l = 100 - b.s;
  const r = 100 + b.s;
  return shape(`M${l + 12} 135Q${l - 11} 139 ${l - 15} 168L${l - 18} 187Q${l - 4} 194 ${l + 12} 189L${l + 17} 165Z`, c) + shape(`M${r - 12} 135Q${r + 11} 139 ${r + 18} 164L${r + 26} 183Q${r + 16} 193 ${r} 195L${r - 16} 168Z`, c) +
    (cuff ? line(`M${l - 16.5} 183Q${l - 4} 190 ${l + 12} 185M${r + 24} 180Q${r + 15} 189 ${r} 191`, 4, cuff) : crease(`M${l - 17} 183Q${l - 4} 190 ${l + 12} 185M${r + 24} 179Q${r + 15} 188 ${r} 190`, 1.2));
};
const long = (b, c) => `<g stroke="${c}" stroke-width="2" stroke-linejoin="round">${fill(arms.left(b), c)}${fill(arms.right(b), c)}</g>` + shape(arms.left(b), c) + shape(arms.right(b), c) + crease(`M${100 - b.s - 12} 206q8 4 15 0M${100 + b.s + 12} 203q6-6 14-4M${100 - b.s - 11} 247h13`, 1.8);
const neck = (k, d = 'M86 106V131Q100 147 114 131V106Z') => fill(d, k) + fill('M86.5 108H113.5V121Q101 133 86.5 119Z', '#000', 'opacity=".2"');
const VEE = 'M86 106V130L100 163 114 130V106Z';
const collar = (c, tip = 152) => shape(`M85 125Q76 130 78 137L88 ${tip} 100 ${tip + 7}Q92 143 85 125Z`, c) + shape(`M115 125Q124 130 122 137L112 ${tip} 100 ${tip + 7}Q108 143 115 125Z`, c);
const trim = (c) => (['#f7f5f2', '#f4c22e', '#ee93b5', '#8fd0f0', '#c9b48c', '#ff7f50'].includes(c) ? '#26406f' : '#f7f5f2');
const buttons = (from, to, color, x = 100) => Array.from({ length: Math.floor((to - from) / 17) + 1 }, (_, i) => dot(x, from + i * 17, 1.7, color)).join('');
const tee = (b, c, cuff) => short(b, c, cuff) + shape(body(b), c) + folds(b);
const badge = (x, y) => shape(`M${x} ${y}h21v7h-21Z`, GOLD) + line(`M${x + 4} ${y + 3.5}h13`, 1.4);
const skirt = ({ w, h }, c, end, wide) => shape(`M${100 - w - 2} 204L${100 - h - 6} 250Q${100 - h - wide} ${end - 50} ${100 - h - wide - 3} ${end}Q100 ${end + 11} ${100 + h + wide + 3} ${end}Q${100 + h + wide} ${end - 50} ${100 + h + 6} 250L${100 + w + 2} 204Z`, c) + crease(`M86 250Q82 ${end - 40} 78 ${end}M112 246Q117 ${end - 40} 116 ${end + 2}M${100 + h - 4} 262L${100 + h + 2} ${end - 2}`, 2.4, 0.14);

// An open jacket or cardigan: two front panels over whatever is worn underneath.
const panels = (b, c, end = 256) => shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${109 - b.s} 178 ${98 - b.w} 205L${97 - b.h} ${end}H87Q91 190 84 129Z`, c) + shape(`M116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${91 + b.s} 178 ${102 + b.w} 205L${103 + b.h} ${end}H113Q109 190 116 129Z`, c);
const lapels = (c) => shape('M84 126 73 138 79 158 90 176Q90 148 84 126ZM116 126 127 138 121 158 110 176Q110 148 116 126Z', c);

const TOPS = [
  ['T-shirt', (c, k, b) => tee(b, c) + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.22)],
  ['Football shirt', (c, k, b) => tee(b, c, trim(c)) + line(`M${100 - b.w - 1} 200L${100 - b.h - 1} 250M${100 + b.w + 1} 200L${100 + b.h + 1} 250`, 3, trim(c)) + neck(k) + line('M84.5 130Q90 144 100 150 110 144 115.5 130', 4, trim(c)) + fill('M112 162h12v8q0 6-6 9-6-3-6-9Z', trim(c)) + `<path d="M88 184h9v26M88 184q0 0 0 0M106 184h12l-9 26" fill="none" stroke="${trim(c)}" stroke-width="4.5"/>`],
  ['Polo shirt', (c, k, b) => tee(b, c, tone(c, 0.8)) + neck(k, VEE) + crease('M100 160V186', 1.6, 0.3) + dot(103, 168, 1.6, '#fff') + dot(103, 178, 1.6, '#fff') + collar(c)],
  ['Tropical shirt', (c, k, b) => tee(b, c) + [[76, 168, 6], [122, 180, 6.5], [82, 204, 6.5], [117, 226, 6], [79, 238, 5.5], [100 - b.s - 3, 172, 5], [100 + b.s + 6, 172, 5]].map(([x, y, r], i) => fill(`M${x - 11} ${y + 7}q9-9 13-1-6 6-13 1ZM${x + 11} ${y - 7}q-9 0-9 8 8 1 9-8Z`, '#0b6b4c') + flower(x, y, r, i % 2 ? '#ff7f96' : trim(c))).join('') + neck(k, VEE) + crease('M100 162V256', 1.4, 0.3) + buttons(176, 245, '#fff', 102) + collar(c)],
  ['Office shirt', (c, k, b) => long(b, c) + shape(body(b), c) + folds(b) + neck(k, 'M86 106V130L100 150 114 130V106Z') + crease('M100 150V256', 1.4, 0.3) + buttons(160, 245, tone(c, 0.6), 102.5) + crease('M111 172h15v15h-15Z', 1.3, 0.28) + collar(c, 145)],
  ['Resort uniform', (c, k, b) => tee(b, c, trim(c)) + neck(k) + line('M84 127Q86 143 100 148 114 143 116 127', 6, trim(c)) + line('M100 149V257', 5, trim(c)) + buttons(160, 245, GOLD) + badge(110, 166)],
  ['Suit and tie', (c, k, b) => long(b, c) + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + shape('M96 146h8l-1 6 5 44-8 9-8-9 5-44Z', c === '#d63c31' ? '#26406f' : '#b3282d') + shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${109 - b.s} 178 ${98 - b.w} 205L${96 - b.h} 260Q84 264 101 260L100 210Z`, c) + shape(`M116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${91 + b.s} 178 ${102 + b.w} 205L${104 + b.h} 260Q116 264 99 260L100 210Z`, c) + shape('M83 129 74 152 82 157 78 162 100 211Q92 170 83 129Z', tone(c, 0.88)) + shape('M117 129 126 152 118 157 122 162 100 211Q108 170 117 129Z', tone(c, 0.88)) + fill('M118 178h13v-5l-4 2-3-4-3 4-3-2Z', '#fff') + dot(103, 222, 2) + dot(103, 238, 2) + collar('#ffffff', 144)],
  ['Waistcoat and bow tie', (c, k, b) => long(b, '#f7f5f2') + shape(body(b), '#f7f5f2') + neck(k, 'M86 106V130L100 146 114 130V106Z') + shape(`M80 131Q${100 - b.s + 14} 160 ${98 - b.w} 205L${97 - b.h} 250 90 262 100 252 110 262 ${103 + b.h} 250 ${102 + b.w} 205Q${100 + b.s - 14} 160 120 131L100 196Z`, c) + buttons(206, 240, GOLD) + collar('#ffffff', 143) + shape('M100 149 86 142V157ZM100 149 114 142V157Z', c === '#2f2d3a' ? '#b3282d' : '#231c1f') + dot(100, 149.5, 3.5)],
  ['Chef’s jacket', (c, k, b) => long(b, '#f7f5f2') + shape(body(b, 260), '#f7f5f2') + folds(b) + neck(k) + shape('M84 124Q86 138 100 145 114 138 116 124L119 134Q114 148 100 153 86 148 81 134Z', c === '#f7f5f2' ? '#dcd8d2' : c) + crease('M100 153Q84 170 86 260', 1.6, 0.3) + buttons(168, 240, c === '#f7f5f2' ? INK : c, 92) + buttons(168, 240, c === '#f7f5f2' ? INK : c, 114)],
  ['Hoodie', (c, k, b) => long(b, c) + shape('M78 134Q70 112 88 114H112Q130 112 122 134L100 150Z', tone(c, 0.8)) + shape(body(b, 258), c) + folds(b) + neck(k) + shape('M82 124Q76 134 82 141 90 153 100 156 110 153 118 141 124 134 118 124 116 139 100 147 84 139 82 124Z', c) + line('M92 154V178M108 154V174', 2, trim(c)) + crease(`M80 254 86 224H114L120 254`, 1.8, 0.25)],
  ['Denim jacket', (c, k, b) => long(b, '#4a6c9c') + shape(body(b), c) + neck(k) + shape(`M84 129L${110 - b.s} 136Q${102 - b.s} 138 ${102 - b.s} 150Q${109 - b.s} 178 ${98 - b.w} 205L${97 - b.h} 246H88Q92 190 84 129Z`, '#4a6c9c') + shape(`M116 129L${90 + b.s} 136Q${98 + b.s} 138 ${98 + b.s} 150Q${91 + b.s} 178 ${102 + b.w} 205L${103 + b.h} 246H112Q108 190 116 129Z`, '#4a6c9c') + shape('M84 126 72 134 80 152 91 149Q88 138 84 126ZM116 126 128 134 120 152 109 149Q112 138 116 126Z', '#5a7dae') + `<g fill="none" stroke="#e9c27a" stroke-width="1" stroke-dasharray="2.5 1.5"><path d="M87 160V242M113 160V242M${100 - b.w + 4} 172H85V184H${100 - b.w + 4}ZM${100 + b.w - 4} 172H115V184H${100 + b.w - 4}Z"/></g>`],
  ['Life vest', (c, k, b) => tee(b, c) + neck(k) + shape(`M82 132Q${100 - b.s + 14} 146 ${98 - b.w} 205L${98 - b.h} 244H97V166Q86 152 82 132Z`, '#f26a21') + shape(`M118 132Q${100 + b.s - 14} 146 ${102 + b.w} 205L${102 + b.h} 244H103V166Q114 152 118 132Z`, '#f26a21') + line(`M${101 - b.w} 192H97M103 192H${99 + b.w}M${100 - b.h} 222H97M103 222H${100 + b.h}`, 5, '#f7f5f2') + shape('M91 203H109V211H91Z', INK)],
  ['Blouse', (c, k, b) => long(b, c) + shape(body(b, 250), c) + folds(b) + neck(k, 'M86 106V130L100 156 114 130V106Z') + shape('M85 126Q74 134 82 142 78 150 90 152 88 162 100 164 98 148 85 126Z', tone(c, 1.08)) + shape('M115 126Q126 134 118 142 122 150 110 152 112 162 100 164 102 148 115 126Z', tone(c, 1.08)) + buttons(176, 240, GOLD)],
  ['Summer dress', (c, k, b) => shape(body(b), k) + skirt(b, c, 330, 13) + shape(`M${102 - b.w} 208Q${100 - b.s + 10} 184 ${100 - b.s + 13} 166 88 156 100 172 112 156 ${100 + b.s - 13} 166 ${100 + b.s - 10} 184 ${98 + b.w} 208Q100 214 ${102 - b.w} 208Z`, c) + line(`M${100 - b.s + 16} 166 81 133M${100 + b.s - 16} 166 119 133`, 4, c) + neck(k, 'M86 106V134H114V106Z') + crease(`M${102 - b.w} 208Q100 215 ${98 + b.w} 208`, 3, 0.25) + [[82, 240], [108, 232], [96, 268], [122, 272], [72, 290], [104, 304], [128, 312], [82, 318]].map(([x, y]) => flower(x, y, 3.6, trim(c))).join(''), 'whole'],
  ['Long dress', (c, k, b) => long(b, c) + skirt(b, c, 402, 8) + shape(body(b, 212), c) + neck(k) + crease('M83 132Q100 152 117 132', 2, 0.25) + line(`M${98 - b.w} 208Q100 215 ${102 + b.w} 208`, 5, tone(c, 0.7)) + shape('M95 206h10v10h-10Z', GOLD), 'whole'],
  ['Dhivehi libaas', (c, k, b) => long(b, c) + skirt(b, c, 396, 4) + shape(body(b, 230), c) + crease(`M${100 - b.w} 212Q100 222 ${100 + b.w} 212`, 2) + shape('M80 129Q76 176 100 180T120 129L114 126H86Z', GOLD) + line('M84 131Q82 170 100 173T116 131', 2.2, '#fff6dc') + line('M87 133Q87 163 100 166T113 133', 2.2, '#8f1f2b') + line('M89 135Q90 157 100 159T111 135', 1.8, '#fff6dc') + neck(k) + line(`M${100 - b.s - 14} 244h16`, 5, GOLD) + line('M66 388Q100 402 134 388', 4, GOLD), 'whole'],
  ['Vest top', (c, k, b) => shape(body(b), k) + shape(`M80 131 72 134Q74 160 ${108 - b.s} 172 ${106 - b.s} 185 ${98 - b.w} 205L${97 - b.h} 254Q100 260 ${103 + b.h} 254L${102 + b.w} 205Q${94 + b.s} 185 ${92 + b.s} 172 126 160 128 134L120 131Q116 156 100 156T80 131Z`, c) + folds(b) + neck(k, 'M86 106V134H114V106Z')],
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
];

// ---- bottoms: `c` is the chosen colour ----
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
];

const both = (one) => one + mirror(one);
const FOOT = 'M77 398H92L95 412Q95 422 84 423 66 424 65 418 66 410 77 400Z';
const trainer = (c, mark) => both(shape('M76 392H94L97 410Q98 420 86 421 62 422 61 415 62 407 76 400Z', c) + shape('M61 414Q74 419 97 411V419Q96 426 84 426 60 427 60 420Z', '#f7f5f2') + line('M78 401 88 404M75 405 86 408', 1.8, mark) + line('M90 412 94 402', 3, mark));
const SHOES = [
  ['White trainers', () => trainer('#f2f0ee', '#6b6f78')],
  ['Black trainers', () => trainer('#2f2d3a', '#f7f5f2')],
  ['Smart shoes', () => both(shape('M76 396H94L96 412Q96 421 86 422 62 424 61 418 62 410 76 402Z', '#4b2d20', 1, 'down') + line('M61 421Q78 426 96 418', 3) + fill('M66 412q6-5 11-5-3 5-11 5Z', '#fff', 'opacity=".35"'))],
  ['Sandals', (k) => both(shape(FOOT, k) + crease('M69 415v5M73 416v5M77 416v5', 1.2, 0.3) + line('M63 423Q78 427 96 420', 4, '#5b4030') + line('M72 409Q82 408 90 416M80 400 78 411', 4, '#8a5a35'))],
  ['Heels', (k) => both(shape(FOOT, k) + shape('M66 411Q78 414 95 408L95 418Q92 424 80 424 64 425 63 419Z', '#b3282d', 1, 'down') + line('M93 412V426', 3, '#8d1f24'))],
  ['Barefoot', (k) => both(shape(FOOT, k) + crease('M69 415v6M73 416v6M77 416v6M81 416v5', 1.2, 0.3))],
  ['Red trainers', () => trainer('#d63c31', '#f7f5f2')],
  ['Blue trainers', () => trainer('#2d53b8', '#f4c22e')],
  ['Boots', () => both(shape('M74 372H96L97 412Q97 422 86 423 62 424 61 417 62 408 75 401Z', '#6b4327', 1, 'down') + line('M61 422Q78 427 97 420', 3.5) + line('M78 386h13M78 393h13M77 400h13', 1.6, '#e0c79a') + crease('M74 377H96', 2, 0.3))],
  ['Flip-flops', (k) => both(shape(FOOT, k) + crease('M69 415v5M73 416v5M77 416v5', 1.2, 0.3) + line('M63 423Q78 427 96 420', 4, '#24a3a4') + line('M71 416Q78 406 90 414', 3, '#24a3a4'))],
  ['Black heels', (k) => both(shape(FOOT, k) + shape('M66 411Q78 414 95 408L95 418Q92 424 80 424 64 425 63 419Z', '#26232b', 1, 'down') + line('M93 412V426', 3, '#26232b') + line('M76 401H93', 2.5, '#26232b'))],
  ['Flat shoes', (k) => both(shape(FOOT, k) + shape('M64 413Q72 416 80 411 88 411 95 406L96 418Q92 424 80 424 63 425 62 419Z', '#c98a5a', 1, 'down') + dot(74, 415, 2, GOLD))],
  ['Diving fins', () => both(shape('M77 398H94L96 412 88 422 50 427Q42 424 46 418L72 408Z', '#24a3a4') + crease('M54 422 78 411M62 423 84 413', 1.8, 0.3) + line('M78 402H94', 4))],
  ['Black sandals', (k) => both(shape(FOOT, k) + crease('M69 415v5M73 416v5M77 416v5', 1.2, 0.3) + line('M63 423Q78 427 96 420', 4, '#26232b') + line('M68 414 90 409M76 403H93', 3.6, '#26232b'))],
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
];
// Strands that give each hairstyle some depth, in the same order.
const lock = (d) => line(d, 0.9, '#ffffff38') + `<g transform="translate(.9 .8)">${line(d, 0.9, '#00000040')}</g>`;
const LOCKS = [
  lock('M36 27Q42 19 52 18M44 29Q50 22 60 21'), lock('M40 23Q50 24 60 17M44 26Q54 29 66 25M34 28Q34 22 40 19'), lock('M34 28 32 21M43 28 42 18M51 27V11M60 28 62 15'),
  lock('M30 30Q34 23 40 26M42 20Q48 13 54 19M56 26Q62 20 68 25M44 30Q46 25 52 27'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'),
  lock('M37 33Q38 24 46 18M50 34V18M62 34Q62 24 56 18'), lock('M34 30Q40 20 49 17M50 30V18M66 30Q60 20 52 17'), lock('M36 29Q44 21 62 20M46 30Q54 24 66 25'), lock('M45 22Q54 30 64 30M45 18Q58 20 67 33M41 24Q35 30 31 40'),
];

// ---- faces ----
const eye = (x, look, lash) =>
  fill(`M${x - 10} 78.5Q${x - 6} 72.5 ${x} 72.5T${x + 10} 77.5Q${x + 6} 84 ${x} 84T${x - 10} 78.5Z`, '#fff') + dot(x + look, 77.3, 5.2, '#4a2a18') + dot(x + look, 77.3, 2.9, '#140b0b') + dot(x + look + 1.7, 75.3, 1.3, '#fff') +
  line(`M${x - 10} 78Q${x - 6} 72.4 ${x} 72.4T${x + 10} 77`, lash ? 2.8 : 2.4) + crease(`M${x - 9} 71.5Q${x} 65.5 ${x + 9} 71`, 1.3, 0.3) + crease(`M${x - 7} 86Q${x} 88.5 ${x + 7} 85.5`, 1.2, 0.09);
const eyes = (look = 0, lash = false) => eye(84.5, look, lash) + eye(115.5, look, lash) + (lash ? line('M75.5 76 71.5 72.5M77.5 73.5 74.5 69.5M124.5 76 128.5 72.5M122.5 73.5 125.5 69.5', 1.8) : '');
const brow = (up, thin) => { const d = `M71 ${66 - up}Q80 ${58 - up} 94 ${63 - up}L94 ${(thin ? 65.5 : 67.5) - up}Q81 ${(thin ? 61.5 : 63.5) - up} 71 ${66 - up}Z`; return (dye) => fill(d, dye) + mirror(fill(d, dye)); };
const smile = (skin, lip = tone(skin, 0.74)) => fill('M87 104Q95 101 100 103 105 101 113 104 100 109 87 104Z', lip) + fill('M89.5 105.5Q100 109 110.5 105.5 106 112 100 112T89.5 105.5Z', tone(lip, 1.16)) + line('M85.5 103Q100 110.5 114.5 103', 1.6, tone(skin, 0.36));
const grin = (skin, lip = tone(skin, 0.74)) => `<path d="M85 101Q100 105 115 101 112 114.5 100 114.5T85 101Z" fill="#5e1b20" stroke="${lip}" stroke-width="2.4" stroke-linejoin="round"/>` + fill('M87 102.5Q100 106 113 102.5 111.5 109 100 109.5T87 102.5Z', '#fff');
const LIPS = '#b8324f';
const FACES = [
  ['Smile', brow(0), eyes(), smile],
  ['Big grin', brow(1), eyes(), grin],
  ['Smile with make-up', brow(2, true), eyes(0, true), (k) => smile(k, LIPS)],
  ['Grin with make-up', brow(2, true), eyes(0, true), (k) => grin(k, LIPS)],
  ['Laughing', brow(2), line('M75 79Q84.5 70 94 79M106 79Q115.5 70 125 79', 2.8) + crease('M73 84l-4 2M127 84l4 2', 1.4, 0.25), (k) => `<path d="M84 100Q100 103 116 100 114 117 100 117T84 100Z" fill="#5e1b20" stroke="${tone(k, 0.74)}" stroke-width="2.2" stroke-linejoin="round"/>` + fill('M86.5 101.5Q100 104.5 113.5 101.5L112 106.5Q100 109 88 106.5Z', '#fff') + fill('M91 114Q100 108.5 109 114 100 118 91 114Z', '#d9606b')],
  ['Wink', brow(1), eye(115.5, 0) + line('M75 78Q84.5 83 94 78', 2.8), (k) => smile(k) + crease('M116 100q3 2 2 5', 1.6, 0.3)],
  ['Thoughtful', brow(-1), eyes(2.5), (k) => fill('M89 104Q96 101.5 100 103 104 101.5 111 104 104 110.5 100 110.5T89 104Z', tone(k, 0.8)) + line('M88 105Q100 106.5 113 103', 1.6, tone(k, 0.36))],
  ['Surprised', brow(5), eyes(), (k) => `<ellipse cx="100" cy="107" rx="6" ry="7" fill="#5e1b20" stroke="${tone(k, 0.74)}" stroke-width="2.2"/>`],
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
];

const named = (list) => list.map(([name]) => name);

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

// What "Surprise me" picks from. Only a starting point: players can choose any mix. Zeros make plain choices more likely.
const names = (list, ...wanted) => wanted.map((name) => list.findIndex(([n]) => n === name));
const ANY = {
  skin: SKINS.map((_, i) => i), dye: [0, 0, 1, 2, 3, 4], cloth: CLOTHS.map((_, i) => i), lower: LOWERS.map((_, i) => i),
  glasses: [0, 0, 0, 0, 0, 1, 2, 3, 4, 7], ear: [0], neck: [0, 0, 0, ...names(NECKS, 'Flower garland', 'Name tag', 'Camera', 'Silver chain')],
  item: ITEMS.flatMap((_, i) => [0, i]),
};
const LOOKS = [
  {
    ...ANY, build: [0, 0, 2, 3], face: names(FACES, 'Smile', 'Big grin', 'Laughing', 'Wink', 'Thoughtful'), beard: [0, 0, 1, 1, 2, 3, 4, 5],
    hair: names(HAIR, 'Short hair', 'Side parting', 'Spiky hair', 'Tousled hair', 'Afro', 'No hair'),
    wear: [0, 0, 0, 0, ...names(HEADWEAR, 'Cap', 'Captain’s cap', 'Chef’s hat', 'Dive mask', 'Headphones', 'Cap worn backwards', 'Bucket hat', 'Prayer cap', 'Reception headset')],
    top: names(TOPS, 'T-shirt', 'Football shirt', 'Polo shirt', 'Tropical shirt', 'Office shirt', 'Resort uniform', 'Suit and tie', 'Waistcoat and bow tie', 'Hoodie', 'Denim jacket', 'Striped T-shirt', 'Long-sleeved top', 'Knitted jumper', 'Blazer and T-shirt', 'Leather jacket', 'Kurta', 'Rash vest'),
    bottom: names(BOTTOMS, 'Trousers', 'Trousers', 'Jeans', 'Shorts', 'Denim shorts', 'Joggers', 'Cargo shorts', 'Black jeans', 'Checked trousers'), shoes: names(SHOES, 'White trainers', 'Black trainers', 'Smart shoes', 'Sandals', 'Red trainers', 'Blue trainers', 'Boots'),
  },
  {
    ...ANY, build: [1, 1, 1, 3], face: names(FACES, 'Smile', 'Big grin', 'Smile with make-up', 'Smile with make-up', 'Grin with make-up', 'Grin with make-up', 'Laughing'), beard: [0],
    hair: names(HAIR, 'Long straight hair', 'Long wavy hair', 'Bob', 'Hair in a bun', 'Ponytail', 'Afro'),
    wear: [0, 0, 0, 0, ...names(HEADWEAR, 'Headscarf in the colour of the clothes', 'Black headscarf', 'Cream headscarf', 'Patterned headscarf', 'Sky blue headscarf', 'Straw hat', 'Captain’s cap', 'Reception headset')],
    ear: [0, 1, 2, 3, 4, 5], neck: [0, 0, 0, ...names(NECKS, 'Pearl necklace', 'Gold chain', 'Shell necklace', 'Neck scarf', 'Name tag')],
    top: names(TOPS, 'T-shirt', 'Tropical shirt', 'Resort uniform', 'Denim jacket', 'Blouse', 'Blouse', 'Long dress', 'Dhivehi libaas', 'Striped T-shirt', 'Knitted jumper', 'Cardigan', 'Blazer and T-shirt', 'Spa tunic', 'Sari', 'Abaya', 'Flowery long dress'),
    bottom: names(BOTTOMS, 'Trousers', 'Jeans', 'Long skirt', 'Beach sarong', 'Wide trousers', 'Black jeans'), shoes: names(SHOES, 'White trainers', 'Sandals', 'Heels', 'Black heels', 'Flat shoes', 'Boots'),
  },
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const randomPerson = () => {
  const a = Object.fromEntries(Object.entries(pick(LOOKS)).map(([key, list]) => [key, pick(list)]));
  if (a.skin > 3) a.dye = pick([0, 0, 1]); // Lighter browns are hard to tell from these skin colours.
  return a;
};

// Which part of the figure to show. The bust has the shape of a creature, so both fit the same places.
const VIEWS = { bust: '21 -13 158 167', full: '0 -14 200 444', face: '50 24 100 106', top: '22 108 156 165', legs: '45 236 110 194', outfit: '-50 108 300 317', upper: '30 66 140 148', carry: '0 90 200 338' };

/** `a` must have been through cleanAvatar. */
export function personSVG(a, view = 'bust') {
  const skin = SKINS[a.skin];
  const dye = DYES[a.dye];
  const cloth = CLOTHS[a.cloth];
  const [, build] = BUILDS[a.build];
  const [, top, whole] = TOPS[a.top];
  const [, hat, hides, lining] = HEADWEAR[a.wear];
  const [, front, back = '', tucked = back] = HAIR[a.hair];
  const [, ears, covered] = EARS[a.ear];
  const [, item, load] = ITEMS[a.item];
  const [, brows, look, mouth] = FACES[a.face];
  const behind = hides === 'all' ? 'M30 24H70V84H30Z' : hides ? tucked : back;
  const above = hides === 'all' ? '' : hides ? front && SIDES : front;
  const low = ['full', 'legs', 'carry'].includes(view) || whole; // A bust stops above the legs.
  const ear = shape('M69 70Q60 66 60 77T69 92Z', skin) + crease('M66 74q-3 2-1 9', 1.3, 0.3);
  const carries = low || view === 'carry';
  return `<svg class="person" viewBox="${VIEWS[view === 'top' && whole ? 'outfit' : view]}" aria-hidden="true">${DEFS}${[
    load?.(build),
    behind && HEAD(shape(behind, tone(lining?.(cloth) ?? dye, lining ? 0.7 : 0.88), 1, 'down')),
    shape(arms.left(build), skin),
    low && legs(build, skin) + SHOES[a.shoes][1](skin),
    low && !whole && BOTTOMS[a.bottom][1](LOWERS[a.lower], build),
    shape(arms.right(build), skin),
    top(cloth, skin, build),
    hands(build, skin),
    carries && item(97 - build.s, build),
    `<g transform="translate(20 7.6) scale(1.6)">${NECKS[a.neck][1]}</g>`,
    ear, mirror(ear),
    shape(build.jaw, skin),
    `<ellipse cx="79" cy="93" rx="11" ry="9" fill="url(#p-warm)"/><ellipse cx="121" cy="93" rx="11" ry="9" fill="url(#p-warm)"/>`,
    BEARDS[a.beard][1](dye),
    nose(skin), look, brows(tone(dye, 0.75)), mouth(skin),
    above && HEAD(shape(above, dye, 1, 'down') + (hides ? '' : LOCKS[a.hair] ?? '')),
    HEAD(GLASSES[a.glasses][1] + hat(cloth) + (hides === 'all' && covered ? '' : ears)),
  ].filter(Boolean).join('')}</svg>`;
}
