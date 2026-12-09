import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import worker from '../src/index.js';
import { handleFareWatchCreate, runTripFareWatches, fareDropped, validateFareWatch, tripFareWatchEnabled } from '../src/tripFareWatch.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// Addendum T, T2.5 (ROADMAP step 215, Q3a): no-account per-trip fare watch. Real in-memory SQLite, Resend stubbed, mocked clock, fares injected.
const T0 = new Date('2026-12-09T09:00:00Z');
const day = (n) => new Date(T0.getTime() + n * 86400000);
let sent;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
const mkEnv = (x = {}) => ({ DB: makeSqliteD1(['migrations/0048_trip_plans.sql']), UNSUBSCRIBE_SECRET: 's3cret', RESEND_API_KEY: 'k', ENABLE_PLANNER_V11: 'true', ENABLE_TRIP_FARE_WATCH: 'true', ...x });
// a ranked-deals file with one Lisbon fare; found_at follows the clock of each run
const fares = (price, at, extra = {}) => async () => ({
  generated_at: at.toISOString(),
  priced_no_deal: [{ origin: 'SEA', display_name: 'Lisbon, Portugal', price, found_at: at.toISOString(), departure_at: '2027-04-03T08:00:00Z', return_at: '2027-04-11T08:00:00Z', airline: 'TP', status: 'priced_no_deal', booking_link: 'https://www.aviasales.com/search/SEA0304LIS11041?marker=314524', ...extra }],
});
const BODY = { email: 'a@example.com', origin: 'SEA', destination: 'Lisbon, Portugal', month: 4, nights: 8 };
const post = (p, b) => new Request('https://sparkfare.com' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
async function create(e, body = BODY, at = T0) {
  const r = await handleFareWatchCreate(post('/api/trip-fare-watch', body), e, { now: at });
  const mail = sent.pop();
  return { r, mail, links: mail ? mail.html.match(/https:\/\/sparkfare\.com\/api\/trip-fare-watch\/[a-z]+\?token=[^"'\s<&]+/g) : null };
}
const confirm = async (e, at = T0) => {
  await e.DB.prepare('UPDATE trip_fare_watches SET confirmed_at = ?').bind(at.toISOString()).run();
};
const run = (e, at, f) => runTripFareWatches(e, { now: at, loadFares: f });

test('flags: dark unless the planner flag and the fare watch flag are both exactly "true"', async () => {
  assert.equal(tripFareWatchEnabled(mkEnv({ ENABLE_PLANNER_V11: 'false' })), false);
  assert.equal(tripFareWatchEnabled(mkEnv({ ENABLE_TRIP_FARE_WATCH: 'false' })), false);
  const off = mkEnv({ ENABLE_TRIP_FARE_WATCH: 'false' });
  for (const [m, p] of [['POST', '/api/trip-fare-watch'], ['GET', '/api/trip-fare-watch/confirm?token=x'], ['GET', '/api/trip-fare-watch/cancel?token=x']]) {
    const r = await worker.fetch(new Request('https://sparkfare.com' + p, { method: m, body: m === 'POST' ? '{}' : undefined }), off, { waitUntil() {} });
    assert.equal(r.status, 404, p);
  }
  assert.deepEqual(await runTripFareWatches(off, { now: T0 }), { ok: true, skipped: true });
  const st = await worker.fetch(new Request('https://sparkfare.com/api/planner/status'), mkEnv(), { waitUntil() {} });
  assert.equal((await st.json()).fareWatch, true);
  const st2 = await worker.fetch(new Request('https://sparkfare.com/api/planner/status'), off, { waitUntil() {} });
  assert.equal((await st2.json()).fareWatch, false);
});

test('validation: email, 22 US origins only (no TLV), the 40 destinations, month, nights', () => {
  assert.equal(validateFareWatch(BODY).ok, true);
  assert.equal(validateFareWatch({ ...BODY, email: 'nope' }).error, 'email');
  assert.equal(validateFareWatch({ ...BODY, origin: 'TLV' }).error, 'origin');
  assert.equal(validateFareWatch({ ...BODY, origin: 'XXX' }).error, 'origin');
  assert.equal(validateFareWatch({ ...BODY, destination: 'Atlantis' }).error, 'destination');
  assert.equal(validateFareWatch({ ...BODY, month: 13 }).error, 'month');
  assert.equal(validateFareWatch({ ...BODY, nights: 0 }).error, 'nights');
  assert.equal(validateFareWatch({ ...BODY, month: null, nights: null }).ok, true);
});

test('create: same answer whether or not mailed; the confirmation email has a confirm and a cancel link and nothing else about fares', async () => {
  const e = mkEnv();
  const { r, mail, links } = await create(e);
  assert.equal(r.status, 200);
  assert.equal(links.length, 2);
  assert.match(mail.subject, /Watch fares to Lisbon/);
  assert.doesNotMatch(mail.html, /aviasales\.com|\/out\/|\$\d{2,}/i);
  const again = await handleFareWatchCreate(post('/api/trip-fare-watch', BODY), e, { now: new Date(T0.getTime() + 60000) });
  assert.deepEqual(await again.json(), await r.json(), 'cooldown answers identically');
  assert.equal(sent.length, 0, 'and sends nothing');
  const bad = await handleFareWatchCreate(post('/api/trip-fare-watch', { ...BODY, destination: 'x' }), e, { now: T0 });
  assert.equal(bad.status, 400);
});

test('at most 3 open watches per address', async () => {
  const e = mkEnv();
  for (let i = 0; i < 5; i++) await handleFareWatchCreate(post('/api/trip-fare-watch', BODY), e, { now: new Date(T0.getTime() + i * 3600000) });
  assert.equal((await e.DB.prepare('SELECT COUNT(*) AS n FROM trip_fare_watches').first()).n, 3);
});

test('opening the confirm link changes nothing; its button confirms; the cancel button deletes the watch', async () => {
  const e = mkEnv(); const { links } = await create(e);
  const [c, x] = [links.find((l) => /confirm/.test(l)), links.find((l) => /cancel/.test(l))];
  const g = await worker.fetch(new Request(c), e, { waitUntil() {} });
  assert.equal(g.status, 200);
  assert.equal((await e.DB.prepare('SELECT confirmed_at FROM trip_fare_watches').first()).confirmed_at, null);
  await worker.fetch(new Request(c, { method: 'POST' }), e, { waitUntil() {} });
  assert.ok((await e.DB.prepare('SELECT confirmed_at FROM trip_fare_watches').first()).confirmed_at);
  // a confirm token cannot cancel, and a cancel token cannot confirm
  const wrong = await worker.fetch(new Request(c.replace('/confirm', '/cancel'), { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await wrong.text(), /not valid/);
  assert.equal((await e.DB.prepare('SELECT COUNT(*) AS n FROM trip_fare_watches').first()).n, 1);
  await worker.fetch(new Request(x, { method: 'POST' }), e, { waitUntil() {} });
  assert.equal((await e.DB.prepare('SELECT COUNT(*) AS n FROM trip_fare_watches').first()).n, 0);
});

test('an unconfirmed or cancelled watch is never checked or emailed', async () => {
  const e = mkEnv(); await create(e);
  const r = await run(e, day(1), fares(400, day(1)));
  assert.equal(r.checked, 0);
  assert.equal(sent.length, 0);
});

test('first fare seen is emailed, then only a strictly lower fare', async () => {
  const e = mkEnv(); await create(e); await confirm(e);
  assert.equal((await run(e, day(1), fares(500, day(1)))).sent, 1);
  assert.equal((await run(e, day(2), fares(500, day(2)))).sent, 0, 'same fare: nothing');
  assert.equal((await run(e, day(3), fares(520, day(3)))).sent, 0, 'higher fare: nothing');
  assert.equal((await run(e, day(4), fares(480, day(4)))).sent, 1, 'lower fare: email');
  assert.equal(sent.length, 2);
  assert.equal((await e.DB.prepare('SELECT last_fare FROM trip_fare_watches').first()).last_fare, 480);
  assert.equal(fareDropped(500, 500), false); assert.equal(fareDropped(499, 500), true); assert.equal(fareDropped(100, null), true);
});

test('at most one email a day per address, even across two watches or two runs', async () => {
  const e = mkEnv();
  await handleFareWatchCreate(post('/api/trip-fare-watch', BODY), e, { now: T0 });
  await handleFareWatchCreate(post('/api/trip-fare-watch', { ...BODY, month: null }), e, { now: new Date(T0.getTime() + 3600000) });
  await confirm(e);
  const r = await run(e, day(1), fares(500, day(1)));
  assert.equal(r.sent, 1);
  assert.equal((await run(e, day(1), fares(450, day(1)))).sent, 0, 'a second run the same day with a lower fare waits for tomorrow');
  assert.equal(sent.filter((m) => /^A lower fare/.test(m.subject)).length, 1);
});

test('the send budget: a day the reader already has a fare email, the watch waits and is retried', async () => {
  const e = mkEnv(); await create(e); await confirm(e);
  await e.DB.prepare('CREATE TABLE IF NOT EXISTS email_send_ledger (email TEXT NOT NULL, local_date TEXT NOT NULL, kind TEXT NOT NULL, stream TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'claimed\', created_at TEXT DEFAULT (datetime(\'now\')), PRIMARY KEY (email, local_date, kind))').run();
  await e.DB.prepare("INSERT INTO email_send_ledger (email, local_date, kind, stream) VALUES ('a@example.com', '2026-12-10', 'daily_digest', 'digest')").run();
  const r = await run(e, day(1), fares(500, day(1)));
  assert.equal(r.sent, 0); assert.equal(r.deferred, 1);
  assert.equal((await e.DB.prepare('SELECT last_fare FROM trip_fare_watches').first()).last_fare, null, 'not marked sent');
  await e.DB.prepare('DELETE FROM email_send_ledger').run();
  assert.equal((await run(e, day(1), fares(500, day(1)))).sent, 1);
});

test('the month matters: a fare departing in another month is not emailed', async () => {
  const e = mkEnv(); await create(e, { ...BODY, month: 7 }); await confirm(e);
  assert.equal((await run(e, day(1), fares(500, day(1)))).sent, 0);
});

test('no fare, a carried-forward price or a departed flight is never emailed', async () => {
  const e = mkEnv(); await create(e); await confirm(e);
  assert.equal((await run(e, day(1), async () => ({ priced_no_deal: [] }))).sent, 0);
  assert.equal((await run(e, day(1), fares(500, day(1), { is_stale_fallback: true }))).sent, 0);
  assert.equal((await run(e, day(1), fares(500, day(1), { departure_at: '2026-12-10T08:00:00Z' }))).sent, 0);
});

test('the email: commission line before the fare link, not a quote, no dates in the subject, cancel link and one-click headers', async () => {
  const e = mkEnv(); await create(e); await confirm(e);
  await run(e, day(1), fares(500, day(1)));
  const m = sent[0];
  assert.match(m.subject, /^A lower fare to Lisbon from Seattle: \$500$/);
  assert.doesNotMatch(m.subject, /2027|2026/);
  assert.ok(m.html.indexOf('may earn a commission') < m.html.indexOf('/out/aviasales'), 'disclosure first');
  assert.match(m.html, /not a quote/);
  assert.match(m.headers['List-Unsubscribe'], /\/api\/trip-fare-watch\/cancel\?token=/);
  assert.equal(m.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.doesNotMatch(m.html, /<a [^>]*href="[^"]*(a%40example|a@example)/);
});

test('retention: unconfirmed watches after a week and every watch after 180 days are deleted', async () => {
  const e = mkEnv(); await create(e);
  assert.equal((await run(e, day(8), fares(500, day(8)))).purged, 1);
  const e2 = mkEnv(); await create(e2); await confirm(e2);
  assert.equal((await run(e2, day(200), async () => ({}))).purged, 1);
});

test('the daily Worker run sends a watch alert only when the flags are on', async () => {
  // runGeneralJobs reads the real clock and the ASSETS binding, so the file is served from a stub binding with fresh timestamps.
  const real = new Date();
  const dep = new Date(real.getTime() + 60 * 86400000).toISOString();
  const file = JSON.stringify({ generated_at: real.toISOString(), priced_no_deal: [{ origin: 'SEA', display_name: 'Lisbon, Portugal', price: 450, found_at: real.toISOString(), departure_at: dep, return_at: dep, status: 'priced_no_deal' }] });
  const ASSETS = { fetch: async () => new Response(file, { headers: { 'Content-Type': 'application/json' } }) };
  const on = mkEnv({ ASSETS }); await create(on, BODY, new Date(real.getTime() - 86400000)); await confirm(on, real);
  await on.DB.prepare('UPDATE trip_fare_watches SET month = NULL').run();
  await worker.scheduled({ cron: '0 8 * * *', scheduledTime: real.getTime() }, on, { waitUntil() {} });
  assert.equal(sent.filter((m) => /^A lower fare to Lisbon/.test(m.subject)).length, 1);
  sent = [];
  const off = mkEnv({ ASSETS, ENABLE_TRIP_FARE_WATCH: 'false' }); await create(off, BODY, new Date(real.getTime() - 86400000)); await confirm(off, real);
  await worker.scheduled({ cron: '0 8 * * *', scheduledTime: real.getTime() }, off, { waitUntil() {} });
  assert.equal(sent.filter((m) => /^A lower fare/.test(m.subject)).length, 0);
});
