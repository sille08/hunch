// Drives the site in real Chrome. `editor` checks quiz editing; `game` plays a whole game with one host and three phones, 
// `teams` a short one between teams, `theme` changes colors and background photos, `ready` lets the time to get ready
// run out, `auto` lets a game move on by itself, `drive` keeps two computers the same through a pretend Google Drive, and
// `write` plays questions that players answer in their own words, and `scramble` ones where they put letters in order. Start all nine with: npm run test:e2e
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readSheet, writeSheet } from '../docs/sheet.js';
import { pretendDrive } from '../test/drive.js';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const part = process.argv[2];
const PORT = 3456 + ['editor', 'game', 'teams', 'theme', 'ready', 'auto', 'drive', 'write', 'scramble'].indexOf(part);
const live = process.argv[3];
const base = live ?? 'http://localhost:' + PORT + '/';
mkdirSync('shots', { recursive: true });
const srv = live ? null : spawn(process.execPath, ['../dev.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
if (srv) await new Promise((r) => srv.stdout.once('data', r));
const browser = await puppeteer.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--mute-audio'],
});
const errors = [];
const watch = (p, n) => { p.on('pageerror', (e) => errors.push(`${n}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errors.push(`${n}: ${m.text()} ${m.location().url}`)); p.on('dialog', (d) => d.accept()); };
const page = async (n, w, hh, mobile) => { const c = await browser.createBrowserContext(); const p = await c.newPage(); await p.setViewport({ width: w, height: hh, isMobile: mobile, hasTouch: mobile }); watch(p, n); return p; };
const shot = async (p, n) => {
  if (!/end|results/.test(n)) check(!(await p.evaluate(() => document.body.innerText.includes('Hassan'))), `no real names on ${n}`);
  const over = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
  await p.screenshot({ path: `shots/${n}.png` });
  console.log(`shot ${n} overflow x,y = ${over}`);
};
const click = (p, text) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t); if (!b) throw new Error('no button ' + t + ' in ' + document.body.innerText.slice(0, 200)); b.click(); }, text);
const until = (p, fn, ...a) => p.waitForFunction(fn, { timeout: 20000 }, ...a);
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };
try {
  const host = await page('host', 1280, 720);
  // Notes how long each music loop is as it starts, which tells the tunes apart.
  await host.evaluateOnNewDocument(() => { window.loops = []; const { start } = AudioBufferSourceNode.prototype; AudioBufferSourceNode.prototype.start = function (...a) { if (this.context instanceof AudioContext && this.buffer.duration > 5) window.loops.push(Math.round(this.buffer.duration * 10) / 10); return start.apply(this, a); }; });
  await host.goto(base + 'host.html'); await until(host, () => document.querySelector('.quizzes li'));
  if (part === 'drive') {
  const drive = pretendDrive(); const url = 'https://script.google.com/macros/s/abc/exec'; let online = true;
  const google = async (p) => { await p.setRequestInterception(true); p.on('request', (r) => {
    if (!r.url().startsWith('https://script.google.com/')) return r.continue();
    if (!online) return r.respond({ status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'Sorry' });
    r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: drive.post(r.postData()) });
  }); };
  const office = await page('office', 1280, 720); await google(host); await google(office); await office.goto(base + 'host.html'); await until(office, () => document.querySelector('.quizzes li'));
  const upToDate = (p) => until(p, () => /^Up to date/.test(document.querySelector('#drive')?.textContent)); const has = (p, t) => until(p, (t) => [...document.querySelectorAll('.quizzes h2')].some((x) => x.textContent === t), t);
  const retype = async (p, where, text) => { await p.$eval(where, (x) => (x.value = '')); await p.type(where, text); };
  const open = async (p, title) => { await p.evaluate((t) => [...[...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === t).querySelectorAll('button')].find((b) => b.textContent === 'Edit').click(), title); await until(p, () => document.querySelector('fieldset textarea')); };
  const edit = async (p, title, text) => { await open(p, title); await retype(p, 'fieldset textarea', text); await click(p, 'Save quiz'); await until(p, () => document.querySelector('.quizzes li')); };
  await shot(host, 'library'); await click(host, 'New quiz'); await host.click('[data-kind=mix]'); await host.type('#title', 'Front office'); await host.type('fieldset textarea', 'First?'); const o = await host.$$('.option > input'); await o[0].type('Yes'); await o[1].type('No'); await click(host, 'Save quiz'); await has(host, 'Front office');
  await click(host, 'Google Drive'); await host.type('#drive-url', url); await host.type('#drive-password', 'coconut tree 9'); await host.screenshot({ path: 'shots/drive-setup.png', fullPage: true });
  online = false; await click(host, 'Connect'); await until(host, () => /did not answer/.test(document.querySelector('.problem').textContent)); online = true; check(true, 'a script that does not answer is explained');
  await click(host, 'Connect'); await until(host, () => /now in your Google Drive/.test(document.body.innerText)); await shot(host, 'drive-first'); check(drive.files.length === 1 && !drive.files[0].text.includes('Front office'), 'the quizzes are in Drive, locked');
  await click(office, 'Google Drive'); await office.type('#drive-url', url); await office.type('#drive-password', 'wrong password'); await click(office, 'Connect'); await until(office, () => /not the password/.test(document.querySelector('.problem').textContent)); check(true, 'a wrong password is refused');
  await retype(office, '#drive-password', 'coconut tree 9'); await click(office, 'Connect'); await has(office, 'Front office'); await shot(office, 'drive-second'); check(true, 'the other computer gets the quiz');
  await edit(host, 'Front office', 'Changed at home?'); await upToDate(host); await shot(host, 'drive-library');
  await office.reload(); await until(office, () => document.querySelector('.quizzes li')); await open(office, 'Front office'); check(await office.$eval('fieldset textarea', (x) => x.value) === 'Changed at home?', 'opening a quiz straight after loading waits for the newest one');
  // The office leaves its editor open while home saves again.
  await retype(office, 'fieldset textarea', 'Changed at the office?'); await edit(host, 'Front office', 'Home again?'); await upToDate(host); await click(office, 'Save quiz');
  await has(office, 'Front office (other version)'); check(/changed on two computers/.test(await office.$eval('#problem', (x) => x.textContent)), 'two edits of one quiz are both kept, and the host is told'); await upToDate(office); await shot(office, 'drive-both-kept');
  await click(office, 'Google Drive'); await shot(office, 'drive-connected'); await office.type('#drive-password', 'a brand new one'); await click(office, 'Change the password'); await until(office, () => /password is changed/.test(document.body.innerText));
  await host.reload(); await until(host, () => /password was changed/.test(document.querySelector('#drive')?.textContent)); await shot(host, 'drive-password-changed'); await click(host, 'Google Drive'); await shot(host, 'drive-new-password'); await host.type('#drive-password', 'a brand new one'); await click(host, 'Connect'); await has(host, 'Front office (other version)'); check(true, 'a changed password is asked for, then it carries on');
  } else if (part === 'editor') {
  await click(host, 'New quiz'); await host.click('[data-kind=mix]'); await click(host, 'Save quiz');
  await until(host, () => /title/.test(document.querySelector('.savebar .problem').textContent));
  await host.type('#title', 'Test <b>quiz</b>'); await host.type('fieldset textarea', 'Is it?');
  const o = await host.$$('.option > input'); await o[0].type('Yes'); await o[1].type('No');
  writeFileSync('shots/broken.jpg', 'nope'); await (await host.$('fieldset input[type=file]')).uploadFile('shots/broken.jpg');
  await until(host, () => /could not be used/.test(document.querySelector('fieldset').textContent)); check(true, 'broken picture explained');
  const drawn = await host.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); for (let k = 0; k < 9000; k++) { x.fillStyle = `hsl(${Math.random() * 360} 70% 60%)`; x.fillRect(Math.random() * 1600, Math.random() * 1200, 60, 60); } return c.toDataURL('image/png').split(',')[1]; });
  writeFileSync('shots/picture.png', Buffer.from(drawn, 'base64')); await (await host.$('fieldset input[type=file]')).uploadFile('shots/picture.png');
  await until(host, () => document.querySelector('.thumb'));
  const boxes = await host.$$eval('.tick input', (b) => b.length === 4 && b.every((x) => x.offsetWidth > 15));
  await click(host, 'Add a true or false'); await host.type('fieldset:nth-of-type(2) textarea', 'The sun is a star.');
  check(await host.$$eval('fieldset:nth-of-type(2) .option', (o) => o.map((x) => x.querySelector('strong').textContent).join()) === 'True,False', 'a true or false question comes with its answers');
  await click(host, 'Save quiz'); await until(host, () => /Question 2 needs a correct answer/.test(document.querySelector('.savebar .problem').textContent)); check(true, 'a true or false question asks which is right');
  await host.click('fieldset:nth-of-type(2) .option:nth-child(2) .tick input'); await host.click('fieldset:nth-of-type(2) .option:nth-child(1) .tick input'); await shot(host, 'editor-truefalse');
  await click(host, 'Add one with no wrong answer'); await host.type('fieldset:nth-of-type(3) textarea', 'Best tea?'); const free = await host.$$('fieldset:nth-of-type(3) .option > input'); await free[0].type('Black'); await free[1].type('Green');
  const points = await host.$$('fieldset:nth-of-type(3) .meta input'); check(await points[1].evaluate((x) => x.value) === '500', 'a question with no wrong answer starts with points'); await points[1].evaluate((x) => x.select()); await points[1].type('250'); await host.evaluate(() => document.querySelector('fieldset:nth-of-type(3)').scrollIntoView()); await shot(host, 'editor-points');
  await host.evaluate(() => scrollTo(0, 0)); await shot(host, 'editor'); await click(host, 'Save quiz');
  await until(host, () => document.querySelectorAll('.quizzes li').length === 2);
  check(await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hunch-quizzes'))).some((q) => q.questions[1]?.type === 'truefalse' && q.questions[1].options.map((o) => o.correct).join() === 'true,false')), 'the picked side is saved');
  check(await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hunch-quizzes'))).some((q) => q.questions[2]?.points === 250)), 'the points are saved');
  check(await host.evaluate(() => document.body.innerText.includes('Test <b>quiz</b>')), 'editor saves, title stays text');
  check(await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hunch-quizzes'))).some((q) => q.questions[0].picture?.startsWith('data:image/jpeg'))), 'picture is saved with the question');
  await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.innerText.includes('Test')).querySelectorAll('.quiet')[1].click());
  await until(host, () => [...document.querySelectorAll('button')].some((b) => b.textContent === 'Delete quiz')); await click(host, 'Delete quiz');
  await until(host, () => document.querySelectorAll('.quizzes li').length === 1); await shot(host, 'library');
  check(boxes, 'correct boxes are visible');
  await shot(await (async () => { const p = await page('narrow', 375, 667, true); await p.goto(base + 'host.html'); await until(p, () => document.querySelector('.quizzes li')); await click(p, 'Edit'); await until(p, () => document.querySelector('fieldset')); await p.evaluate(() => document.querySelector('fieldset').scrollIntoView()); return p; })(), 'editor-phone');
  writeFileSync('shots/import.json', JSON.stringify({ title: 'Imported', questions: [{ text: 'q', options: [{ text: 'a', correct: true }, { text: 'b' }] }] }));
  await (await host.$('#import')).uploadFile('shots/import.json');
  await until(host, () => /Imported/.test(document.body.innerText)); check(true, 'import works');
  writeFileSync('shots/bad.json', 'nope'); await (await host.$('#import')).uploadFile('shots/bad.json');
  await until(host, () => /not a quiz from this game/.test(document.body.innerText)); check(true, 'bad import explained');
  // The sheet a host downloads, edited and uploaded again.
  const photo = await host.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#2b4fe0'; x.fillRect(0, 0, 900, 700); return c.toDataURL('image/jpeg'); });
  const sheet = (title, text) => writeFileSync('shots/sheet.xlsx', writeSheet({ title, questions: [{ type: 'quiz', kind: 'Scenario', text, seconds: 20, note: '', picture: photo, options: [{ text: '14:00', correct: true }, { text: '12:00' }] }] }));
  const upload = async (file) => (await host.$('#import')).uploadFile(file);
  sheet('Front desk', 'Check-in time?'); await upload('shots/sheet.xlsx');
  await until(host, () => /“Front desk” is ready: 1 question, 1 picture/.test(document.body.innerText)); await shot(host, 'sheet-uploaded');
  sheet('Front desk', 'Check-out time?'); await upload('shots/sheet.xlsx');
  await until(host, () => /Check-out/.test(localStorage.getItem('hunch-quizzes')));
  const kept = await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hunch-quizzes'))).filter((q) => q.title === 'Front desk'));
  check(kept.length === 1 && kept[0].questions[0].picture.startsWith('data:image/jpeg'), 'the same title replaces the quiz, and the picture stays');
  const saved = await host.evaluate(async () => { let blob; const make = URL.createObjectURL; URL.createObjectURL = (b) => ((blob = b), make(b)); HTMLAnchorElement.prototype.click = () => {}; [...document.querySelectorAll('.quizzes li')].find((l) => l.innerText.includes('Front desk')).querySelector('.quiet').click(); return [...new Uint8Array(await blob.arrayBuffer())]; });
  const again = await readSheet(new Uint8Array(saved)); check(again.questions[0].text === 'Check-out time?' && again.questions[0].picture.size > 100, 'a quiz downloads as a sheet, with its picture');
  writeFileSync('shots/bad.csv', 'Question,Answer A,Answer B,Correct\nOne?,Yes,No,A\nTwo?,Yes,No,\nThree?,Yes,,A'); await upload('shots/bad.csv');
  await until(host, () => /Row 3 has no correct answer/.test(document.body.innerText)); check(true, 'mistakes in a sheet are listed'); await shot(host, 'sheet-mistakes');
  const drop = (yes) => host.evaluate((y) => { const real = window.confirm; window.confirm = (m) => { window.asked = m; return y; }; [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Front desk').querySelector('[aria-label="Delete Front desk"]').click(); window.confirm = real; return window.asked; }, yes);
  const titles = () => host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hunch-quizzes'))).map((q) => q.title));
  const before = await titles(); check(/Delete “Front desk”/.test(await drop(false)) && (await titles()).length === before.length, 'deleting from the list asks first, and can be cancelled');
  await drop(true); await until(host, () => /“Front desk” is deleted/.test(document.body.innerText)); check((await titles()).join() === before.filter((t) => t !== 'Front desk').join() && await host.evaluate(() => !document.querySelector('[aria-label="Delete Front desk"]')), 'only that quiz is deleted'); await shot(host, 'quiz-deleted');
  const small = await page('small', 375, 667, true); await small.goto(base + 'host.html'); await until(small, () => document.querySelector('.quizzes li')); await shot(small, 'library-phone');
  const lost = await page('lost', 375, 667, true); await lost.goto(base + '?code=000001');
  await until(lost, () => /No game with that code/.test(document.body.innerText)); check(true, 'wrong code explained');
  } else if (part === 'theme') {
  const page1 = (p) => p.evaluate(() => getComputedStyle(document.body).getPropertyValue('--page').trim());
  const press = (p, text) => p.evaluate((t) => [...document.querySelectorAll('#themes button')].find((b) => b.textContent === t).click(), text);
  const backdrop = (p) => until(p, () => document.querySelector('#backdrop').style.backgroundImage.startsWith('url("data:image/jpeg'));
  // A bright beach with fine detail: hard to shrink, and hard to read text on.
  const beach = await host.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const x = c.getContext('2d'); for (const [k, [color, y]] of [['#bfe8ff', 0], ['#2fb8c6', 700], ['#fff6dd', 1050]].entries()) { x.fillStyle = color; x.fillRect(0, y, 2400, 1600); x.globalAlpha = 0.25; for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? '#fff' : ['#8fd0f5', '#0a7f96', '#e0b970'][k]; x.fillRect(Math.random() * 2400, y + Math.random() * 1600, 40, 5); } x.globalAlpha = 1; } return c.toDataURL('image/png').split(',')[1]; });
  writeFileSync('shots/beach.png', Buffer.from(beach, 'base64')); writeFileSync('shots/broken.jpg', 'nope');
  const upload = async (p, file) => (await p.$('#theme-photo')).uploadFile(file);
  writeFileSync('shots/theme.json', JSON.stringify({ title: 'Theme', questions: [{ text: 'Which island are we on?', seconds: 60, options: [{ text: 'Malé', correct: true }, { text: 'Hulhumalé' }, { text: 'Maafushi' }, { text: 'Fuvahmulah' }] }] })); await (await host.$('#import')).uploadFile('shots/theme.json'); await until(host, () => /“Theme” is ready/.test(document.body.innerText));
  const playIt = () => host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Theme').querySelector('.go').click());
  const quizzes = await host.evaluate(() => localStorage.getItem('hunch-quizzes'));
  await click(host, 'Theme'); await press(host, 'Ocean'); check(await page1(host) === '#a5dcf5', 'the host picks a color'); await shot(host, 'theme-choices');
  await press(host, 'Done'); await until(host, () => !document.querySelector('#themes')); await shot(host, 'theme-library');
  await host.reload(); await until(host, () => document.querySelector('.quizzes li')); check(await page1(host) === '#a5dcf5', 'a reload keeps the color');
  await playIt(); await until(host, () => document.querySelector('.modes')); await host.evaluate(() => document.querySelector('#ask-about').click()); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode'));
  const code = await host.$eval('.bigcode', (e) => e.textContent); const phones = [];
  for (const name of ['Layla', 'Omar']) {
    const p = await page(name, 375, 667, true); phones.push(p);
    await p.goto(`${base}?code=${code}`); await until(p, () => document.querySelector('#name')); if (name === 'Layla') await shot(p, 'theme-phone-maker');
    await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); await click(p, 'Join'); await until(p, () => document.querySelector('.card-main'));
  }
  const [a, b] = phones;
  check(await page1(a) === '#a5dcf5', 'phones start with the host’s color');
  await click(a, 'Theme'); await shot(a, 'theme-phone-choices'); check(await a.$eval('#themes', (d) => d.scrollHeight <= d.clientHeight), 'the theme choices fit a small phone'); await press(a, 'Night'); await press(a, 'Done'); await until(a, () => !document.querySelector('#themes')); await shot(a, 'theme-phone-night');
  await click(b, 'Theme'); await upload(b, 'shots/broken.jpg'); await until(b, () => /could not be used/.test(document.querySelector('#themes').innerText)); await upload(b, 'shots/beach.png'); await backdrop(b); await press(b, 'Done'); await shot(b, 'theme-phone-photo');
  check(true, 'a player uses a photo, and a broken one is explained');
  const before = await page1(b); await click(host, 'Theme'); await press(host, 'Lavender'); await until(b, (old) => getComputedStyle(document.body).getPropertyValue('--page').trim() !== old, before); await press(host, 'Done');
  check(await page1(a) === '#1b1440', 'a player’s own color stays when the host changes theirs');
  await new Promise((r) => setTimeout(r, 300)); await shot(host, 'theme-lobby');
  await click(host, 'Theme'); await upload(host, 'shots/beach.png'); await backdrop(host); await press(host, 'Done'); await until(host, () => !document.querySelector('#themes')); await shot(host, 'theme-photo-lobby');
  check(!(await a.$eval('#backdrop', (e) => e.style.backgroundImage)), 'the host’s photo stays on the big screen');
  await host.reload(); await until(host, () => document.querySelectorAll('.badge').length === 2); await backdrop(host); await b.reload(); await until(b, () => document.querySelector('.card-main')); await backdrop(b); check(true, 'a reload keeps the photos');
  await click(b, 'Theme'); await click(host, 'Start the game'); await until(host, () => document.querySelector('.intro')); await shot(host, 'theme-photo-intro');
  await until(b, () => document.querySelector('.answering')); check(!(await b.$('#themes')), 'the theme choices close when a question starts');
  await until(a, () => document.querySelector('.answering')); await shot(host, 'theme-photo-question'); await shot(b, 'theme-phone-photo-question'); await shot(a, 'theme-phone-night-question');
  const places = (p) => p.$$eval('.answers > *', (all) => all.map((e) => { const r = e.getBoundingClientRect(); const o = e.parentNode.getBoundingClientRect(); return `${r.x > o.x + 5 ? 'right' : 'left'} ${r.y > o.y + 5 ? 'bottom' : 'top'}`; }).join());
  for (const p of phones) check(await places(p) === 'left top,right top,left bottom,right bottom' && await places(p) === await places(host), 'phones show the answers in the same places as the big screen');
  for (const p of phones) check(await p.$eval('.answers .a2', (e) => getComputedStyle(e).color) === 'rgb(59, 10, 36)', 'the yellow answer keeps dark text');
  await a.evaluate(() => document.querySelectorAll('.answers button')[0].click()); await b.evaluate(() => document.querySelectorAll('.answers button')[1].click());
  await until(host, () => document.querySelector('.revealed')); await shot(host, 'theme-photo-reveal'); await until(b, () => document.querySelector('.right, .wrong')); await until(a, () => document.querySelector('.right, .wrong')); await shot(b, 'theme-phone-photo-result'); await shot(a, 'theme-phone-night-result');
  await until(host, () => document.querySelector('.board')); await new Promise((r) => setTimeout(r, 750)); await shot(host, 'theme-photo-board');
  await click(host, 'End game'); await until(host, () => document.querySelector('.quizzes li')); await shot(host, 'theme-photo-library');
  const { photo } = JSON.parse(await host.evaluate(() => localStorage.getItem('hunch-theme-host'))); check(photo.length <= 350000, `the photo is small enough to keep (${photo.length})`);
  await click(host, 'Theme'); await press(host, 'Remove photo'); await press(host, 'Night'); await press(host, 'Done'); await shot(host, 'theme-night-library'); check(await host.$eval('#backdrop', (e) => e.hidden), 'the photo can be removed');
  await playIt(); await until(host, () => document.querySelector('.modes')); await shot(host, 'theme-night-setup');
  check(await host.evaluate(() => localStorage.getItem('hunch-quizzes')) === quizzes, 'saved quizzes are untouched');
  } else if (part === 'ready') {
  const ask = (text) => ({ text, seconds: 60, options: [{ text: 'Yes', correct: true }, { text: 'No' }] });
  writeFileSync('shots/ready.json', JSON.stringify({ title: 'Ready', questions: [ask('One?')] })); await (await host.$('#import')).uploadFile('shots/ready.json'); await until(host, () => /“Ready” is ready/.test(document.body.innerText));
  const setup = async () => { await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Ready').querySelector('.go').click()); await until(host, () => document.querySelector('.modes')); };
  const shows = (p, sel, re) => until(p, (s, r) => new RegExp(r).test(document.querySelector(s)?.checkVisibility() ? document.querySelector(s).textContent : ''), sel, re);
  await setup(); check(await host.$eval('#ready-time', (s) => s.value) === 'none', 'there is no limit until the host picks one');
  await host.select('#ready-time', '5'); await shot(host, 'ready-setup'); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode')); await shows(host, '#ready', '^5:00 to get ready$');
  await click(host, 'Start the clock'); await shows(host, '#ready', '^Starts in 4:5'); await click(host, 'Add a minute'); await shows(host, '#ready', '^Starts in 5:5'); check(true, 'the host starts the clock and adds a minute'); await click(host, 'End game'); await until(host, () => document.querySelector('.quizzes li'));
  // The shortest time the game allows, to keep this quick.
  await host.evaluate(() => { const kept = JSON.parse(localStorage.getItem('hunch-players')); kept.timing.ready = 30; localStorage.setItem('hunch-players', JSON.stringify(kept)); });
  await setup(); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode')); const code = await host.$eval('.bigcode', (e) => e.textContent);
  const phones = []; for (const name of ['Layla', 'Omar', 'Noor']) { const p = await page(name, 375, 667, true); await p.goto(`${base}?code=${code}`); await until(p, () => document.querySelector('#name')); if (name !== 'Noor') { await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); } phones.push(p); }
  const [a, b, c] = phones;
  await click(a, 'Next'); await until(a, () => document.querySelector('#about')); await click(a, 'I’m in'); await until(a, () => document.querySelector('.card-main')); await click(b, 'Next'); await until(b, () => document.querySelector('#about')); await b.type('#about', 'Pilot');
  await until(host, () => document.querySelectorAll('.badge').length === 1); check(await a.$eval('.countdown', (e) => e.hidden), 'phones show no time before the clock starts'); await shot(host, 'ready-lobby-before');
  await click(host, 'Start the clock'); await shows(a, '.countdown', 'The game starts in 0:'); await shows(b, '.countdown', 'left, then you join'); await shows(c, '.countdown', 'left, then you join');
  await shows(host, '#count', '^1 ready, 2 not yet$'); check(true, 'the host sees who is still getting ready');
  await new Promise((r) => setTimeout(r, 600)); await shot(host, 'ready-lobby'); await shot(a, 'ready-phone-in'); await shot(b, 'ready-phone-about'); await shot(c, 'ready-phone-maker');
  await host.reload(); await shows(host, '#ready', '^Starts in 0:'); check(true, 'a host reload keeps the clock');
  await host.waitForFunction(() => document.querySelector('.intro, .asking'), { timeout: 40000 }); check(true, 'the game starts by itself');
  await until(b, () => /Look up|about someone|about you|Yes/.test(document.body.innerText)); check(true, 'a player who was still typing is in');
  await shows(c, '.countdown', 'The game has started'); await shot(c, 'ready-phone-late'); await c.type('#real-name', 'Noor Hassan'); await c.type('#name', 'Noor'); await click(c, 'Next'); await until(c, () => document.querySelector('#about')); await click(c, 'I’m in'); await until(c, () => document.querySelector('.play')); check(true, 'a player without a name can still join after the start');
  check(await host.evaluate(() => JSON.parse(sessionStorage.getItem('hunch-room')).game.players.find((p) => p.name === 'Omar').about.answer) === 'Pilot', 'their answer is kept');
  // Everyone is ready long before the clock runs out.
  await click(host, 'End game'); await until(host, () => document.querySelector('.quizzes li')); await setup(); await host.select('#ready-time', '1'); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode')); const second = await host.$eval('.bigcode', (e) => e.textContent);
  const early = []; for (const name of ['Sara', 'Ali']) { const p = await page(name, 375, 667, true); await p.goto(`${base}?code=${second}`); await until(p, () => document.querySelector('#name')); await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); await click(p, 'Next'); await until(p, () => document.querySelector('#about')); early.push(p); }
  const left = await page('Left', 375, 667, true); await left.goto(`${base}?code=${second}`); await until(left, () => document.querySelector('#name'));
  await click(host, 'Start the clock'); await shows(host, '#count', '^3 getting ready$'); check(await host.$eval('#next', (b) => b.disabled), 'the game cannot start with nobody in it'); await click(early[0], 'I’m in'); await shows(host, '#count', '^1 ready, 2 not yet$');
  await left.close(); await shows(host, '#count', '^1 ready, 1 not yet$'); check(true, 'a phone that leaves the join page stops counting');
  await click(early[1], 'I’m in'); await shows(host, '#count', '^All 2 are ready$'); await new Promise((r) => setTimeout(r, 600)); await shot(host, 'ready-everyone');
  await click(host, 'Start now'); await host.waitForFunction(() => document.querySelector('.intro, .asking'), { timeout: 5000 }); check(true, 'the host starts before the clock runs out');
  } else if (part === 'write') {
  await click(host, 'New quiz'); await host.click('[data-kind=mix]'); await host.type('#title', 'Writing'); await click(host, 'Remove');
  check(/Add a MCQ question.*Add a writing question/s.test(await host.$eval('form', (f) => f.innerText)), 'the editor offers MCQ first, and writing');
  await click(host, 'Add a writing question'); await host.type('fieldset textarea', 'What is the capital of the Maldives?'); await (await host.$('.option > input')).type('Malé'); await shot(host, 'write-editor');
  await click(host, 'Add a writing question'); await host.type('fieldset:nth-of-type(2) textarea', 'Name something every guest forgets in the room.'); await click(host, 'Save quiz'); await until(host, () => document.querySelectorAll('.quizzes li').length === 2);
  await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Writing').querySelector('.go').click()); await until(host, () => document.querySelector('.modes')); await host.click('#ask-about'); await host.select('#time', '10'); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode'));
  const code = await host.$eval('.bigcode', (e) => e.textContent); const phones = [];
  for (const name of ['Layla', 'Omar', 'Noor']) { const p = await page(name, 375, 667, true); phones.push(p); await p.goto(`${base}?code=${code}`); await until(p, () => document.querySelector('#name')); await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); await click(p, 'Join'); await until(p, () => document.querySelector('.card-main')); }
  const [a, b, c] = phones; await click(host, 'Start the game'); for (const p of phones) await until(p, () => document.querySelector('#written'));
  await shot(host, 'write-question'); await a.type('#written', 'Male City'); await shot(a, 'write-phone'); await click(a, 'Send my answer'); await until(a, () => /You wrote “Male City”/.test(document.body.innerText)); check(true, 'a player sends a typed answer');
  await b.type('#written', 'MALE'); await b.keyboard.press('Enter'); await c.type('#written', '<b>Addu</b>'); // Noor never presses the button.
  await until(host, () => document.querySelectorAll('.written button').length === 3); await until(c, () => /You wrote/.test(document.body.innerText)); check(true, 'what was still being typed is sent when time runs out');
  check(await host.$$eval('.written button', (l) => l.map((x) => x.getAttribute('aria-pressed')).join()) === 'false,true,false', 'the expected answer starts out marked'); await shot(c, 'write-phone-wait');
  await host.click('.written button'); await until(host, () => document.querySelectorAll('.written .yes').length === 2); await host.reload(); await until(host, () => document.querySelectorAll('.written .yes').length === 2); check(true, 'the host marks another, and a reload keeps it'); await shot(host, 'write-judge');
  for (const p of phones) await until(p, () => document.querySelector('#status').hidden);
  await host.evaluate(() => { const l = document.querySelector('.written'); window.old = [...l.children]; for (let i = 0; i < 97; i++) { const x = l.children[2].cloneNode(true); x.querySelector('span').textContent = 'A long answer with many words '.repeat(2); l.append(x); } }); await shot(host, 'write-judge-full'); check(await host.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'a hundred answers fit the big screen'); await host.evaluate(() => document.querySelector('.written').replaceChildren(...window.old));
  await click(host, 'Give the points'); await until(host, () => document.querySelector('.revealed')); await shot(host, 'write-reveal'); await until(a, () => document.querySelector('.right')); await until(c, () => document.querySelector('.wrong')); await shot(c, 'write-phone-wrong'); check(/Malé or Male City/.test(await c.$eval('.card-main', (e) => e.innerText)), 'phones show the right answers');
  await until(host, () => document.querySelector('.board')); check(await host.$$eval('.board li small', (l) => l.length) === 2, 'both right answers earn points'); await click(host, 'Next question'); await until(a, () => document.querySelector('#written')); await until(host, () => document.querySelector('.asking'));
  await a.type('#written', 'Their charger'); await click(a, 'Send my answer'); await until(host, () => document.querySelector('#tally')?.textContent === '1/3'); await click(host, 'Stop and see the answers'); await until(host, () => document.querySelector('.written button')); await click(host, 'Nobody was right'); await until(host, () => /Nobody had it right/.test(document.body.innerText)); check(true, 'the host can stop early and say nobody was right');
  await until(host, () => document.querySelector('.board')); await click(host, 'Show the winners'); await until(host, () => document.querySelector('.podium'));
  } else if (part === 'scramble') {
  const adds = () => host.$$eval('#adds button', (l) => l.map((b) => b.textContent).join());
  await click(host, 'New quiz'); await shot(host, 'kinds'); check(await host.$$eval('.modes strong', (l) => l.map((x) => x.textContent).join()) === 'MCQ,Theory,Scrambled words,Mix', 'a new quiz asks what kind it is');
  for (const [kind, legend] of [['quiz', '1. MCQ question'], ['write', '1. Writing question'], ['mix', '1. MCQ question']]) { await host.click(`[data-kind=${kind}]`); check(await host.$eval('legend', (l) => l.textContent) === legend, `${kind} starts with its own question`); if (kind === 'mix') check((await adds()).split(',').length === 5, 'a mix offers every type'); await click(host, 'Cancel'); await until(host, () => document.querySelector('.quizzes li')); await click(host, 'New quiz'); }
  await host.click('[data-kind=scramble]'); check(await adds() === 'Add a scrambled word,Other types of questions', 'a quiz of scrambled words offers those first'); await host.type('#title', 'Words'); await click(host, 'Save quiz'); await until(host, () => /needs a word to scramble/.test(document.querySelector('.savebar .problem').textContent));
  const word = async (n, clue, text, level) => { const f = `fieldset:nth-of-type(${n})`; if (clue) await host.type(`${f} textarea`, clue); await host.type(`${f} .the-word`, text); await host.click(`${f} [value=${level}]`); };
  await word(1, '', 'Pool', 'easy'); await click(host, 'Add a scrambled word'); await word(2, 'Where guests check in', 'Reception', 'hard'); await click(host, 'Add a scrambled word'); await word(3, 'A gift on arrival', 'Welcome drink', 'medium');
  await host.evaluate(() => document.querySelector('fieldset:nth-of-type(2)').scrollIntoView()); await shot(host, 'scramble-editor'); await click(host, 'Save quiz'); await until(host, () => document.querySelectorAll('.quizzes li').length === 2);
  await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Words').querySelector('.go').click()); await until(host, () => document.querySelector('.modes')); await host.click('#ask-about'); await host.select('#time', '30'); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode'));
  const code = await host.$eval('.bigcode', (e) => e.textContent); const phones = [];
  for (const name of ['Layla', 'Omar', 'Noor']) { const p = await page(name, 375, 667, true); phones.push(p); await p.goto(`${base}?code=${code}`); await until(p, () => document.querySelector('#name')); await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); await click(p, 'Join'); await until(p, () => document.querySelector('.card-main')); }
  const [a, b, c] = phones; await click(host, 'Start the game');
  const place = (p, letters) => p.evaluate((l) => { for (const x of l) [...document.querySelectorAll('.pool .tile:not(:disabled)')].find((t) => t.textContent === x).click(); }, letters);
  const open = async () => { for (const p of phones) await until(p, () => document.querySelector('.pool')); await until(host, () => document.querySelector('.asking .word-row')); };
  await open(); await shot(host, 'scramble-short'); check(await host.$eval('.word-row', (r) => r.textContent) !== 'POOL', 'the word is mixed'); for (const p of phones) await place(p, await p.$$eval('.pool .tile', (t) => t.map((x) => x.textContent).join('')));
  for (const p of phones) await click(p, 'Send my word'); await until(host, () => document.querySelector('.solved')); await until(host, () => document.querySelector('.board')); await click(host, 'Next question'); await until(host, () => !document.querySelector('.board')); await open();
  await shot(host, 'scramble-question'); check(!/RECEPTION/i.test(await host.evaluate(() => document.body.innerText)), 'the big screen does not show the word'); check(await a.$$eval('.pool .tile', (t) => t.length) === 11, 'a hard word has two extra letters');
  await place(a, 'RECEP'); await shot(a, 'scramble-phone'); await a.click('.word .tile:nth-child(5)'); check(await a.$$eval('.word .tile:not(.gap)', (t) => t.length) === 4, 'tapping a placed letter takes it out'); await place(a, 'PTION'); await click(a, 'Send my word'); await until(a, () => /You made “RECEPTION”/.test(document.body.innerText)); await place(b, 'NOITPECER'); await click(b, 'Send my word');
  await click(host, 'Show the answer'); await until(host, () => document.querySelector('.solved')); for (const n of [1, 2, 3, 4, 5, 6]) { await host.screenshot({ path: `shots/scramble-reveal-${n}.png` }); await new Promise((r) => setTimeout(r, 350)); }
  check(await host.$eval('.solved', (r) => r.textContent) === 'RECEPTION', 'the letters end up in order'); check(/1 of 3 got it/.test(await host.evaluate(() => document.body.innerText)), 'the big screen says how many got it'); await until(a, () => document.querySelector('.right')); await until(b, () => /The answer: Reception/.test(document.body.innerText));
  await until(host, () => document.querySelector('.board')); await shot(host, 'scramble-board'); await click(host, 'Next question'); await until(host, () => !document.querySelector('.board')); await open(); await shot(host, 'scramble-two-words'); await shot(c, 'scramble-phone-two-words'); check(!/false/.test(await c.evaluate(() => document.body.innerText)), 'a medium word has no note about extra letters');
  await place(c, 'WELCOMEDRINK'); await until(c, () => /You made “WELCOME DRINK”/.test(document.body.innerText)).catch(() => {}); await until(host, () => document.querySelector('.solved')); check(await c.waitForSelector('.right').then(() => true), 'a finished word that was not sent still counts'); await new Promise((r) => setTimeout(r, 1200)); await host.screenshot({ path: 'shots/scramble-reveal-two.png' });
  await until(host, () => document.querySelector('.board')); await click(host, 'Show the winners'); await until(host, () => document.querySelector('.podium'));
  } else if (part === 'auto') {
  const ask = (text) => ({ text, seconds: 60, options: [{ text: 'Yes', correct: true }, { text: 'No' }] });
  writeFileSync('shots/auto.json', JSON.stringify({ title: 'Auto', questions: [{ ...ask('One?'), note: 'Everyone knows' }, { type: 'poll', text: 'Which part of the shift is the best?', seconds: 60, points: 300, options: [{ text: 'The first coffee' }, { text: 'A happy guest' }, { text: 'The staff meal' }, { text: 'Handover' }] }, { type: 'truefalse', text: 'The Maldives has more land than sea.', seconds: 60, note: 'About 99% of it is sea.', options: [{ text: 'True' }, { text: 'False', correct: true }] }] })); await (await host.$('#import')).uploadFile('shots/auto.json'); await until(host, () => /“Auto” is ready/.test(document.body.innerText));
  await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Auto').querySelector('.go').click()); await until(host, () => document.querySelector('.modes'));
  check(await host.$eval('#auto-next', (s) => s.value) === 'none', 'the host moves on by hand until they pick otherwise'); await host.select('#auto-next', '3'); check(await host.$eval('#auto-next', (s) => s.selectedOptions[0].textContent) === 'Automatically, after 3 seconds', 'three seconds is the shortest choice'); await shot(host, 'auto-three'); await host.select('#auto-next', '5'); await host.click('#ask-about'); await shot(host, 'auto-setup');
  await host.evaluate(() => document.querySelector('.timing').scrollIntoView()); await host.screenshot({ path: 'shots/auto-setup-timing.png' });
  await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode')); const code = await host.$eval('.bigcode', (e) => e.textContent);
  const p = await page('Layla', 375, 667, true); await p.goto(`${base}?code=${code}`); await until(p, () => document.querySelector('#name')); await p.type('#real-name', 'Layla Hassan'); await p.type('#name', 'Layla'); await click(p, 'Join'); await until(p, () => document.querySelector('.card-main'));
  await until(host, () => document.querySelectorAll('.badge').length === 1); await click(host, 'Start the game');
  const answer = async () => { await until(p, () => document.querySelector('.answering')); await p.evaluate(() => document.querySelectorAll('.answers button')[0].click()); await until(host, () => document.querySelector('.revealed')); };
  const label = (re) => until(host, (r) => new RegExp(r).test(document.querySelector('#next')?.textContent), re);
  await answer(); await shot(host, 'auto-reveal'); check(!(await host.$('#pause')), 'the answer is only a short stop');
  await until(host, () => document.querySelector('.board')); await label('^Next question in 4$'); await shot(host, 'auto-board'); check(await host.$eval('.board header p', (e) => e.textContent) === 'Answer: Yes Everyone knows', 'the answer stays beside the scores'); check(true, 'the scores come by themselves, with a countdown');
  await click(host, 'Pause'); await label('^Next question$'); await shot(host, 'auto-paused');
  // The longest answer and fact, over a full scoreboard.
  const over = await host.evaluate(() => { const list = document.querySelector('.board ol'); while (list.children.length < 6) list.append(list.children[0].cloneNode(true)); document.querySelector('.board header p').textContent = 'A long answer with words '.repeat(12); return document.documentElement.scrollHeight - innerHeight; });
  await host.screenshot({ path: 'shots/auto-full.png' }); check(over <= 0, `a full scoreboard with a long answer fits (${over})`); await new Promise((r) => setTimeout(r, 6000));
  check(await host.evaluate(() => !!document.querySelector('.board') && !document.querySelector('#pause').checkVisibility()), 'a paused screen stays'); await click(host, 'Next question');
  await until(p, () => document.querySelector('.answering')); await shot(host, 'points-question'); await shot(p, 'points-phone');
  check(await host.$eval('header p', (e) => e.textContent) === 'Question 2 of 3. No wrong answer, 300 points for answering in time', 'a question with no wrong answer says what it is worth');
  await answer(); await shot(host, 'points-reveal'); await until(p, () => /\+300/.test(document.body.innerText)); check(await p.$('.cheer'), 'the character says something when the points come'); await shot(p, 'points-phone-result'); await until(host, () => document.querySelector('.board')); await shot(host, 'points-board');
  check(/^Most chosen: /.test(await host.$eval('.board header p', (e) => e.textContent)), 'its points go to the scores'); await click(host, 'Pause'); await click(host, 'Next question');
  await until(p, () => document.querySelector('.answering')); await shot(host, 'truefalse-question'); await shot(p, 'truefalse-phone');
  check(await host.$eval('header p', (e) => e.textContent) === 'True or false? Question 3 of 3' && await p.$$eval('.answers button', (b) => b.map((x) => x.textContent).join()) === 'True,False', 'a true or false question plays');
  await answer(); await shot(host, 'truefalse-reveal'); await until(p, () => /It was False/.test(document.body.innerText)); await new Promise((r) => setTimeout(r, 800)); await shot(p, 'cheer-wrong'); await until(host, () => document.querySelector('.board')); await label('^Show the winners in 4$'); await host.reload(); await label('^Show the winners in 5$'); await until(p, () => document.querySelector('#status').hidden);
  await until(host, () => document.querySelector('.board')); await label('^Show the winners in'); await until(host, () => document.querySelector('.podium')); check(true, 'after a host reload the game still moves on, up to the winners');
  await click(host, 'Back to quizzes'); await until(host, () => document.querySelector('.quizzes li')); await click(host, 'Play'); await until(host, () => document.querySelector('.modes')); check(await host.$eval('#auto-next', (s) => s.value) === '5', 'the choice is remembered');
  } else if (part === 'teams') {
  const ask = (text) => ({ text, seconds: 60, options: [{ text: 'Yes', correct: true }, { text: 'No' }, { text: 'Maybe' }] });
  writeFileSync('shots/teams.json', JSON.stringify({ title: 'Teams', questions: [ask('One?'), ask('Two?')] }));
  await (await host.$('#import')).uploadFile('shots/teams.json'); await until(host, () => /“Teams” is ready/.test(document.body.innerText));
  const pick = async () => { await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.querySelector('h2').textContent === 'Teams').querySelector('.go').click()); await until(host, () => document.querySelector('.modes')); };
  const rename = async (i, name) => { const box = (await host.$$('.team-row input'))[i]; await box.evaluate((b) => b.select()); await box.type(name); };
  await pick(); check(!(await host.evaluate(() => document.querySelector('.team-row')?.offsetParent)), 'individuals is the first choice, with no teams showing');
  await (await host.$$('.mode'))[1].click(); await rename(0, 'Front Office'); await rename(1, 'front office');
  await click(host, 'Open the game'); await until(host, () => /same name/.test(document.querySelector('.problem').textContent)); check(true, 'two teams cannot share a name');
  await host.click('#ask-about'); await rename(1, 'Housekeeping'); await click(host, 'Add a team'); await rename(2, 'Food and Beverage'); await host.select('#time', '20'); await host.select('#hint-time', '15'); await host.select('#time', '10');
  check(await host.$eval('#hint-time', (s) => s.value) === 'half', 'a hint cannot open after the time is up'); await host.select('#time', '45'); await host.select('#hint-time', 'button'); await shot(host, 'teams-setup');
  await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode'));
  const code = await host.$eval('.bigcode', (e) => e.textContent);
  const phones = [];
  for (const [name, team] of [['Layla', 'Front Office'], ['Omar', 'Front Office'], ['Christopher Lee', 'Housekeeping']]) {
    const p = await page(name, 375, 667, true); phones.push(p);
    await p.goto(`${base}?code=${code}`); await until(p, () => document.querySelector('#name')); await click(p, 'Surprise me'); await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); await click(p, 'Next');
    await until(p, () => document.querySelector('.teams')); if (phones.length === 1) await shot(p, 'phone-teams');
    await click(p, team); await until(p, () => document.querySelector('.card-main'));
  }
  await until(host, () => document.querySelectorAll('.chip').length === 3); await new Promise((r) => setTimeout(r, 500)); await shot(host, 'teams-lobby'); await shot(phones[0], 'phone-teams-lobby');
  check((await host.$$eval('.crew-list', (l) => l.map((x) => x.querySelectorAll('.chip').length))).join() === '2,1,0', 'players are listed under their team');
  const loops = (n) => until(host, (k) => window.loops.length === k, n);
  await host.click('.bigcode'); await loops(1); await click(host, 'Music and sounds'); await click(host, 'Sounds only'); await click(host, 'Sound off'); await loops(2); check(true, 'the lobby has music, and one button turns it off and on');
  await click(host, 'Start the game');
  for (let n = 0; n < 2; n++) {
    await Promise.all(phones.map((p) => until(p, () => document.querySelector('.answering'))));
    await until(host, () => window.loops.at(-1) === 17.1);
    if (!n) {
      check(await host.$eval('.clock', (c) => Number(c.textContent) > 40), 'the host’s time replaces the question’s own'); await shot(phones[0], 'phone-hint-host'); await shot(host, 'hint-button');
      check(await phones[0].$eval('#hint', (e) => e.textContent) === 'The host can open a hint', 'the hint waits for the host'); await click(host, 'Open the hint');
      await until(phones[0], () => document.querySelector('#hint button')?.disabled === false); check(!(await host.$('#give-hint')), 'the host opens the hint, once');
    }
    // Layla is right, Omar is wrong, and Christopher is right the second time only.
    for (const [i, p] of phones.entries()) await p.evaluate((k) => document.querySelectorAll('.answers button')[k].click(), [0, 1, 1 - n][i]);
    await until(host, () => document.querySelector('.revealed'));
    await until(host, () => document.querySelector('.board')); await new Promise((r) => setTimeout(r, 750));
    if (!n) {
      await host.reload(); await until(host, () => document.querySelectorAll('.board li').length === 2);
      check(/^1Front Office/.test(await host.$eval('.board li', (l) => l.textContent)), 'the scoreboard shows teams, also after a host reload');
      for (const p of phones) await until(p, () => document.querySelector('#status').hidden);
      await new Promise((r) => setTimeout(r, 1000)); await host.click('.board h1'); await loops(1); await shot(host, 'teams-board'); await shot(phones[0], 'phone-teams-board'); check((await Promise.all(phones.map((p) => p.$('.cheer')))).every(Boolean), 'and when the scores come');
    }
    await host.evaluate(() => document.querySelector('#next').click());
  }
  await until(host, () => document.querySelectorAll('.place').length === 2); await until(phones[0], () => document.querySelectorAll('.standings').length === 2);
  await until(host, () => window.loops.at(-1) === 15.5); check((await host.evaluate(() => window.loops.join())) === '18.5,17.1,18.5,15.5', `each part of the game has its own music, also after a reload (${await host.evaluate(() => window.loops.join())})`); await shot(host, 'teams-end'); await shot(phones[0], 'phone-teams-end');
  await click(host, 'Fun awards'); await until(host, () => document.querySelector('.awards .last')); await new Promise((r) => setTimeout(r, 5200)); await shot(host, 'teams-awards'); await click(host, 'Full results'); await until(host, () => document.querySelectorAll('.results ol li').length === 3); check((await host.$$('.team-scores li')).length === 2, 'full results list teams and players'); await shot(host, 'teams-results');
  await click(host, 'Back to quizzes'); await until(host, () => document.querySelector('.quizzes li')); await pick();
  check((await host.$$eval('.team-row input', (l) => l.map((x) => x.value))).join() === 'Front Office,Housekeeping,Food and Beverage', 'team names are remembered'); check((await host.$$eval('#time, #hint-time', (l) => l.map((x) => x.value))).join() === '45,button', 'the timing is remembered');
  } else {

  // Stands in for the host's Google script.
  const mails = []; let mailWorks = false;
  await host.setRequestInterception(true);
  host.on('request', (r) => {
    if (!r.url().startsWith('https://script.google.com/')) return r.continue();
    const mail = JSON.parse(r.postData()); if (mailWorks) mails.push(mail);
    r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(mailWorks ? { ok: true } : { error: 'Not today' }) });
  });
  await click(host, 'Answers email'); await host.type('#script-url', 'https://script.google.com/macros/s/abc/exec'); await shot(host, 'answers-email'); await click(host, 'Save and send a test');
  await until(host, () => /could not send the email: Not today/.test(document.body.innerText)); mailWorks = true; await click(host, 'Save and send a test');
  await until(host, () => /Test email sent/.test(document.body.innerText)); check(mails.length === 1, 'the answers email is set up with a test, and a failure is explained'); mailWorks = false;
  await click(host, 'Play'); await until(host, () => document.querySelector('.modes')); await shot(host, 'who-plays'); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode'));
  const code = await host.$eval('.bigcode', (e) => e.textContent);
  const who = [['Layla', 'Too easy', 'Mango'], ['Omar', '', 'Pigeons'], ['Christopher Lee', 'Beginner’s luck, honestly', 'Lifeguard']];
  const phones = []; const asked = [];
  for (const [i, [name, phrase, about]] of who.entries()) {
    const p = await page(name, 375, 667, true); phones.push(p);
    if (i === 0) { await p.goto(base); await until(p, () => document.querySelector('#code')); await shot(p, 'home'); await p.type('#code', code); await click(p, 'Join the game'); }
    else await p.goto(`${base}?code=${code}`);
    await until(p, () => document.querySelector('#name')); await click(p, 'Surprise me');
    await p.type('#real-name', `${name} Hassan`); await p.type('#name', name); await p.type('#phrase', phrase);
    if (i === 0) {
      writeFileSync('shots/broken.jpg', 'nope'); await (await p.$('#photo')).uploadFile('shots/broken.jpg');
      await until(p, () => /could not be used/.test(document.body.innerText)); check(true, 'broken photo explained');
      // A large, noisy picture is the hardest to shrink.
      const picture = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; const x = c.getContext('2d'); for (let k = 0; k < 40000; k++) { x.fillStyle = `hsl(${Math.random() * 360} 70% 60%)`; x.fillRect(Math.random() * 1500, Math.random() * 2000, 40, 40); } x.fillStyle = '#c98b5e'; x.beginPath(); x.ellipse(750, 850, 420, 560, 0, 0, 7); x.fill(); x.fillStyle = '#222'; for (const [a, b, r] of [[600, 750, 50], [900, 750, 50], [750, 1100, 110]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } return c.toDataURL('image/png').split(',')[1]; });
      writeFileSync('shots/photo.png', Buffer.from(picture, 'base64')); await (await p.$('#photo')).uploadFile('shots/photo.png');
      await until(p, () => document.querySelector('.preview image[href]')); await shot(p, 'maker-photo');
    }
    if (i === 0) { await click(p, 'Hat'); await shot(p, 'maker'); }
    if (i === 1) {
      const pressed = () => p.$$eval('.kinds button', (b) => b.filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.textContent).join());
      await click(p, 'Man'); await click(p, 'Face'); check(await p.$('[aria-label="Short beard"]') && !(await p.$('[aria-label="Smile with make-up"]')), 'a man gets his own choices'); await p.evaluate(() => scrollTo(0, 330)); await shot(p, 'man');
      await p.click('[aria-label="Short beard"]');
      await click(p, 'Woman'); await click(p, 'Tops'); check((await pressed()) === 'Woman' && await p.$('[aria-label="Long tunic"]') && !(await p.$('[aria-label="Three-piece suit"]')), 'a woman gets her own choices');
      await p.evaluate(() => [...document.querySelectorAll('.parts > button')].at(-1).click()); check(await p.$('[aria-label="Three-piece suit"]'), 'the other choices are one tap away');
      await p.click('[aria-label="Front desk dress"]'); await click(p, 'Bottoms'); check((await p.$eval('.parts', (x) => x.innerText)).includes('changes your outfit'), 'a dress is explained under Bottoms'); await p.evaluate(() => scrollTo(0, 330)); await shot(p, 'dress-bottoms');
      await p.click('[aria-label="Pencil skirt"]'); await click(p, 'Tops'); check(await p.$eval('[aria-label="T-shirt"]', (b) => b.getAttribute('aria-pressed')) === 'true', 'picking a skirt swaps the dress for a T-shirt');
      await click(p, 'Man'); await click(p, 'Face'); check(await p.$eval('[aria-label="Short beard"]', (b) => b.getAttribute('aria-pressed')) === 'true', 'the man is as he was'); await click(p, 'Woman');
      for (const tab of ['Body', 'Face', 'Hair', 'Hats', 'Tops', 'Bottoms', 'Shoes', 'Glasses', 'Extras', 'Items', 'Tops']) { await click(p, tab); await p.evaluate(() => scrollTo(0, 330)); await shot(p, `person-${tab.toLowerCase()}`); }
      await p.click('[aria-label="Resort uniform"]'); await click(p, 'Hats'); await p.click('[aria-label="Captain’s cap"]');
      check(await p.$$eval('.kinds button', (b) => b.map((x) => x.textContent).join()) === 'Man,Woman', 'a player is a man or a woman'); await click(p, 'Man');
      await click(p, 'Woman'); await click(p, 'Tops'); check(await p.$eval('[aria-label="Resort uniform"]', (b) => b.getAttribute('aria-pressed')) === 'true', 'going back keeps the person as they were');
    }
    await click(p, 'Next'); await until(p, () => document.querySelector('#about'));
    asked.push(await p.$eval('label[for=about]', (l) => l.textContent)); await p.type('#about', about);
    if (i === 0) await shot(p, 'about');
    await click(p, 'I’m in'); await until(p, () => document.querySelector('.card-main'));
  }
  check(new Set(asked).size === 3, `each player gets a different question (${asked.join(' ')})`);
  await until(host, () => document.querySelectorAll('.badge').length === 3);
  const pictured = (p, where) => until(p, (w) => document.querySelector(`${w} image[href^="data:image/jpeg"]`), where);
  await pictured(host, '.badge'); await pictured(phones[0], '.card-main'); check(true, 'photo shows on the big screen and the phone');
  await new Promise((r) => setTimeout(r, 700)); await shot(host, 'lobby');
  // The next change to the players replaces these copies.
  const placed = await host.evaluate(() => {
    for (const side of document.querySelectorAll('.side')) for (let n = 0; n < 20; n++) side.append(side.children[0].cloneNode(true));
    const box = document.querySelector('.ticket').getBoundingClientRect();
    return { off: Math.abs(box.left + box.right - innerWidth) / 2, over: document.documentElement.scrollHeight - innerHeight };
  });
  check(placed.off < 1 && placed.over <= 0, 'the code stays in the middle, and a full room fits the screen'); await shot(host, 'lobby-full');
  await phones[1].reload(); await until(phones[1], () => document.querySelector('.card-main'));
  check((await host.$$('.badge')).length === 3, 'phone reload keeps the same player');
  await host.reload(); await until(host, () => document.querySelectorAll('.badge').length === 3); await pictured(host, '.badge'); check(true, 'host reload keeps the game and the photo');

  await click(host, 'Start the game');
  const taken = new Set(); let subjects = 0;
  for (let n = 0; n < 12; n++) {
    await until(host, () => /asking|end/.test(document.querySelector('#app').className) && !/revealed/.test(document.querySelector('#app').className));
    if (await host.$('.podium')) break;
    const kind = await host.evaluate(() => (/Who said/.test(document.querySelector('header p').textContent) ? 'who' : /What did/.test(document.querySelector('header p').textContent) ? 'what' : /No wrong answer/.test(document.querySelector('header p').textContent) ? 'poll' : 'quiz'));
    const first = !taken.has(kind); taken.add(kind);
    if (first) await shot(host, `q-${kind}`);
    await Promise.all(phones.map((p) => until(p, () => document.querySelector('.answering, .secret'))));
    if (n === 1) { await host.reload(); await until(host, () => /asking/.test(document.querySelector('#app').className)); await until(host, () => document.querySelector('#tally')?.textContent === '0/3'); check(true, 'host reload mid-question: phones came back'); }
    const secret = await Promise.all(phones.map((p) => p.$('.secret')));
    if (kind === 'quiz' && first) {
      const [p] = phones; const text = () => document.querySelector('#hint').textContent;
      check(await p.evaluate(() => document.querySelector('#hint button').disabled), 'the hint waits'); await shot(p, 'phone-hint-waiting');
      await p.waitForFunction(() => !document.querySelector('#hint button').disabled, { timeout: 25000 }); await shot(p, 'phone-hint-open');
      await click(p, 'Get a hint for half the points'); await until(p, () => document.querySelector('#hint p')); await shot(p, 'phone-hint-taken');
      console.log('hint:', await p.evaluate(text)); check(!!(await phones[1].$('#hint button')), 'only the player who asked gets the hint');
    }
    for (const [i, p] of phones.entries()) {
      if (secret[i]) { subjects++; if (subjects === 1) await shot(p, 'secret'); continue; }
      if (first && !taken.has(kind + 'p')) { taken.add(kind + 'p'); await shot(p, `phone-${kind}`); }
      await p.evaluate((k) => { const b = document.querySelectorAll('.answers button'); if (!b.length) throw new Error('phone has no answers: ' + document.querySelector('#app').className + ' | ' + document.body.innerText); b[k % b.length].click(); }, i + n);
    }
    await until(host, () => document.querySelector('.revealed')); if (first) await shot(host, `reveal-${kind}`);
    if (kind === 'quiz' && first) await shot(phones[0], 'phone-result');
    if (kind === 'poll') await host.evaluate(() => document.querySelector('#next').click());
    else { await until(host, () => document.querySelector('.board')); await new Promise((r) => setTimeout(r, 750)); await shot(host, 'board'); await host.evaluate(() => document.querySelector('#next').click()); }
  }
  await until(host, () => document.querySelector('.podium')); check(await host.evaluate(() => { const place = document.querySelector('.place:has(q)') ?? document.querySelector('.place:nth-child(2)'); const q = place.querySelector('q') ?? place.insertBefore(document.createElement('q'), place.firstChild); const old = q.textContent; q.textContent = 'Too easy'; const fits = document.documentElement.scrollHeight <= innerHeight; old ? (q.textContent = old) : q.remove(); return fits; }), 'the winners fit the big screen, also with a victory phrase'); await shot(host, 'end'); await shot(phones[0], 'phone-end');
  check(await phones[0].$$eval('.standings li', (l) => l.length === 3 && l.every((x) => / Hassan/.test(x.textContent))) && !!(await phones[0].$('.standings .me')), 'phones show everyone’s final place, with real names'); await phones[0].evaluate(() => scrollTo(0, 9999)); await shot(phones[0], 'phone-end-results');
  await until(host, () => /Try again/.test(document.querySelector('#email').textContent)); await shot(host, 'end-email-failed'); mailWorks = true;
  await click(host, 'Answers not sent. Try again'); await until(host, () => /emailed to you/.test(document.querySelector('#email').textContent));
  check(mails.length === 2 && who.every(([name, , answer], i) => mails[1].body.includes(`${name} Hassan, playing as ${name}\n${asked[i]}\nAnswer: ${answer}`)), 'the answers are emailed with names, after a retry');
  await click(host, 'Fun awards'); await until(host, () => document.querySelector('.awards .last')); await new Promise((r) => setTimeout(r, 5200)); await shot(host, 'awards'); check((await Promise.all(phones.map((p) => p.$('.my-award')))).some(Boolean), 'an award also shows on its winner’s phone');
  await click(host, 'Full results'); await until(host, () => document.querySelectorAll('.results li').length === 3); check(await host.$$eval('.results li small', (l) => l.filter((x) => / Hassan$/.test(x.textContent)).length === 3), 'the final scoreboard has real names'); await shot(host, 'results');
  await host.reload(); await until(host, () => document.querySelector('.podium')); await click(host, 'Fun awards'); await click(host, 'Full results'); check((await host.$$('.results li')).length === 3, 'a host reload keeps the final results'); await until(host, () => /emailed to you/.test(document.querySelector('#email')?.textContent)); check(mails.length === 2, 'a host reload does not email the answers twice');
  for (const p of phones) await until(p, () => document.querySelector('#status').hidden);
  await new Promise((r) => setTimeout(r, 1000));
  check(subjects === 3, `three questions were about players (${subjects})`);
  await click(host, 'Back to quizzes'); await until(host, () => document.querySelector('.quizzes li'));
  await until(phones[0], () => document.querySelector('#code')); check(true, 'closing sends phones home');
  await click(host, 'Play'); await until(host, () => document.querySelector('.modes')); await click(host, 'Open the game'); await until(host, () => document.querySelector('.bigcode'));
  const code2 = await host.$eval('.bigcode', (e) => e.textContent);
  await phones[0].$eval('#code', (e) => (e.value = '')); await phones[0].type('#code', code2); await click(phones[0], 'Join the game');
  await until(phones[0], () => document.querySelector('#name')); await click(phones[0], 'Next'); await until(phones[0], () => document.querySelector('#about')); await click(phones[0], 'I’m in');
  await until(host, () => document.querySelectorAll('.badge').length === 1); check(true, 'same phone and host can play a second game');
  await host.evaluate(() => document.querySelector('.badge button').click());
  await until(phones[0], () => /removed you/.test(document.body.innerText)); check(true, 'host can remove a player');
  await click(host, 'End game'); await until(host, () => document.querySelector('.quizzes li'));

  // A picture question: blurred at first, clear only as time runs out, and a reload carries on where it was.
  const photo = await host.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 750; const x = c.getContext('2d'); x.fillStyle = '#7fb4c9'; x.fillRect(0, 0, 600, 750); x.fillStyle = '#c98b5e'; x.beginPath(); x.ellipse(300, 380, 190, 250, 0, 0, 7); x.fill(); x.fillStyle = '#222'; for (const [a, b, r] of [[230, 330, 24], [370, 330, 24], [300, 500, 50]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } return c.toDataURL('image/jpeg'); });
  writeFileSync('shots/photo.xlsx', writeSheet({ title: 'Photo round', questions: [{ type: 'quiz', text: 'Who is this?', seconds: 16, note: '', picture: photo, options: [{ text: 'Ana', correct: true }, { text: 'Ben' }] }] }));
  await (await host.$('#import')).uploadFile('shots/photo.xlsx'); await until(host, () => /“Photo round” is ready/.test(document.body.innerText));
  await host.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await host.evaluate(() => [...document.querySelectorAll('.quizzes li')].find((l) => l.innerText.includes('Photo round')).querySelector('.go').click()); await until(host, () => document.querySelector('.modes')); await host.select('#time', 'own'); await click(host, 'Open the game');
  await until(host, () => document.querySelector('.bigcode'));
  await phones[1].goto(`${base}?code=${await host.$eval('.bigcode', (e) => e.textContent)}`); await until(phones[1], () => document.querySelector('#name')); await click(phones[1], 'Next'); await until(phones[1], () => document.querySelector('#about')); await phones[1].type('#about', 'Early answer'); await click(phones[1], 'I’m in');
  await until(host, () => document.querySelectorAll('.badge').length === 1); await click(host, 'Start the game');
  const blur = () => host.evaluate(() => Number(/blur\(([\d.]+)px/.exec(document.querySelector('.picture').style.filter)?.[1] ?? 0));
  await until(host, () => document.querySelector('.asking .picture')); const start = await blur(); await shot(host, 'photo-blurred');
  await new Promise((r) => setTimeout(r, 3000)); await host.reload(); await until(host, () => document.querySelector('.asking .picture'));
  const later = await blur(); await shot(host, 'photo-clearing');
  check(start > 20 && later > 0 && later < start * 0.9, `the photo clears slowly, and a reload carries on (${start} then ${later})`);
  await until(phones[1], () => document.querySelector('.answers button')); check(!(await phones[1].$('.picture')), 'the phone does not get the photo');
  const clock = (s) => until(host, (s) => document.querySelector('.clock').textContent === s, s);
  await clock('8'); const half = await blur(); await shot(host, 'photo-halfway'); await clock('1'); const end = await blur(); await shot(host, 'photo-clear');
  check(half > 5 && end < 1, `the photo is still blurred halfway and clear at the end (${half} then ${end})`);
  await phones[1].evaluate(() => document.querySelector('.answers button').click()); await until(host, () => document.querySelector('.revealed .picture')); await shot(host, 'photo-reveal');
  await click(host, 'End game'); await until(host, () => /emailed to you/.test(document.querySelector('#email')?.textContent)); check(mails.length === 3 && /Early answer/.test(mails[2].body), 'a game that is stopped early still emails its answers'); await shot(host, 'library-emailed');
  }
} catch (e) { check(false, e.stack); for (const c of browser.browserContexts()) for (const p of await c.pages()) if (p.url().startsWith('http')) console.log('STATE', await p.evaluate(() => document.querySelector('#app').className + ' | ' + document.body.innerText.replace(/\n+/g, ' / ').slice(0, 260))); }
check(!errors.length, `no page errors ${errors.join('; ')}`);
await browser.close(); srv?.kill();
