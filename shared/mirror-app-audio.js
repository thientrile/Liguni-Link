// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
'use strict';

const { randomBytes } = require('node:crypto');
const { OS, T } = require('./protocol.js');
const Modes = require('./phonemodes.js');

class MirrorAppAudio {
  constructor(server, send, changed, info) {
    Object.assign(this, { server, send, changed, info });
    this.current = null;
    this.onPhone = new Set(); // the windows whose app was picked to play on the phone
    this.whole = false; // the whole phone's sound plays here, by itself or with its screen
    server.on('closed', (ctx) => { if (ctx?.deviceId === this.current?.device) this.stop(); }); // not for another device's, or one never let in
    server.on('transport', () => { // fell back to Bluetooth, perhaps while it waits for Start
      if (this.current && server.current?.deviceId === this.current.device && server.current.transport === 'ble') this.stop(this.current.view, 'App audio needs an Android phone connected over the network');
    });
    server.on(`t:${T.PHONE_APP_SOUND_STATE}`, (m, ctx) => {
      const request = this.match(m, ctx);
      if (!request) return;
      clearTimeout(request.timer);
      if (m.error) return this.stop(request.view, String(m.error).slice(0, 200));
      this.state(request.view, { on: !!m.on, key: m.waiting ? 'Tap Start on the phone to share app audio' : '' });
    });
    server.on(`t:${T.PHONE_APP_SOUND}`, (m, ctx) => {
      const request = this.match(m, ctx);
      if (!request || !Array.isArray(m.p)) return;
      const p = m.p.filter((packet) => typeof packet === 'string' && packet.length <= 8192).slice(0, 10);
      this.send(request.view, 'netaudio', { codec: m.codec === 'pcm' ? 'pcm' : 'opus', p });
    });
  }

  match(m, ctx) {
    const request = this.current;
    return request && m && m.id === request.id && ctx?.deviceId === request.device ? request : null;
  }

  // The whole phone's sound doesn't play here meanwhile.
  get holds() { return !!(this.current || this.onPhone.size); }

  // The windows with no sound of their own show where the phone's plays.
  setWhole(on, views) {
    if (this.whole === on) return;
    this.whole = on;
    for (const view of views.values()) this.tellWhole(view);
  }

  tellWhole(view) {
    if (view.kind === 'app') this.send(view, 'appAudio', { whole: this.whole });
  }

  // n: the number the window gave this pick; an answer carries it back, so a late one can't undo a newer pick.
  state(view, data) { this.send(view, 'appAudio', { ...data, n: view.audioPick }); }

  keepOnPhone(view, screenWithSound, n) {
    if (view.kind !== 'app') return;
    view.audioPick = n;
    if (screenWithSound) return this.state(view, { stopped: true, key: 'Close the screen mirror that is playing audio first' });
    this.onPhone.add(view);
    if (this.current?.view === view) this._end();
    else this.changed();
  }

  start(view, screenWithSound, n) {
    if (view.kind !== 'app' || !view.app) return;
    view.audioPick = n;
    if (!view.session || view.session.closed || screenWithSound) {
      this.state(view, { stopped: true, key: screenWithSound ? 'Close the screen mirror that is playing audio first' : 'Wait for the mirrored app to open' });
      return;
    }
    if (this.current?.view === view) return;
    const phone = this.server.current;
    if (!phone || phone.os !== OS.ANDROID || phone.transport === 'ble') {
      this.state(view, { stopped: true, key: 'App audio needs an Android phone connected over the network' });
      return;
    }
    if (!Modes.caps(this.info()).has('app.sound')) { // an older app there, or its Sound page off: the sound that plays here now goes on
      this.state(view, { stopped: true, key: 'App audio needs the latest Liguni Link on {phone}, with its Sound page on', vars: { phone: phone.name || 'Android' } });
      return;
    }
    const previous = this.current;
    if (previous) {
      clearTimeout(previous.timer);
      this.state(previous.view, { stopped: true });
    }
    const id = randomBytes(12).toString('hex');
    const timer = setTimeout(() => this.stop(view, 'The phone did not respond to the app audio request'), 8000);
    timer.unref();
    this.onPhone.delete(view);
    this.current = { id, view, device: phone.deviceId, timer };
    this.server.sendToClient({ t: T.PHONE_APP_SOUND_WANT, id, pkg: view.app, replaces: previous?.id });
    this.changed();
  }

  stop(view, key = '') {
    const kept = this.onPhone.delete(view);
    if (this.current && (!view || view === this.current.view)) this._end(key);
    else if (kept) this.changed();
  }

  _end(key = '') {
    const request = this.current;
    this.current = null;
    clearTimeout(request.timer);
    if (this.server.current?.deviceId === request.device) this.server.sendToClient({ t: T.PHONE_APP_SOUND_WANT, id: request.id, pkg: '' });
    this.state(request.view, { stopped: true, key });
    this.changed();
  }
}

module.exports = { MirrorAppAudio };
