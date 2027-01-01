// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// windows/startup.js: Start with Windows survives its Run entry being taken by an uninstall tool or a
// reinstall; what's turned off, in the app or in Task Manager, stays off.
// Run with: node shared/test/windows-startup.js
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { restore } = require('../../windows/startup.js');

const name = 'org.macshare.windows';
const exe = 'C:\\Program Files\\Liguni Link Pro\\TwinDesk.exe';
const loginItem = { path: exe, args: ['--hidden'] };

// run: the Run entry's command; approved: Windows' value for Task Manager › Startup apps.
async function start({ run = null, approved = null, files = [exe] }) {
  let set = null;
  const app = { setLoginItemSettings: (s) => { set = s; } };
  const back = await restore({ app, loginItem, name, ask: async (key) => (key === 'Run' ? run : approved), exists: (p) => files.includes(p) });
  return { back, set };
}

(async () => {
  const on = '020000000000000000000000';
  const off = '0300000012AB34CD56EF7801';
  const old = 'C:\\Users\\Trí\\TwinDesk\\TwinDesk.exe';
  const ours = `"${exe}" --hidden`;
  const theirs = `"${old}" --hidden`;
  const put = { back: true, set: { openAtLogin: true, ...loginItem } };
  const left = { back: false, set: null };
  assert.deepStrictEqual(await start({ approved: on }), put, 'entry gone, Windows still lists it as on');
  assert.deepStrictEqual(await start({ run: theirs }), put, 'left on a folder that is gone');
  assert.deepStrictEqual(await start({ run: theirs, approved: on }), put);
  assert.deepStrictEqual(await start({ run: ours, approved: on }), left, 'on');
  assert.deepStrictEqual(await start({ run: ours }), left);
  assert.deepStrictEqual(await start({}), left, 'never turned on, or turned off in the app');
  assert.deepStrictEqual(await start({ approved: off }), left, 'turned off in Task Manager');
  assert.deepStrictEqual(await start({ run: ours, approved: off }), left);
  assert.deepStrictEqual(await start({ run: theirs, approved: off }), left);
  assert.deepStrictEqual(await start({ run: theirs, files: [exe, old] }), left, "another copy's");
  assert.deepStrictEqual(await start({ run: `${old} --hidden`, files: [exe, old] }), left, 'without quotes too');

  for (const f of ['main.js', 'mesh/main.js']) {
    const src = fs.readFileSync(path.join(__dirname, '../../windows', f), 'utf8');
    assert.match(src, /createTray\(\);\n  restoreStartup\(\);/, `${f} restores it at start`);
    assert.match(src, /if \(!app\.isPackaged \|\| Store\.STORE \|\| require\('[./]+portable'\)\.ON\) return;/, `${f}: the installed app only`);
  }
  console.log('windows-startup: ok');
})().catch((e) => { console.error(e); process.exit(1); });
