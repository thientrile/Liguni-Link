// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// General › Start with Windows is an entry under HKCU\…\Run. An uninstall tool, or a reinstall in
// another folder, takes that entry or leaves it on a missing .exe, and the app silently stopped
// starting. Windows' own list for Task Manager › Startup apps still has it then: the entry is put back.
'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const DIR = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\';

// Read here, not through Electron: it only tells of entries for this .exe, and calls one on that Task
// Manager turned off. As UTF-8: reg.exe alone loses the letters of a folder named in another language.
const value = (key, name) => new Promise((resolve) => execFile(path.join(DIR, 'cmd.exe'), ['/d', '/c', `chcp 65001>nul&reg query ${KEY}${key} /v ${name}`], { cwd: DIR, windowsHide: true, windowsVerbatimArguments: true }, (e, out) => {
  const m = !e && /\sREG_\w+\s+(.*\S)/.exec(out);
  resolve(m ? m[1] : null);
}));

// At the installed app's start. True: the entry was put back.
// shortcut: an entry taken before Windows listed it (the first sign-in after turning it on) stays gone; keep the choice in the registry if that is ever met.
async function restore({ app, loginItem, name, ask = value, exists = fs.existsSync }) {
  const [run, approved] = await Promise.all([ask('Run', name), ask('Explorer\\StartupApproved\\Run', name)]);
  // An odd first byte: turned off in Task Manager. The app's own switch takes both values away, so one
  // left alone means it was on.
  if (approved ? parseInt(approved.slice(0, 2), 16) & 1 : !run) return false;
  if (run && exists(/^"?(.*?\.exe)|$/i.exec(run)[1] || run)) return false; // this one's, or another copy's (TwinDesk Portable)
  app.setLoginItemSettings({ openAtLogin: true, ...loginItem });
  return true;
}

module.exports = { restore, value };
