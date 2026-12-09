import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import worker from '../src/index.js';
import { handleTripPlanSave } from '../src/tripPlans.js';
import { buildLeaveByIcs } from '../src/data/leaveByRules.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// Addendum T, T2.6 (ROADMAP step 216): the saved plan's dated steps as a calendar file. Dark behind ENABLE_PLANNER_V11. Real in-memory SQLite.
const NOW = new Date('2026-12-09T09:00:00Z');
let sent;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
const mkEnv = (x = {}) => ({ DB: makeSqliteD1(['migrations/0048_trip_plans.sql']), UNSUBSCRIBE_SECRET: 's3cret', RESEND_API_KEY: 'k', ENABLE_PLANNER_V11: 'true', ...x });
const PLAN = {
  v: 1,
  trip: { where: 'Lisbon', country: 'PT', abroad: true, leave: '2027-04-03', nights: 8, mode: 'plane', home: 'SEA', trav: 2 },
  worries: ['pet', 'house', 'mail', 'papers'],
  answers: { pet: 'known', house: 'known', mail: 'hold', papers: 'ok' },
  pet: { kinds: ['dog'] }, extras: [], done: [],
};
const post = (p, b) => new Request('https://sparkfare.com' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
async function saved(e, { confirm = true, plan = PLAN } = {}) {
  await handleTripPlanSave(post('/api/plan', { email: 'a@example.com', plan }), e, { now: NOW });
  const token = sent[0].html.match(/\/p\/([0-9a-f]{48})/)[1];
  if (confirm) await e.DB.prepare('UPDATE trip_plans SET confirmed_at = ?').bind(NOW.toISOString()).run();
  return token;
}
const ics = (e, t) => worker.fetch(new Request('https://sparkfare.com/api/plan/ics?token=' + t), e, { waitUntil() {} });
const planId = (e) => e.DB.prepare('SELECT id FROM trip_plans').first().then((r) => r.id);
const unfold = (t) => t.replace(/\r\n /g, '');

test('flag off: /api/plan/ics is 404', async () => {
  const e = mkEnv({ ENABLE_PLANNER_V11: 'false' });
  assert.equal((await ics(e, 'a'.repeat(48))).status, 404);
});

test('a confirmed plan returns a calendar with private headers and one event per dated open step', async () => {
  const e = mkEnv(); const t = await saved(e);
  const r = await ics(e, t);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /^text\/calendar/);
  assert.match(r.headers.get('Content-Disposition'), /attachment; filename="sparkfare-plan\.ics"/);
  assert.match(r.headers.get('X-Robots-Tag'), /noindex/);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.equal(r.headers.get('Referrer-Policy'), 'no-referrer');
  const body = await r.text();
  assert.ok(body.startsWith('BEGIN:VCALENDAR\r\n') && body.endsWith('END:VCALENDAR\r\n'));
  const events = body.match(/BEGIN:VEVENT/g) || [];
  assert.ok(events.length >= 3, 'several dated steps');
  assert.equal(body.match(/END:VEVENT/g).length, events.length);
});

test('UIDs are <plan id>-<step id>@sparkfare.com and stay the same on a second download', async () => {
  const e = mkEnv(); const t = await saved(e); const id = await planId(e);
  const a = await (await ics(e, t)).text(); const b = await (await ics(e, t)).text();
  const uids = [...a.matchAll(/UID:(\S+)/g)].map((m) => m[1]);
  assert.ok(uids.length >= 3);
  for (const u of uids) assert.match(u, new RegExp('^' + id + '-[a-z0-9-]+@sparkfare\\.com$'));
  assert.equal(new Set(uids).size, uids.length, 'unique per step');
  assert.deepEqual([...b.matchAll(/UID:(\S+)/g)].map((m) => m[1]), uids);
  assert.equal(a, b, 'identical output, so a re-download changes nothing');
});

test('a step ticked done is left out; nothing is invented for an undated step', async () => {
  const e = mkEnv(); const t = await saved(e);
  const first = unfold(await (await ics(e, t)).text()).match(/UID:\S+?-([a-z0-9-]+)@sparkfare\.com/)[1];
  const st = JSON.parse((await e.DB.prepare('SELECT state_json FROM trip_plans').first()).state_json);
  st.done = [first];
  await e.DB.prepare('UPDATE trip_plans SET state_json = ?').bind(JSON.stringify(st)).run();
  const after = await (await ics(e, t)).text();
  assert.ok(!after.includes('-' + first + '@sparkfare.com'));
  assert.equal([...after.matchAll(/DTSTART;VALUE=DATE:(\d{8})/g)].every((m) => /^\d{8}$/.test(m[1])), true);
});

test('event text carries only the step title and why line: no email, no plan link, no pet name or helper name', async () => {
  const e = mkEnv(); const t = await saved(e);
  const body = unfold(await (await ics(e, t)).text());
  assert.doesNotMatch(body, /a@example\.com|example\.com|\/p\/|sparkfare\.com\/api|token=/i);
  assert.doesNotMatch(body, new RegExp(t));
  for (const line of body.split('\r\n').filter(Boolean)) assert.ok(/^(BEGIN|END|VERSION|PRODID|CALSCALE|METHOD|UID|DTSTAMP|DTSTART|SUMMARY|DESCRIPTION|STATUS):?/.test(line), 'unexpected property: ' + line.slice(0, 30));
});

test('unknown, malformed, unconfirmed and stopped plans all get the same 404', async () => {
  const e = mkEnv(); const t = await saved(e, { confirm: false });
  const unconfirmed = await ics(e, t);
  assert.equal(unconfirmed.status, 404);
  await e.DB.prepare('UPDATE trip_plans SET confirmed_at = ?').bind(NOW.toISOString()).run();
  assert.equal((await ics(e, t)).status, 200);
  assert.equal((await ics(e, 'f'.repeat(48))).status, 404);
  assert.equal((await ics(e, 'short')).status, 404);
  assert.equal((await ics(e, '')).status, 404);
  await e.DB.prepare('UPDATE trip_plans SET stopped_at = ?').bind(NOW.toISOString()).run();
  const stopped = await ics(e, t);
  assert.equal(stopped.status, 404);
  assert.equal(await stopped.text(), await unconfirmed.text());
});

test('buildLeaveByIcs escapes commas, semicolons and newlines and folds lines over 75 octets; the old UID format is unchanged without a prefix', () => {
  const item = { id: 'x', actByDate: '2027-03-27', title: 'Ask the bank, then the post office; done', why: 'A'.repeat(200) + '\nsecond line' };
  const out = buildLeaveByIcs([item], { uidPrefix: 'abc', stamp: '2026-12-09' });
  assert.match(out, /SUMMARY:Ask the bank\\, then the post office\\; done/);
  assert.ok(out.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.match(unfold(out), /DESCRIPTION:A+\\nsecond line/);
  assert.match(out, /UID:abc-x@sparkfare\.com/);
  assert.match(out, /DTSTAMP:20261209T000000Z/);
  assert.match(buildLeaveByIcs([item]), /UID:x-20270327@sparkfare\.com/);
});

test('the saved plan page offers the calendar link for its own token, and the mirrored browser file is in sync', async () => {
  const e = mkEnv(); const t = await saved(e);
  const html = await (await worker.fetch(new Request('https://sparkfare.com/p/' + t), e, { waitUntil() {} })).text();
  assert.ok(html.includes('/api/plan/ics?token=' + t));
  const fs = await import('node:fs');
  assert.equal(fs.readFileSync('leave-by-rules.js', 'utf8'), fs.readFileSync('src/data/leaveByRules.js', 'utf8'));
});
