// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// Tests for relay/twindesk-relay.js: a paired phone's session closing must not drop a later
// phone still waiting under the same computer id. Phone A joins and is taken, phone B joins
// under the same id, then A's session closes — taking B must still answer ok, not no.
// Run with: node --test windows/test/relay.test.js
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawn, execFileSync } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const tls = require('node:tls');

const ID = '0123456789abcdef0123456789abcdef';
const HOST_KEY = 'a'.repeat(64);
const JOIN_KEY = 'b'.repeat(64);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A free scratch port for the relay child (it prints the port it was given, not the bound one).
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// One relay connection with a line reader: send a wire line, await the next line back.
function connect(port, ca) {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ port, host: '127.0.0.1', ca });
    const lines = [];
    const waiters = [];
    let buf = '';
    sock.setEncoding('utf8');
    sock.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (waiters.length) waiters.shift()(line);
        else lines.push(line);
      }
    });
    sock.once('error', reject);
    sock.once('secureConnect', () => resolve({
      sock,
      send: (line) => sock.write(line + '\n'),
      next: () => (lines.length ? Promise.resolve(lines.shift()) : new Promise((r) => waiters.push(r))),
    }));
  });
}

test('closing a taken phone session does not drop the next waiting phone', async (t) => {
  const port = await freePort();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-relay-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cert = path.join(dir, 'cert.pem');
  const key = path.join(dir, 'key.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', cert],
  { stdio: 'ignore' });
  const ca = fs.readFileSync(cert);
  const env = { ...process.env, RELAY_TLS_CERT: cert, RELAY_TLS_KEY: key,
    RELAY_KEY: JOIN_KEY, RELAY_HOST_KEYS: JSON.stringify({ [ID]: HOST_KEY }) };
  const relay = spawn(process.execPath, [path.join(__dirname, '..', '..', 'relay', 'twindesk-relay.js'),
    '--host', '127.0.0.1', '--port', String(port)], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  const socks = [];
  t.after(() => { for (const s of socks) s.destroy(); relay.kill(); });
  await new Promise((resolve, reject) => {
    relay.stdout.once('data', resolve);
    relay.once('error', reject);
    relay.once('exit', (code) => reject(new Error('relay exited early: ' + code)));
  });
  const open = async () => { const c = await connect(port, ca); socks.push(c.sock); return c; };

  const host = await open();
  host.send(`TDR2 host ${ID} ${HOST_KEY}`);
  assert.equal(await host.next(), `ok ${JOIN_KEY}`);

  // Phone A joins and the computer takes it.
  const phoneA = await open();
  phoneA.send(`TDR2 join ${ID} ${JOIN_KEY}`);
  const callA = await host.next();
  const takeA = await open();
  takeA.send(`TDR2 take ${ID} ${callA.split(' ')[1]} ${HOST_KEY}`);
  assert.equal(await takeA.next(), 'ok');
  assert.equal(await phoneA.next(), 'ok');

  // Phone B joins under the same id while A is still paired.
  const phoneB = await open();
  phoneB.send(`TDR2 join ${ID} ${JOIN_KEY}`);
  const callB = await host.next();

  // A's session closes; give the relay a moment to run its close handling, which used to
  // delete B's waiting entry along with A's emptied list.
  takeA.sock.destroy();
  phoneA.sock.destroy();
  await sleep(250);

  const takeB = await open();
  takeB.send(`TDR2 take ${ID} ${callB.split(' ')[1]} ${HOST_KEY}`);
  assert.equal(await takeB.next(), 'ok');
  assert.equal(await phoneB.next(), 'ok');
});
