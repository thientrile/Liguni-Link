// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// General › Start with Windows is an entry under HKCU\…\Run. An uninstall tool, or a reinstall in
// another folder, takes that entry or leaves it on a missing .exe while the settings stay: the app
// then silently stopped starting. The choice is kept beside the settings and the entry put back.
'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const FILE = 'startup.json';
const REG = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\';

// Read here, not through Electron: it only tells of entries for this .exe, and calls one on that Task
// Manager turned off.
const value = (key, name) => new Promise((resolve) => execFile(REG, ['query', KEY + key, '/v', name], { windowsHide: true }, (e, out) => {
  const m = !e && /\sREG_\w+\s+(.*\S)/.exec(out);
  resolve(m ? m[1] : null);
}));

const save = (store, on) => store.write(FILE, { on: !!on });

// At the installed app's start. True: the entry was put back.
async function restore({ app, store, loginItem, name, ask = value, exists = fs.existsSync }) {
  const saved = () => (store.read(FILE, {}) || {}).on;
  const before = saved();
  const [run, approved] = await Promise.all([ask('Run', name), ask('Explorer\\StartupApproved\\Run', name)]);
  if (saved() !== before) return false; // switched meanwhile
  // Task Manager › Startup apps: an odd first byte is off. The app's own switch takes the whole value
  // away, so one left without its Run entry means it was on.
  if (approved && parseInt(approved.slice(0, 2), 16) & 1) { if (before !== false) save(store, false); return false; }
  if (run) {
    const exe = (/^"([^"]+)"/.exec(run) || [0, run])[1];
    // A letter reg.exe couldn't print: not known to be gone.
    if (exists(exe) || /[^ -~]|\?/.test(exe)) {
      if (before !== true && app.getLoginItemSettings(loginItem).openAtLogin) save(store, true);
      return false; // this one's, or another copy's (TwinDesk Portable)
    }
  }
  if (before === false || (!run && !approved && !before)) return false;
  app.setLoginItemSettings({ openAtLogin: true, ...loginItem });
  save(store, true);
  return true;
}

module.exports = { restore, save };
