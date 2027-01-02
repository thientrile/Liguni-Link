// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
'use strict';

window.mirrorAudioOutput = ({ api, kind, i18n, focus }) => {
  const menu = document.getElementById('audio-output');
  const status = document.getElementById('audio-output-status');
  if (kind !== 'app' && kind !== 'screen') return { connect: (node, ctx) => node.connect(ctx.destination) };
  const app = kind === 'app';
  const phone = 'phone';
  const every = 'every'; // the whole phone's sound plays here, this app's with it: not through this window
  const defaultOutput = '';
  const NO_OUTPUT = 'Could not use that audio output';
  let selected = app ? phone : defaultOutput;
  let asked = false; // this app's own sound was asked for
  let whole = false;
  let pick = 0;
  let devices = [];
  let gain = null, context = null;
  let key = '', vars = {};
  let routing = Promise.resolve();
  const report = (next, values = {}) => {
    key = next;
    vars = values;
    status.hidden = !key;
    status.textContent = key ? i18n.t(key, vars) : '';
  };
  const render = () => {
    menu.replaceChildren(...menu.querySelectorAll('button')); // its face (phoneview.html) stays, the outputs are new
    const add = (label, value) => menu.add(new Option(label, value));
    if (app) add(i18n.t('Phone'), phone);
    if (selected === every) add(i18n.t('Play phone sound here'), every);
    add(i18n.t('Computer default'), defaultOutput);
    devices.forEach((d, i) => add(d.label || i18n.t('Audio output {number}', { number: i + 1 }), d.deviceId));
    menu.value = selected;
    menu.setAttribute('aria-label', i18n.t('Audio output'));
    menu.title = i18n.t('Audio output');
    report(key, vars);
  };
  const elsewhere = () => selected === phone || selected === every;
  const apply = () => {
    if (!context) return Promise.resolve();
    gain.gain.value = elsewhere() || typeof context.setSinkId === 'function' ? 0 : 1;
    if (typeof context.setSinkId !== 'function' || elsewhere()) return Promise.resolve();
    const device = selected;
    routing = routing.then(async () => {
      if (selected !== device) return;
      let applied = device;
      try {
        await context.setSinkId(device);
      } catch (_) {
        if (selected !== device) return;
        selected = defaultOutput;
        applied = defaultOutput;
        try { await context.setSinkId(defaultOutput); } catch (_) { report(NO_OUTPUT); return; }
        render();
        report(NO_OUTPUT);
      }
      if (selected === applied) gain.gain.value = 1;
    });
    return routing;
  };
  const refresh = async () => {
    try {
      if (typeof AudioContext.prototype.setSinkId === 'function') {
        devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput' && !['', 'default', 'communications'].includes(d.deviceId));
      }
    } catch (_) { devices = []; }
    if (selected && !elsewhere() && !devices.some((d) => d.deviceId === selected)) {
      selected = defaultOutput;
      await apply();
    }
    render();
  };
  menu.onchange = () => {
    selected = menu.value;
    if (elsewhere() || key === NO_OUTPUT) key = ''; // another speaker: the phone may still wait for its Start
    render(); // the whole phone's can't be picked back here
    const on = !elsewhere();
    if (app && !(on && asked)) {
      asked = on;
      if (on) report('Waiting for app audio from the phone');
      api.send({ t: 'appAudio', on, n: ++pick });
    }
    void apply();
    setTimeout(focus); // typing goes to the phone again: the list, closing, hands the keys back to its button
  };
  // While it is in use its keys and clicks are its own, not the phone's.
  for (const type of ['keydown', 'keyup', 'pointerup']) menu.addEventListener(type, (e) => e.stopPropagation());
  if (app) api.on('appAudio', (state) => {
    if ('whole' in state) whole = state.whole;
    else if (state.n !== pick) return; // an earlier pick's
    else {
      if (state.stopped) asked = false;
      report(state.key || '', state.vars);
    }
    if (asked) return;
    selected = whole ? every : phone;
    render();
    void apply();
  });
  navigator.mediaDevices?.addEventListener('devicechange', refresh);
  i18n.onChange(render);
  menu.hidden = !app; // a screen's only once it has sound
  render();
  void refresh();
  return {
    async connect(node, ctx) {
      menu.hidden = false;
      context = ctx;
      gain = ctx.createGain();
      node.connect(gain);
      await apply();
      gain.connect(ctx.destination);
    },
  };
};
