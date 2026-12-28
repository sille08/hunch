// How two browsers find a way to each other. Direct connections often fail on mobile data, so the host can
// add a relay. Only one side needs it, so its password stays in the host's browser and phones never get it.
const KEY = 'hunch-relay';
const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] };

/** Accepts "host", "host:port" or a pasted turn: address, and returns "host:port". */
export function cleanAddress(text) {
  const found = String(text).trim().match(/^(?:turn:)?([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::(\d{1,5}))?(?:\?transport=(?:udp|tcp))?$/i);
  const port = Number(found?.[2] ?? 3478);
  if (!found || port < 1 || port > 65535) throw new Error('That server address does not look right. It should be like relay.example.com:3478.');
  return `${found[1].toLowerCase()}:${port}`;
}

export function loadRelay() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveRelay(relay) {
  if (relay) localStorage.setItem(KEY, JSON.stringify(relay));
  else localStorage.removeItem(KEY);
}

/** PeerJS options. These replace its built-in list, whose own relays no longer exist. */
export function peerOptions(relay = null) {
  const iceServers = [STUN];
  if (relay) {
    const { address, username, credential } = relay;
    iceServers.push({ urls: [`turn:${address}?transport=udp`, `turn:${address}?transport=tcp`], username, credential });
  }
  return { config: { iceServers, sdpSemantics: 'unified-plan' } };
}

/** Asks the relay for a real slot, which only works with the right address, username and password. */
export function checkRelay(relay, wait = 12_000) {
  const pc = new RTCPeerConnection({ ...peerOptions(relay).config, iceTransportPolicy: 'relay' });
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), wait);
    const done = (ok) => (clearTimeout(timer), resolve(ok));
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate) done(false);
      else if (candidate.type === 'relay' || / typ relay /.test(candidate.candidate)) done(true);
    };
    pc.createDataChannel('check');
    pc.createOffer().then((offer) => pc.setLocalDescription(offer)).catch(() => done(false));
  }).finally(() => pc.close());
}
