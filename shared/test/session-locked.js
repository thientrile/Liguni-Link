// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// Biometric unlock asks only while Windows is locked: SessionLocked's own expression (Service.cs), run on
// WTSINFOEX as Windows fills it (level 0, session id 8, session state 12, SessionFlags 16: 0 locked, 1 unlocked).
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '../../windows/fullkvm/service/Service.cs'), 'utf8');
const expression = /bool SessionLocked\(uint session\)[\s\S]*?try \{ return (.+?); \}/.exec(source);
assert(expression, 'found SessionLocked');
const locked = new Function('bytes', 'buf', 'Marshal', `return ${expression[1]};`);
const says = (state, flags, bytes = 160) => {
  const b = Buffer.alloc(160);
  b.writeInt32LE(1, 0); b.writeInt32LE(1, 8); b.writeInt32LE(state, 12); b.writeInt32LE(flags, 16);
  return locked(bytes, b, { ReadInt32: (p, at) => p.readInt32LE(at) });
};
assert.strictEqual(says(0, 1), false, 'in use: not locked');
assert.strictEqual(says(0, 0), true, 'locked');
assert.strictEqual(says(0, -1), false, 'unknown: not locked');
assert.strictEqual(says(0, 0, 16), false, 'too short to hold the flags');
console.log('session-locked: locked only when Windows says so');
