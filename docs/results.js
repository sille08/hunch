// The final results as plain text, and emailing them to the host. The email is sent by a small script in the host's
// own Google account, which can only write to its owner. Its address stays in this browser, like the relay's password.
const KEY = 'hunch-results-script';
const LINK_MAX = 1900; // Mail apps on Windows cut or refuse longer links.

const points = (n) => `${n.toLocaleString('en')} point${n === 1 ? '' : 's'}`;
const line = (p) => `${p.rank}. ${p.name}: ${points(p.score)}, ${p.right} right`;

function write({ title, players, awards = [] }, when, listed = players.length) {
  const hidden = players.length - listed;
  return [
    title,
    `Played ${when}, ${players.length} player${players.length === 1 ? '' : 's'}`,
    '',
    'Final results',
    ...players.slice(0, listed).map(line),
    ...(hidden ? [`…and ${hidden} more. Use “Copy results” on the host screen for the full list.`] : []),
    ...(awards.length ? ['', 'Awards', ...awards.map((a) => `${a.title}: ${a.winners.map((w) => w.name).join(' and ')} (${a.detail})`)] : []),
  ].join('\n');
}

const subject = ({ title }) => `${title}: final results`;
export const resultsText = (results, when) => write(results, when);

/** A link that opens a ready-written email. A very long list is shortened, and the email says so. */
export function resultsLink(results, when) {
  const link = (listed) =>
    `mailto:?subject=${encodeURIComponent(subject(results))}&body=${encodeURIComponent(write(results, when, listed).replaceAll('\n', '\r\n'))}`;
  let listed = results.players.length;
  while (listed > 1 && link(listed).length > LINK_MAX) listed--;
  return link(listed);
}

/** What the host pastes into Google Apps Script. The id stops a retry from sending the same results twice. */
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

export const sendResults = (url, results, when, id) => send(url, { id, subject: subject(results), body: resultsText(results, when) });
export const sendTest = (url) => send(url, { id: crypto.randomUUID(), subject: 'Front Office Games: test email', body: 'It works. The final results of your games will arrive here.' });
