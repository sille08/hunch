// The phone's side of the connection: straight to the host's browser over WebRTC.
// PeerJS's free public service only introduces the two; it does not run the game.

import { peerOptions } from './relay.js';

export const PREFIX = 'hunch-quiz-game-';
const OPEN_TIMEOUT = 15_000;
const SILENCE = 13_000;

/**
 * `hello` returns the first message to send each time a connection opens.
 * `known` says whether we are already in a game, which decides between retrying and reporting a problem.
 */
export function playerLink({ hello, known, onMessage, onStatus }) {
  let code = null;
  let peer = null;
  let conn = null;
  let retry;
  let opening;
  let beat;
  let tries = 0;
  let everOpen = false;
  const queue = [];

  function drop() {
    clearTimeout(retry);
    clearTimeout(opening);
    clearInterval(beat);
    const old = peer;
    peer = conn = null;
    old?.destroy();
  }

  function fail(message) {
    drop();
    if (!known()) {
      onStatus(null);
      code = null;
      return onMessage({ type: 'error', message });
    }
    if (!everOpen && ++tries > 4) {
      onStatus(null);
      return onMessage({ type: 'closed', reason: '' }); // An old game that is long gone.
    }
    onStatus('Reconnecting…');
    retry = setTimeout(attempt, Math.min(5000, 700 * 1.5 ** Math.min(tries, 6)));
  }

  function attempt() {
    const mine = new Peer(`${PREFIX}p-${crypto.randomUUID()}`, peerOptions());
    peer = mine;
    const current = (fn) => (...args) => mine === peer && fn(...args);
    opening = setTimeout(
      current(() => fail('Could not reach the big screen. This network may be blocking it. Switch between Wi-Fi and mobile data, then try again.')),
      OPEN_TIMEOUT,
    );
    mine.on('open', current(() => {
      conn = mine.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      let last = Date.now();
      conn.on('open', current(() => {
        clearTimeout(opening);
        tries = 0;
        last = Date.now();
        onStatus(null);
        const first = hello();
        if (first) conn.send(first);
        while (queue.length) conn.send(queue.shift());
        beat = setInterval(() => {
          if (Date.now() - last > SILENCE) return fail('The big screen stopped answering.');
          conn.send({ type: 'ping' });
        }, 4000);
      }));
      conn.on('data', current((m) => {
        last = Date.now();
        if (m?.type === 'state') everOpen = true;
        if (m?.type !== 'pong') onMessage(m);
      }));
      conn.on('close', current(() => fail('The connection to the big screen dropped.')));
    }));
    mine.on('error', current((e) => {
      if (e.type === 'peer-unavailable') return fail('No game with that code. Check the big screen.');
      if (!conn?.open) fail('Could not connect. Check your internet and try again.');
    }));
  }

  return {
    open(newCode) {
      drop();
      code = newCode;
      tries = 0;
      everOpen = false;
      queue.length = 0;
      onStatus('Connecting…');
      attempt();
    },
    close() {
      drop();
      code = null;
      onStatus(null);
    },
    send(msg, { keep = false } = {}) {
      if (conn?.open) conn.send(msg);
      else if (keep) queue.push(msg);
    },
  };
}
