import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { federalHolidays, isWeekend, optimize, bridgeOpportunities, holidaysInRange, COMMON_HOLIDAY_SET } from '../src/ptoCalendar.js';
import * as mirror from '../planner/pto-calendar.js';
import { holidayMap, candidateBreaks, suggestBreaks, breaksIn, breakName } from '../planner/pto.js';
import { setToday, D, iso, add } from '../planner/state.js';
import { windows, windowsIn, isOff, holName, whenRow } from '../planner/questions.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const TODAY = '2026-12-09';
setToday(D(2026, 11, 9));

test('the browser calendar is the Worker calendar: same file, in sync, same answers', () => {
  execFileSync(process.execPath, ['scripts/sync-pto-calendar.js', '--check'], { cwd: ROOT });
  for (const y of [2026, 2027, 2028]) assert.deepEqual(mirror.federalHolidays(y), federalHolidays(y));
  const args = { from: '2026-12-23', to: '2027-12-31', keys: COMMON_HOLIDAY_SET };
  const h = holidaysInRange(args);
  assert.deepEqual(mirror.bridgeOpportunities({ ...args, holidays: h }), bridgeOpportunities({ ...args, holidays: h }));
  assert.deepEqual(mirror.optimize({ budget: 10, blocks: bridgeOpportunities({ ...args, holidays: h }) }), optimize({ budget: 10, blocks: bridgeOpportunities({ ...args, holidays: h }) }));
});

test('the prototype blocks(), windows() and HOL are gone from the planner', () => {
  assert.doesNotMatch(read('planner/places.js'), /export const HOL\b/);
  const q = read('planner/questions.js');
  assert.doesNotMatch(q, /export function blocks\b/);
  assert.doesNotMatch(q, /'2027-05-31'/);
  assert.match(q, /from '\.\/pto\.js'/);
  assert.doesNotMatch(read('planner/main.js'), /\bHOL\b/);
});

test('holidays: observed dates and names come from the calendar', () => {
  const m = holidayMap('2026-12-09', '2027-12-31');
  assert.equal(m['2027-05-31'], 'Memorial Day');
  assert.equal(m['2027-07-05'], 'Independence Day (observed)'); // July 4, 2027 is a Sunday
  assert.equal(m['2027-12-24'], 'Christmas Day (observed)');     // Dec 25, 2027 is a Saturday
  assert.equal(m['2027-12-31'], "New Year's Day (observed)");
  assert.equal(m['2027-11-26'], 'Day after Thanksgiving');
  assert.equal(holName('2027-09-06'), 'Labor Day');
  assert.equal(holName('2027-09-07'), '');
  assert.equal(isOff(new Date('2027-09-06T00:00:00Z')), true);
});

test('suggested breaks: within budget, no overlap, none starting in the next 14 days, whole runs of days off', () => {
  for (const budget of [2, 4, 7, 10, 15, 25]) {
    const w = suggestBreaks(TODAY, budget);
    assert.ok(w.length <= 3);
    assert.ok(w.reduce((n, x) => n + x.ptoUsed, 0) <= budget, `over budget at ${budget}`);
    w.forEach((x, i) => {
      assert.ok(x.start >= '2026-12-23', `${x.start} starts too soon`);
      assert.ok(x.len >= 5);
      if (i) assert.ok(w[i - 1].end < x.start);
      const dayOff = (d) => isWeekend(d) || !!holName(d);
      const step = (d, n) => iso(add(new Date(d + 'T00:00:00Z'), n));
      assert.ok(!dayOff(step(x.start, -1)), `${x.start} stops short of a day already off`);
      assert.ok(!dayOff(step(x.end, 1)), `${x.end} stops short of a day already off`);
      assert.equal(x.ptoDates.length, x.ptoUsed);
    });
  }
  const ten = suggestBreaks(TODAY, 10);
  assert.ok(ten.some((x) => x.start === '2026-12-25' && x.end === '2027-01-03' && x.ptoUsed === 4), 'Christmas to New Year is 10 days for 4');
  assert.equal(breakName(ten[0]), "Christmas Day & New Year's Day");
});

test('three entry modes: exact dates, a month, not sure', () => {
  // month mode: only breaks that start in March, as long as the trip wants
  const march = breaksIn(TODAY, 2, 10, 8);
  assert.ok(march.length >= 1);
  march.forEach((x) => { assert.equal(x.start.slice(5, 7), '03'); assert.ok(x.len >= 8); assert.ok(x.ptoUsed <= 10); });
  // a month with no holiday still gets weekend-based options
  assert.ok(breaksIn(TODAY, 8, 10, 9).length >= 1);
  assert.equal(breaksIn(TODAY, 2, 1, 8).length, 0, 'one vacation day cannot make an 8-day break in March');
  // the screens' own adapters give the same breaks with Date objects
  const adapted = windowsIn(2, 10, 8);
  assert.deepEqual(adapted.map((x) => iso(x.b)), march.map((x) => x.start));
  assert.deepEqual(windows(10).map((x) => iso(x.e)), suggestBreaks(TODAY, 10).map((x) => x.end));
  // the three entry choices are still offered on the first When screen
  const html = whenRow();
  assert.match(html, /I have dates/);
  assert.match(html, /I know the month/);
  assert.match(html, /Not sure yet/);
});

test('candidate breaks never include a day inside the next 14 days or past the lookahead window', () => {
  const all = candidateBreaks(TODAY);
  assert.ok(all.length > 30);
  all.forEach((x) => {
    assert.ok(x.start >= '2026-12-23');
    assert.ok(x.ptoUsed >= 1 && x.ptoUsed <= 10);
    assert.equal(x.ptoDates.length, x.ptoUsed);
    assert.ok(x.ptoDates.every((d) => !isWeekend(d) && !holName(d)));
  });
  assert.equal(new Set(all.map((x) => x.start + ':' + x.end)).size, all.length);
});

test('worker: the planner is still dark (real SQLite D1, stubbed network)', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { throw new Error('unexpected network call: ' + u); };
  try {
    const env = { DB: makeSqliteD1(), ENABLE_PLANNER_V11: 'false', ASSETS: { fetch: async () => new Response('asset', { status: 200 }) } };
    for (const p of ['/start', '/planner/pto.js', '/planner/pto-calendar.js']) {
      const r = await worker.fetch(new Request('https://sparkfare.com' + p), env, { waitUntil() {} });
      assert.equal(r.status, 404, p);
    }
  } finally { globalThis.fetch = realFetch; }
});

test('no dates, names or free text leave the browser from this package', () => {
  const src = read('planner/pto.js') + read('planner/questions.js');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
});

void add;
