import assert from 'node:assert/strict';
import test from 'node:test';
import { THEMES, VEIL, cleanColor, contrast, mix, palette } from '../docs/theme.js';

const steps = ['00', '33', '66', '99', 'cc', 'ff'];
const every = [...Object.keys(THEMES), ...steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)))];

test('text and buttons stay readable in every theme and any picked color', () => {
  for (const color of every) {
    for (const photo of [false, true]) {
      const p = palette(color, photo);
      const where = `${color}${photo ? ' with a photo' : ''}`;
      assert.ok(contrast(p.page, p.text) >= 4.5, `text on ${where}`);
      assert.ok(contrast(p.accent, p['accent-text']) >= 4.5, `buttons in ${where}`);
      assert.ok(contrast(p.pale, '#3b0a24') >= 4.5, `cards in ${where}`);
      assert.ok(contrast(p.page, p.problem) >= 4.5, `problems on ${where}`);
      if (!photo) assert.ok(contrast(p.accent, p.page) >= 1.9, `buttons against ${where}`);
    }
  }
});

test('white text is readable over the brightest photo', () => {
  for (const color of every) {
    const p = palette(color, true);
    assert.equal(p.text, '#ffffff');
    assert.ok(contrast(mix('#ffffff', p.page, VEIL), p.text) >= 4.5, color);
  }
  for (const tint of ['#00402a', '#4a1030', '#4d3500']) assert.ok(contrast(mix('#ffffff', tint, 0.72), '#ffffff') >= 4.5, tint);
});

test('only a known theme or a plain color is accepted', () => {
  assert.equal(cleanColor('ocean'), 'ocean');
  assert.equal(cleanColor('#12ab34'), '#12ab34');
  for (const bad of ['constructor', '#12ab3', 'red;}', 'url(x)', {}, null, 5]) assert.equal(cleanColor(bad), null);
});
