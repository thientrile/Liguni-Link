// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// Your own relay: relay/twindesk-relay.js with shared/relay.js's RelayHost, end to end on this
// machine. A phone-like client joins, its bytes reach the "session server" and the answer comes
// back; a wrong key and an absent computer are refused. Run with: node shared/test/relay.js
'use strict';

const assert = require('assert');
const tls = require('tls');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const R = require('../relay.js');

const PORT = 47000 + Math.floor(Math.random() * 900);
const HOST_KEY = 'a'.repeat(64);
const JOIN_KEY = 'b'.repeat(64);
const ID = R.idOf('AB:CD');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-relay-'));
const cert = process.env.TD_RELAY_TEST_CERT || path.join(dir, 'cert.pem');
const key = path.join(path.dirname(cert), 'key.pem');
function dial(host = '127.0.0.1', ca = fs.readFileSync(cert)) {
  return tls.connect({ host, port: PORT, ca });
}

function client(id, key, send) {
  return new Promise((resolve) => {
    const s = dial();
    let got = '';
    s.on('secureConnect', () => s.write(`TDR2 join ${id} ${R.cleanKey(key)}\n`)); // as a phone does: the key it was told, cleaned
    s.on('data', (d) => {
      got += d.toString();
      if (got.startsWith('ok\n') && send) {
        const x = send;
        send = null;
        s.removeAllListeners('data');
        const session = tls.connect({ socket: s, host: '127.0.0.1', ca: fs.readFileSync(cert) },
          () => session.write(x));
        session.on('error', () => s.destroy());
        session.once('data', (data) => { got += data; s.destroy(); resolve(got); });
      }
      if (/echo:|^no\n|^key\n/.test(got)) { s.destroy(); resolve(got); }
    });
    s.on('close', () => resolve(got));
    s.on('error', () => resolve(got));
  });
}

(async () => {
  let relay;
  try {
    if (!process.env.TD_RELAY_TEST_CERT) execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', cert],
    { stdio: 'ignore' });
    if (!process.env.TD_RELAY_TEST_CERT) {
      execFileSync(process.execPath, [__filename], {
        stdio: 'inherit', env: { ...process.env, NODE_EXTRA_CA_CERTS: cert, TD_RELAY_TEST_CERT: cert },
      });
      return;
    }
    const env = { ...process.env, RELAY_TLS_CERT: cert, RELAY_TLS_KEY: key,
      RELAY_KEY: JOIN_KEY, RELAY_HOST_KEYS: JSON.stringify({ [ID]: HOST_KEY }) };
    relay = spawn(process.execPath, [path.join(__dirname, '../../relay/twindesk-relay.js'),
      '--port', String(PORT), '--host', '127.0.0.1'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((resolve, reject) => {
      relay.stdout.once('data', resolve);
      relay.once('exit', (code) => reject(new Error(`relay exited: ${code}`)));
    });
    await assert.rejects(new Promise((resolve, reject) =>
      tls.connect({ host: '127.0.0.1', port: PORT, servername: 'wrong.test', ca: fs.readFileSync(cert) }).once('secureConnect', resolve).once('error', reject)), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' });
    assert.deepStrictEqual(R.parseAddr('relay.example.com'), { host: 'relay.example.com', port: 47100 });
    assert.deepStrictEqual(R.parseAddr('[::1]:5000'), { host: '::1', port: 5000 });
    assert.strictEqual(R.parseAddr('http://x'), null);
    const id = R.idOf('AB:CD');
    assert.match(id, /^[0-9a-f]{32}$/);

    await assert.rejects(new Promise((resolve, reject) =>
      dial('127.0.0.1', []).once('secureConnect', resolve).once('error', reject)),
    { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' });

    // No computer yet: refused.
    assert.strictEqual(await client(id, JOIN_KEY), 'no\n');

    const stub = tls.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) },
      (s) => s.on('data', (d) => s.write(`echo:${d}`)));
    const host = new R.RelayHost({ server: { https: stub }, addr: `127.0.0.1:${PORT}`, key: HOST_KEY, id });
    R.use(() => ({ addr: '127.0.0.1', id, joinKey: host.joinKey }));
    assert.strictEqual(JSON.stringify({ relay: R.welcome() }), '{}');
    const ready = new Promise((r) => host.on('state', (v) => v.state === 'ready' && r()));
    host.start();
    await ready;

    assert.deepStrictEqual(R.welcome(), { addr: '127.0.0.1', id, joinKey: JOIN_KEY });
    assert.strictEqual(await client(id, JOIN_KEY, 'hello'), 'ok\necho:hello');
    assert.strictEqual(await client(id, 'wrong', 'x'), 'key\n');
    // Two at once, each to its own.
    const [a, b] = await Promise.all([client(id, JOIN_KEY, 'one'), client(id, JOIN_KEY, 'two')]);
    assert.deepStrictEqual([a, b], ['ok\necho:one', 'ok\necho:two']);

    // A computer with the wrong key never gets ready.
    const bad = new R.RelayHost({ server: { https: stub }, addr: `127.0.0.1:${PORT}`, key: JOIN_KEY, id });
    const failed = new Promise((r) => bad.on('state', (v) => v.state === 'failed' && r(v.error)));
    bad.start();
    assert.strictEqual(await failed, 'The relay’s key is wrong');
    bad.stop();
    assert.strictEqual(await client(id, JOIN_KEY, 'still here'), 'ok\necho:still here');

    // A phone waiting when the computer's control connection drops is offered again when the
    // computer reconnects, not left to time out.
    host.stop();
    const ctl = dial();
    let ctlGot = '';
    ctl.on('data', (d) => { ctlGot += d; });
    ctl.on('error', () => {});
    await new Promise((r) => ctl.once('secureConnect', r));
    ctl.write(`TDR2 host ${id} ${HOST_KEY}\n`);
    const phone = client(id, JOIN_KEY, 'again');
    for (let i = 0; i < 100 && !/call \d+/.test(ctlGot); i++) await new Promise((r) => setTimeout(r, 25));
    assert.match(ctlGot, /call \d+/, 'the first control connection got the call');
    ctl.destroy(); // dropped before taking it
    await new Promise((r) => setTimeout(r, 100));
    const host2 = new R.RelayHost({ server: { https: stub }, addr: `127.0.0.1:${PORT}`, key: HOST_KEY, id });
    host2.start();
    assert.strictEqual(await phone, 'ok\necho:again');
    host2.stop();
    R.use(null);
    assert.strictEqual(JSON.stringify({ relay: R.welcome() }), '{"relay":null}');

    stub.close();
    console.log('relay: ok');
  } finally {
    relay?.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
