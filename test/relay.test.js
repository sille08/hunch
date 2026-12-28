import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanAddress, peerOptions } from '../docs/relay.js';

test('relay addresses are tidied, and nonsense is refused', () => {
  assert.equal(cleanAddress(' Relay1.example.com '), 'relay1.example.com:3478');
  assert.equal(cleanAddress('turn:relay.example.com:80?transport=tcp'), 'relay.example.com:80');
  for (const bad of ['', 'https://example.com/', 'a b', 'example.com:99999']) assert.throws(() => cleanAddress(bad), /address/);
});

test('only a host with a relay gets relay details', () => {
  const relay = { address: 'relay.example.com:3478', username: 'u', credential: 'p' };
  const turns = (options) => options.config.iceServers.filter((s) => String(s.urls).includes('turn:'));
  assert.equal(turns(peerOptions()).length, 0);
  assert.deepEqual(turns(peerOptions(relay)), [{ urls: ['turn:relay.example.com:3478?transport=udp', 'turn:relay.example.com:3478?transport=tcp'], username: 'u', credential: 'p' }]);
});
