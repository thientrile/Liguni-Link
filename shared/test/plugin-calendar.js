'use strict';

const assert = require('node:assert/strict');
const { PluginServices } = require('../plugin-services');

(async () => {
  const from = Date.UTC(2027, 0, 1), to = from + 86400000;
  let answer = { events: [{ title: 'Dentist', start: from + 1000, end: from + 2000, day: false, privateField: 'omit' }] };
  let receive, request;
  const services = new PluginServices({ net: () => ({
    ids: () => ['android', 'ios'],
    info: (id) => ({ os: id }),
    on: (type, fn) => { assert.equal(type, 'calendar.events'); receive = fn; },
    send: (id, msg) => {
      request = msg;
      assert.equal(id, 'android');
      receive({ ...answer, ref: msg.ref }, 'ios');
      receive({ ...answer, ref: 'other' }, id);
      const payload = typeof answer === 'function' ? answer(msg) : answer;
      receive({ ...payload, ref: msg.ref }, id);
      return true;
    },
  }) });
  const calendar = services.v2('calendar');
  assert.deepEqual(await calendar.events(from, to, 'android'), [{ title: 'Dentist', start: from + 1000, end: from + 2000, day: false, place: '' }]);
  assert.deepEqual([request.t, request.from, request.to], ['calendar.events', from, to]);
  await assert.rejects(calendar.events(from, to, 'ios'), /Android/);
  await assert.rejects(calendar.events(from, to + 50 * 86400000, 'android'), /date range/);
  answer = { error: 'off' };
  await assert.rejects(calendar.events(from, to, 'android'), /Allow calendar sharing/);
  const spanning = { id: '1', title: 'Spanning', start: from, end: to + 86400000 };
  answer = (m) => m.to - m.from > 86400000 ? { error: 'many' } : { events: [spanning] };
  assert.equal((await calendar.events(from, to + 86400000, 'android')).length, 1);
  console.log('plugin calendar: Android routing, range, field filtering and consent errors passed');
})().catch((error) => { console.error(error); process.exitCode = 1; });
