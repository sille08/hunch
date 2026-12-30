// The host's side: this browser tab runs the game, and phones connect to it.
// The game is saved in the tab after every change, so reloading the page picks it up again.
import { Game, randomInt } from './game.js';
import { PREFIX } from './link.js';
import { loadRelay, peerOptions } from './relay.js';
import { loadTheme } from './theme.js';
import qrcode from './vendor/qrcode.mjs';

const SAVE = 'hunch-room';
const AWAY_MS = 14_000;
const BUSY_MS = 45_000; // Longer for the join page, because choosing a photo can pause it.

export const savedRoom = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SAVE));
  } catch {
    return null;
  }
};

const joinUrl = () => new URL('./', location.href).href;
function qrImage(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createDataURL(8, 16);
}

export function openRoom({ quiz, teams, askAbout, timing, saved, onMessage, onStatus }) {
  let code = saved?.code ?? String(randomInt(900000) + 100000);
  let peer;
  let ready = false;
  let closed = false;
  const links = new Map(); // player id -> connection
  const joining = new Set(); // connections still on the join page
  let waiting = 0; // how many of them the host last heard about
  let told = ''; // the clock they last heard about
  const sent = new WeakMap(); // connection -> last screen sent, to skip repeats
  const pictured = new WeakMap(); // connection -> ids of photos it already has
  const onScreen = new Set(); // the same for this tab

  const hooks = { onChange: () => update() };
  const game = saved ? Game.restore(saved.game, hooks) : new Game(quiz, { ...hooks, teams, askAbout, timing });

  function announce() {
    ready = true;
    const url = joinUrl();
    onMessage({ type: 'hosting', code, joinUrl: url, qr: qrImage(`${url}?code=${code}`) });
    update();
  }

  /** Phones on the join page that have not joined yet. One that went quiet stops counting. */
  const busyPhones = () => [...joining].filter((conn) => Date.now() - conn.heard < BUSY_MS).length;

  function update() {
    if (!ready || closed) return;
    try {
      sessionStorage.setItem(SAVE, JSON.stringify({ code, game: game.snapshot() }));
    } catch (e) {
      console.error('Could not save the game', e);
    }
    for (const [id, data] of game.photos) {
      if (onScreen.has(id)) continue;
      onScreen.add(id);
      onMessage({ type: 'photo', id, data });
    }
    if (game.phase === 'end') onMessage({ type: 'report', report: game.report() });
    waiting = busyPhones();
    onMessage({ ...game.hostView(), waiting });
    const clock = `${game.phase === 'lobby'}:${game.startsAt}`;
    if (clock !== told) for (const conn of joining) conn.open && conn.send({ type: 'clock', ...game.clock() });
    told = clock;
    for (const [id, conn] of links) {
      const p = game.players.get(id);
      if (p) sendView(conn, p);
    }
  }

  function sendView(conn, p) {
    const view = game.playerView(p);
    const key = JSON.stringify({ ...view, remaining: 0 });
    if (sent.get(conn) === key || !conn.open) return;
    sent.set(conn, key);
    conn.send(view);
    // Photos go after the screen, so a slow connection never delays the question.
    const has = pictured.get(conn) ?? new Set();
    pictured.set(conn, has);
    for (const photo of game.photosFor(view)) {
      if (has.has(photo.id)) continue;
      has.add(photo.id);
      conn.send(photo);
    }
  }

  // ---- phones ----

  const theme = () => ({ type: 'theme', color: loadTheme('host').color });

  function attach(conn, player) {
    const old = links.get(player.id);
    links.set(player.id, conn);
    joining.delete(conn);
    conn.player = player;
    if (old && old !== conn) {
      old.player = null;
      old.send({ type: 'replaced' });
      setTimeout(() => old.close(), 500);
    }
    conn.send(theme());
    conn.send({ type: 'joined', code, token: player.token });
    game.setConnected(player, true);
  }

  function detach(conn) {
    const { player } = conn;
    conn.player = null;
    if (joining.delete(conn)) update();
    if (!closed && player && links.get(player.id) === conn) {
      links.delete(player.id);
      game.setConnected(player, false);
    }
  }

  const fromPhone = {
    ping: (conn) => conn.send({ type: 'pong' }),
    look(conn) {
      if (game.phase === 'end') throw new Error('That game has finished.');
      conn.send(theme());
      joining.add(conn);
      conn.send({ type: 'room', code, title: game.quiz.title, clock: game.clock(), ask: game.deal(), teams: game.teams?.map(({ name, color }) => ({ name, color })) });
      update();
    },
    // Someone still on the join page whose connection came back.
    busy(conn) {
      joining.add(conn);
      conn.send(theme());
      conn.send({ type: 'clock', ...game.clock() });
      update();
    },
    join: (conn, m) => conn.player || attach(conn, game.join(m)),
    rejoin(conn, m) {
      const player = game.byToken(m.token);
      player ? attach(conn, player) : conn.send({ type: 'closed', reason: '' });
    },
    answer: (conn, m) => conn.player && game.answer(conn.player, m.choice, m.step),
    hint: (conn, m) => conn.player && game.hint(conn.player, m.step),
  };

  function welcome(conn) {
    conn.heard = Date.now();
    conn.on('data', (m) => {
      if (closed) return;
      conn.heard = Date.now();
      try {
        if (Object.hasOwn(fromPhone, m?.type)) fromPhone[m.type](conn, m);
      } catch (e) {
        conn.send({ type: 'error', message: e.message });
      }
    });
    conn.on('close', () => detach(conn));
    conn.on('error', () => detach(conn));
  }

  const sweep = setInterval(() => {
    for (const conn of links.values()) {
      if (Date.now() - conn.heard < AWAY_MS) continue;
      detach(conn);
      conn.close();
    }
    if (busyPhones() !== waiting) update();
  }, 3000);

  // ---- the introduction service ----

  function start() {
    if (closed) return;
    const mine = new Peer(PREFIX + code, peerOptions(loadRelay()));
    peer = mine;
    const again = (ms) => setTimeout(() => {
      if (closed || peer !== mine) return;
      mine.destroy();
      start();
    }, ms);
    mine.on('open', () => {
      onStatus(null);
      if (!ready) announce();
    });
    mine.on('connection', welcome);
    // Phones already connected keep playing while this is down; only new arrivals need it.
    mine.on('disconnected', () => setTimeout(() => !closed && peer === mine && !mine.destroyed && mine.disconnected && mine.reconnect(), 2000));
    mine.on('error', (e) => {
      if (closed || peer !== mine) return;
      if (e.type === 'unavailable-id') {
        // After a reload the old registration can linger for a moment; a new game just picks another code.
        if (!ready) code = String(randomInt(900000) + 100000);
        return again(ready ? 1500 : 0);
      }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        if (!ready) {
          stop();
          return onMessage({ type: 'closed', reason: 'Could not go online. Check your internet connection and try again.' });
        }
        onStatus('Offline: new players cannot join right now');
        if (mine.destroyed) again(3000);
      } else console.warn(e.type, e.message);
    });
  }

  function stop(reason) {
    if (closed) return;
    closed = true;
    game.destroy();
    clearInterval(sweep);
    sessionStorage.removeItem(SAVE);
    onStatus(null);
    if (reason) for (const conn of links.values()) conn.send({ type: 'closed', reason });
    setTimeout(() => peer.destroy(), reason ? 800 : 0); // Lets the goodbye out first.
  }

  const fromHost = {
    next: (m) => game.next(m.step),
    hint: (m) => game.giveHint(m.step),
    pause: (m) => game.pause(m.step),
    judge: (m) => game.judge(m.step, m.text, m.right),
    clock: (m) => game.startClock(m.step),
    minute: (m) => game.addMinute(m.step),
    kick(m) {
      const conn = links.get(m.id);
      links.delete(m.id);
      game.kick(m.id);
      if (!conn) return;
      conn.player = null;
      conn.send({ type: 'closed', reason: 'The host removed you from the game.' });
    },
    finish: () => stop('The host closed the game.'),
  };

  addEventListener('pagehide', () => peer?.destroy());
  addEventListener('beforeunload', (e) => !closed && ready && game.phase !== 'end' && game.players.size && e.preventDefault());

  start();
  if (saved) announce();
  return { report: () => game.report(), sendTheme: () => links.forEach((conn) => conn.open && conn.send(theme())), send: (m) => !closed && fromHost[m.type]?.(m) };
}
