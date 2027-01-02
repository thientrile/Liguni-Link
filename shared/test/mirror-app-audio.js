// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
'use strict';

const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { MirrorAppAudio } = require('../mirror-app-audio.js');
const { OS, T } = require('../protocol.js');

const server = new EventEmitter();
server.current = { os: OS.ANDROID, deviceId: 'phone-one', transport: 'tcp' };
const commands = [];
server.sendToClient = (msg) => commands.push(msg);
const messages = [];
let info = { caps: ['app.sound'] };
const audio = new MirrorAppAudio(server, (...args) => messages.push(args), () => {}, () => info);
const one = { kind: 'app', app: 'com.example.one', session: {} };
const two = { kind: 'app', app: 'com.example.two', session: {} };
const send = (t, data, ctx = server.current) => server.emit(`t:${t}`, data, ctx);

audio.start(one, true);
assert.equal(commands.length, 0);
assert.equal(messages.pop()[2].stopped, true);
info = { caps: [] };
audio.start(one, false, 1);
assert.equal(messages.pop()[2].key, 'App audio needs the latest Liguni Link on {phone}, with its Sound page on');
assert.equal(commands.length + Number(audio.holds), 0, "an older phone app, or its Sound page off: the whole phone's sound is left alone");
info = { caps: ['app.sound'] };
audio.start(one, false, 1);
const first = commands.at(-1);
assert.equal(first.t, T.PHONE_APP_SOUND_WANT);
assert.equal(first.pkg, one.app);
assert.match(first.id, /^[a-f0-9]{24}$/);
send(T.PHONE_APP_SOUND_STATE, { id: first.id, waiting: true });
assert.match(messages.pop()[2].key, /Start on the phone/);
send(T.PHONE_APP_SOUND, { id: first.id, p: ['other phone'] }, { deviceId: 'phone-two' });
send(T.PHONE_APP_SOUND, { id: 'old-stream', p: ['old'] });
assert.equal(messages.length, 0);
send(T.PHONE_APP_SOUND, { id: first.id, p: ['sample'], codec: 'pcm' });
assert.deepEqual(messages.pop(), [one, 'netaudio', { p: ['sample'], codec: 'pcm' }]);

audio.start(two, false);
const second = commands.at(-1);
assert.deepEqual(messages.pop(), [one, 'appAudio', { stopped: true, n: 1 }]);
assert.equal(second.pkg, two.app);
assert.equal(second.replaces, first.id);
assert.notEqual(first.id, second.id);
send(T.PHONE_APP_SOUND, { id: first.id, p: ['old'] });
audio.stop(one);
assert.equal(messages.length, 0);
send(T.PHONE_APP_SOUND, { id: second.id, p: ['sample'] });
assert.deepEqual(messages.pop(), [two, 'netaudio', { p: ['sample'], codec: 'opus' }]);
server.emit('closed', { deviceId: undefined });
server.emit('closed', { deviceId: 'phone-two' });
assert.equal(audio.current.view, two, 'another device left, or one never let in');
server.emit('closed', server.current);
assert.equal(audio.current, null);
assert.deepEqual(commands.at(-1), { t: T.PHONE_APP_SOUND_WANT, id: second.id, pkg: '' });
assert.equal(messages.pop()[0], two);
send(T.PHONE_APP_SOUND, { id: second.id, p: ['old'] });
assert.equal(messages.length, 0);

audio.start(one, false, 2);
messages.length = 0;
audio.keepOnPhone(one, false, 3);
assert.equal(commands.at(-1).pkg, '');
assert.deepEqual(messages.pop(), [one, 'appAudio', { stopped: true, key: '', n: 3 }], 'the answer names the pick it is for');
assert.equal(audio.holds, true, 'the whole phone stays off this computer too');
audio.start(one, false);
assert.equal(audio.onPhone.size, 0);
audio.keepOnPhone(one, false);
audio.start(two, false);
audio.stop(two);
assert.equal(audio.holds, true, "another app's sound came and went: this one stays on the phone");
audio.stop(one);
assert.equal(audio.holds, false, 'its window closed');
messages.length = 0;
audio.keepOnPhone(one, true, 4);
assert.equal(messages.pop()[2].key, 'Close the screen mirror that is playing audio first');
assert.equal(audio.holds, false, 'the screen mirror plays it all the same');
messages.length = 0;
audio.setWhole(true, [one, { kind: 'screen' }]);
audio.setWhole(true, [one]);
audio.tellWhole(two);
assert.deepEqual(messages, [[one, 'appAudio', { whole: true }], [two, 'appAudio', { whole: true }]], 'app windows only, once per change');

