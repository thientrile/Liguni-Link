// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// windows/startup.js: Start with Windows survives its Run entry being taken by an uninstall tool or a
// reinstall; what's turned off, in the app or in Task Manager, stays off.
// Run with: node shared/test/windows-startup.js
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { restore, save } = require('../../windows/startup.js');

const name = 'org.macshare.windows';
const exe = 'C:\\Program Files\\Liguni Link Pro\\TwinDesk.exe';
const loginItem = { path: exe, args: ['--hidden'] };

// run: the Run entry's command; approved: Task Manager's value; saved: startup.json (undefined: none yet).
async function start({ run = null, approved = null, saved, files = [exe], during }) {
  const disk = saved === undefined ? {} : { 'startup.json': { on: saved } };
  const store = { read: (f, d) => disk[f] || d, write: (f, v) => { disk[f] = v; } };
  let set = null;
  const app = {
    getLoginItemSettings: () => ({ openAtLogin: run === `"${exe}" --hidden` }), // Electron's: this .exe's, whatever Task Manager says
    setLoginItemSettings: (s) => { set = s; },
  };
  const ask = async (key) => { if (during) during(store); return key === 'Run' ? run : approved; };
  const back = await restore({ app, store, loginItem, name, ask, exists: (p) => files.includes(p) });
  return { back, set, on: (disk['startup.json'] || {}).on };
}

(async () => {
  const on = '020000000000000000000000';
  const off = '0300000012AB34CD56EF7801';
  const old = 'C:\\Program Files\\TwinDesk\\TwinDesk.exe';
  const ours = `"${exe}" --hidden`;
  const theirs = `"${old}" --hidden`;
  const put = { back: true, set: { openAtLogin: true, ...loginItem }, on: true };
  const left = (v) => ({ back: false, set: null, on: v });
  assert.deepStrictEqual(await start({ approved: on }), put, 'entry gone, Windows still lists it as allowed');
  assert.deepStrictEqual(await start({ saved: true }), put, 'entry gone, the app remembers it on');
  assert.deepStrictEqual(await start({ run: theirs }), put, 'left on a folder that is gone');
  assert.deepStrictEqual(await start({ run: ours }), left(true), 'on: remembered');
  assert.deepStrictEqual(await start({}), left(undefined), 'never turned on');
  assert.deepStrictEqual(await start({ saved: false }), left(false), 'turned off in the app');
  assert.deepStrictEqual(await start({ saved: false, run: theirs }), left(false));
  assert.deepStrictEqual(await start({ saved: true, run: ours, approved: off }), left(false), 'turned off in Task Manager: remembered');
  assert.deepStrictEqual(await start({ run: theirs, approved: off }), left(false));
  assert.deepStrictEqual(await start({ saved: true, run: theirs, files: [exe, old] }), left(true), "another copy's");
  assert.deepStrictEqual(await start({ saved: true, run: '"C:\\Users\\Tr\ufffd\\TwinDesk.exe" --hidden' }), left(true), 'a path reg.exe could not print');
  assert.deepStrictEqual(await start({ saved: true, during: (s) => save(s, false) }), left(false), 'turned off meanwhile');

  const wrote = {};
  save({ write: (f, v) => { wrote[f] = v; } }, 0);
  assert.deepStrictEqual(wrote, { 'startup.json': { on: false } });

  for (const f of ['main.js', 'mesh/main.js']) {
    const src = fs.readFileSync(path.join(__dirname, '../../windows', f), 'utf8');
    assert.match(src, /createTray\(\);\n  restoreStartup\(\);/, `${f} restores it at start`);
    assert.match(src, /if \(keepsStartup\(\)\) require\('[./]+startup'\)\.save\(store, on\)/, `${f} remembers the switch`);
  }
  console.log('windows-startup: ok');
})().catch((e) => { console.error(e); process.exit(1); });
