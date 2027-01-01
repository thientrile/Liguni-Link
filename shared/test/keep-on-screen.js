// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
'use strict';
// A window remembered on a monitor that is gone comes back to the main one (shared/keep-on-screen.js).
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const keepOnScreen = require('../keep-on-screen.js');

const main = { workArea: { x: 0, y: 0, width: 1920, height: 1032 } };
const above = { workArea: { x: 0, y: -1080, width: 1920, height: 1080 } };
let displays = [main];
const screen = Object.assign(new EventEmitter(), { getAllDisplays: () => displays, getPrimaryDisplay: () => main });
const open = (bounds, minimized = false) => {
  const win = Object.assign(new EventEmitter(), {
    bounds, minimized, gone: false,
    isDestroyed: () => win.gone, isMinimized: () => win.minimized,
    getBounds: () => win.bounds, setBounds: (b) => { win.bounds = b; },
  });
  keepOnScreen(win, screen);
  return win;
};
const saved = { x: 636, y: -1080, width: 900, height: 680 };
const centred = { x: 510, y: 176, width: 900, height: 680 };

let win = open(saved);
win.emit('show');
assert.deepEqual(win.bounds, centred, 'started with its monitor unplugged');

displays = [main, above];
win = open(saved);
win.emit('show');
assert.deepEqual(win.bounds, saved, 'left alone while its monitor is there');
displays = [main];
screen.emit('display-removed');
assert.deepEqual(win.bounds, centred, 'unplugged while open');

win = open(saved, true);
screen.emit('display-removed');
assert.deepEqual(win.bounds, saved, 'minimized: not yet');
win.minimized = false;
win.emit('restore');
assert.deepEqual(win.bounds, centred, 'restored from the taskbar');

for (const b of [{ x: -8, y: -8, width: 1936, height: 1048 }, { x: 1700, y: 900, width: 900, height: 680 }]) {
  win = open(b);
  win.emit('show');
  assert.deepEqual(win.bounds, b, 'maximized, or partly outside: still within reach');
}

win = open({ x: 300, y: -1400, width: 2560, height: 1400 });
win.emit('show');
assert.deepEqual(win.bounds, main.workArea, 'from a larger monitor: no larger than this one');

const before = screen.listenerCount('display-removed');
win.gone = true;
win.emit('closed');
assert.equal(screen.listenerCount('display-removed'), before - 1);
console.log('keep-on-screen: ok');