audio.start(one, false, 5);
server.emit('transport', {});
assert.equal(audio.holds, true);
server.current.transport = 'ble';
server.emit('transport', {});
assert.equal(audio.holds, false, 'Bluetooth cannot carry it: not left waiting for Start');
server.current.transport = 'tcp';

const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

async function picker() {
  const window = {};
  const menu = {
    querySelectorAll: () => [],
    options: [],
    replaceChildren() { this.options = []; },
    add(option) { this.options.push(option); },
    setAttribute() {},
    addEventListener(type, fn) { own[type] = fn; },
  };
  const label = {}, own = {};
  const nodes = { 'audio-output': menu, 'audio-output-status': label };
  const gain = { gain: { value: 1 }, connect() {} };
  class AudioContext {
    createGain() { return gain; }
    async setSinkId(id) { this.sinkId = id; }
  }
  const mediaDevices = {
    async enumerateDevices() { return [{ kind: 'audiooutput', deviceId: 'headset', label: 'USB headset' }]; },
    addEventListener() {},
  };
  const outputRequests = [];
  const i18n = { t: (key) => key, onChange() {} };
  let pick = 0, tell, focused = 0;
  const focus = () => { focused++; };
  const api = { send: (m) => { outputRequests.push(m.on); pick = m.n; }, on: (_type, fn) => { tell = fn; } };
  runInNewContext(readFileSync(require.resolve('../mirror-audio-output.js'), 'utf8'), {
    window, document: { getElementById: (id) => nodes[id] },
    navigator: { mediaDevices }, AudioContext, setTimeout: queueMicrotask,
    Option: class { constructor(text, value) { Object.assign(this, { text, value }); } },
  });
  const output = window.mirrorAudioOutput({ api, kind: 'app', i18n, focus });
  const context = new AudioContext();
  await output.connect({ connect() {} }, context);
  assert.equal(menu.value, 'phone');
  assert.equal(gain.gain.value, 0);
  assert.ok(menu.options.some((item) => item.text === 'USB headset'));
  menu.value = 'headset';
  menu.onchange();
  await new Promise(setImmediate);
  assert.equal(context.sinkId, 'headset');
  assert.equal(focused, 1, 'typing goes to the phone again');
  tell({ n: pick, key: 'Tap Start' });
  assert.equal(gain.gain.value, 1);
  menu.value = '';
  menu.onchange();
  await new Promise(setImmediate);
  assert.equal(context.sinkId, '');
  assert.equal(label.textContent, 'Tap Start', 'another speaker: the phone still waits');
  menu.value = 'phone';
  menu.onchange();
  assert.equal(gain.gain.value, 0);
  assert.deepEqual(outputRequests, [true, false]);
  assert.equal(menu.hidden, false);

  tell({ whole: true });
  assert.equal(menu.value, 'every', "the whole phone's sound plays here: this app's with it");
  menu.value = '';
  menu.onchange();
  assert.equal(outputRequests.at(-1), true, "only this app's, on the same output");
  assert.ok(!menu.options.some((item) => item.value === 'every'));
  tell({ stopped: true, n: pick });
  menu.value = 'phone';
  menu.onchange();
  assert.equal(outputRequests.at(-1), false, 'kept on the phone from there');
  tell({ whole: false });
  const older = pick;
  menu.value = 'headset';
  menu.onchange();
  assert.equal(outputRequests.at(-1), true);
  tell({ whole: true });
  tell({ stopped: true, n: older });
  assert.equal(menu.value, 'headset', "an older pick's end leaves the newer one");
  tell({ stopped: true, n: pick, key: 'No sound' });
  assert.equal(menu.value, 'every');
  assert.equal(label.textContent, 'No sound');
  tell({ whole: false });
  assert.equal(menu.value, 'phone');

  let kept = 0;
  for (const type of ['keydown', 'keyup', 'pointerup']) own[type]({ stopPropagation() { kept++; } });
  assert.equal(kept, 3, 'the phone gets none of the keys that work the menu');

  const screen = window.mirrorAudioOutput({ api, kind: 'screen', i18n, focus });
  assert.equal(menu.hidden, true, 'a screen opened without sound has nothing to pick');
  await screen.connect({ connect() {} }, context);
  assert.equal(menu.hidden, false);
}

picker().catch((error) => { console.error(error); process.exitCode = 1; });
