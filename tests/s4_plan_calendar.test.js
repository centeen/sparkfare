// S4: the plan's dated steps as a calendar file, built on the device.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calendarEntries, planIcs, calendarButtonHTML } from '../planner/calendar.js';
import { resetState, S, D, setToday } from '../planner/state.js';

function plan(over = {}) {
  setToday(D(2026, 11, 10));
  resetState();
  Object.assign(S, { where: 'Lisbon', abroad: true, leave: D(2027, 3, 3), nights: 8, mode: 'plane', home: 'SEA', w: { pet: true, house: true, mail: true, papers: true }, ch: { pet: 'known', house: 'known', mail: 'hold' }, helper: { pet: { label: 'sister Maya' }, house: { label: 'neighbor Joe' } } }, over);
  S.pet = { kinds: ['dog'], kind: 'dog', name: 'Biscuit' };
}

test('no dates picked: no button and no entries', () => {
  plan({ leave: null, month: 3 });
  assert.deepEqual(calendarEntries(), []);
  assert.equal(calendarButtonHTML(), '');
});

test('dated open steps only, as all-day events, with official pages and nothing private', () => {
  plan();
  const entries = calendarEntries();
  assert.ok(entries.length > 1);
  const ics = planIcs(entries, D(2026, 11, 10)).replace(/\r\n /g, '');
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, entries.length);
  assert.match(ics, /DTSTART;VALUE=DATE:2027/);
  assert.match(ics, /usps\.com/);
  assert.doesNotMatch(ics, /Biscuit|Maya|Joe|\/out\/|rover|trustedhouse|google\.com\/search/i);
  assert.ok(entries.every((e) => !e.url || e.url.startsWith('https://')));
  assert.ok(planIcs(entries).split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.match(calendarButtonHTML(), /Add these dates to your calendar/);
});

test('a step ticked done leaves the file; a day already past is put on today', () => {
  plan();
  const all = calendarEntries();
  S.done = [all[0].id];
  assert.equal(calendarEntries().length, all.length - 1);
  plan({ leave: D(2026, 11, 13) });
  assert.ok(calendarEntries().every((e) => e.date >= D(2026, 11, 10)));
});

test('built on the device: the module sends nothing and stores nothing', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('../planner/calendar.js', import.meta.url), 'utf8'), /fetch\(|sendBeacon|XMLHttpRequest|localStorage|\/api\//);
});
