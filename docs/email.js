// What players said about themselves, as plain text, and emailing it to the host. The email is sent by a small script in
// the host's own Google account, which can only write to its owner. Its address stays in this browser, like the relay's password.
const KEY = 'hunch-email-script';
const LINK_MAX = 1900; // Mail apps on Windows cut or refuse longer links.

/** The real name first, because the host wants to know who it was. */
const who = ({ name, realName }) => (realName && realName !== name ? `${realName}, playing as ${name}` : name);
const list = (label, players) => (players.length ? ['', `${label}: ${players.map(who).join(', ')}`] : []);

function write({ title, when, players }, listed = Infinity) {
  const answered = players.filter((p) => p.answer);
  const hidden = answered.length - listed;
  return [
    title,
    `Played ${new Date(when).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, ${players.length} player${players.length === 1 ? '' : 's'}`,
    '',
    'What players said about themselves',
    ...answered.slice(0, listed).flatMap((p) => ['', p.team ? `${who(p)} (${p.team})` : who(p), p.question, `Answer: ${p.answer}`]),
    ...(hidden > 0 ? ['', `…and ${hidden} more that did not fit. Set up “Answers email” on the host page to get every answer.`] : []),
    ...(hidden > 0 ? [] : [...list('Did not answer', players.filter((p) => p.question && !p.answer)), ...list('Joined too late to be asked', players.filter((p) => !p.question))]),
  ].join('\n');
}

const subject = ({ title }) => `${title}: what players said`;
export const answersText = (report) => write(report);

/** A link that opens a ready-written email. A very long list is shortened, and the email says so. */
export function answersLink(report) {
  const link = (listed) => `mailto:?subject=${encodeURIComponent(subject(report))}&body=${encodeURIComponent(write(report, listed).replaceAll('\n', '\r\n'))}`;
  let listed = report.players.filter((p) => p.answer).length;
  while (listed > 1 && link(listed).length > LINK_MAX) listed--;
  return link(listed);
}

/** What the host pastes into Google Apps Script. The id stops a retry from sending the same email twice. */
export const SCRIPT = `function doPost(e) {
  let reply = { ok: true };
  try {
    const { id, subject, body } = JSON.parse(e.postData.contents);
    const sent = CacheService.getScriptCache();
    if (!sent.get(String(id))) {
      const me = Session.getEffectiveUser().getEmail();
      MailApp.sendEmail(me, String(subject).slice(0, 200), String(body).slice(0, 20000), { name: 'Front Office Games' });
      sent.put(String(id), 'sent', 21600);
    }
  } catch (error) {
    reply = { error: error.message };
  }
  return ContentService.createTextOutput(JSON.stringify(reply)).setMimeType(ContentService.MimeType.JSON);
}
`;

export function cleanScriptUrl(text) {
  const url = String(text ?? '').trim();
  if (/^https:\/\/script\.google\.com\/.*\/dev$/.test(url)) throw new Error('That is the test address. Use the web app address that ends in /exec.');
  if (!/^https:\/\/script\.google\.com\/(a\/(macros\/)?[\w.-]+\/)?(macros\/)?s\/[\w-]+\/exec$/.test(url)) throw new Error('That does not look like a web app address. It starts with https://script.google.com and ends in /exec.');
  return url;
}

export const loadScript = () => localStorage.getItem(KEY);
export const saveScript = (url) => (url ? localStorage.setItem(KEY, url) : localStorage.removeItem(KEY));

async function send(url, message) {
  let reply;
  try {
    // Sent as plain text, because Google's scripts cannot answer the check a browser makes before sending JSON.
    const res = await fetch(url, { method: 'POST', body: JSON.stringify(message), credentials: 'omit', keepalive: true, signal: AbortSignal.timeout(30_000) });
    reply = await res.json();
  } catch {
    throw new Error('Your Google script did not answer. Check the address, and that “Who has access” is set to “Anyone”.');
  }
  if (!reply?.ok) throw new Error(`Google could not send the email: ${reply?.error ?? 'no reason given'}`);
}

export const sendAnswers = (url, report) => send(url, { id: report.id, subject: subject(report), body: answersText(report) });
export const sendTest = (url) => send(url, { id: crypto.randomUUID(), subject: 'Front Office Games: test email', body: 'It works. What players say about themselves will arrive here after every game.' });
