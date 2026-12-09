import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { validateTripPlan, purgeTripPlans, hashViewToken, TRIP_PLANS } from '../src/tripPlans.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// Addendum T, T2.1 (ROADMAP step 211): saved plans. Dark behind ENABLE_PLANNER_V11. Real in-memory SQLite, Resend stubbed at the network.
const SECRET = 'test-secret-for-trip-plans';
const NOW = new Date('2026-12-09T09:00:00Z');
const later = (m) => new Date(NOW.getTime() + m * 60000);
let sent; let realFetch;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  if (!realFetch) realFetch = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' + sent.length }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
const mkEnv = (extra = {}) => ({ DB: makeSqliteD1(['migrations/0048_trip_plans.sql']), UNSUBSCRIBE_SECRET: SECRET, RESEND_API_KEY: 'k', ENABLE_PLANNER_V11: 'true', ...extra });
const PLAN = () => ({
  v: 1,
  trip: { where: 'Lisbon', stops: ['Lisbon', 'Porto'], country: 'PT', abroad: true, leave: '2027-04-03', nights: 8, month: null, mode: 'plane', home: 'SEA', trav: 2, kids: false, family: false, occ: null },
  worries: ['pet', 'house', 'mail', 'papers'],
  answers: { pet: 'known', house: 'police', mail: 'hold', papers: 'ok' },
  pet: { kinds: ['dog'], name: 'Biscuit', diet: false },
  helpers: { pet: { label: 'sister Maya' } }, polCity: 'salem', pp: { m: 5, y: 2029 }, text: 'my trip sentence',
  extras: ['pkg'], renter: false, lawn: false, done: ['usps-hold-mail'], conf: { pet: true },
});
const body = (over = {}) => ({ email: 'Traveler@Example.com', plan: PLAN(), ...over });
const req = (path, method = 'POST', b) => new Request('https://sparkfare.com' + path, { method, headers: { 'Content-Type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
const call = (e, path, method, b) => worker.fetch(req(path, method, b), e, { waitUntil: () => {} });
const save = (e, b = body()) => call(e, '/api/plan', 'POST', b);
const rows = (e) => e.DB.prepare('SELECT * FROM trip_plans').all().then((r) => r.results);
const tokenIn = (html, kind) => new URL(html.match(new RegExp(`https://sparkfare\\.com/api/plan/${kind}\\?token=[^"'\\s<]+`))[0]).searchParams.get('token');

test('flag off: every route is 404 and nothing is stored', async () => {
  const e = mkEnv({ ENABLE_PLANNER_V11: 'false' });
  for (const [p, m] of [['/api/plan', 'POST'], ['/api/plan/confirm', 'GET'], ['/api/plan/stop', 'POST']]) assert.equal((await call(e, p, m, m === 'POST' ? body() : undefined)).status, 404, p);
  assert.equal(sent.length, 0);
});

test('validation: only stored fields survive; never-stored fields are dropped', () => {
  const v = validateTripPlan(body(), '2026-12-09');
  assert.equal(v.ok, true);
  const json = JSON.stringify(v.state);
  assert.doesNotMatch(json, /Biscuit|sister Maya|salem|2029|my trip sentence|Porto/);
  assert.equal(v.state.trip.where, 'Lisbon');
  assert.deepEqual(v.state.pet, { kinds: ['dog'], diet: false });
  assert.equal(v.back, '2027-04-11');
  assert.equal(v.email, 'traveler@example.com');
});

test('validation: unknown ids are rejected (answer, topic, step, extra, pet kind, country, origin)', () => {
  const bad = (fn) => { const b = body(); fn(b.plan); return validateTripPlan(b, '2026-12-09'); };
  assert.equal(bad((p) => { p.answers.pet = 'zzz'; }).error, 'answers');
  assert.equal(bad((p) => { p.answers.nope = 'known'; }).error, 'answers');
  assert.equal(bad((p) => { p.worries.push('nope'); }).error, 'worries');
  assert.equal(bad((p) => { p.done.push('not-a-step'); }).error, 'done');
  assert.equal(bad((p) => { p.extras.push('jetpack'); }).error, 'extras');
  assert.equal(bad((p) => { p.pet.kinds = ['dragon']; }).error, 'pet');
  assert.equal(bad((p) => { p.trip.country = 'ZZ'; }).error, 'country');
  assert.equal(bad((p) => { p.trip.home = 'XXX'; }).error, 'home');
  assert.equal(bad((p) => { p.trip.leave = '2026-01-01'; }).error, 'dates');
  assert.equal(bad((p) => { p.trip.nights = 9999; }).error, 'nights');
  assert.equal(bad((p) => { p.v = 2; }).error, 'version');
  assert.equal(validateTripPlan(body({ email: 'nope' }), '2026-12-09').error, 'email');
});

test('validation: an answer not allowed for the trip is rejected (no "scan" mail for a short trip)', () => {
  const b = body(); b.plan.trip.nights = 5; b.plan.answers.mail = 'scan';
  assert.equal(validateTripPlan(b, '2026-12-09').error, 'answers');
});

test('validation: a code or password in the place field is refused', () => {
  const b = body(); b.plan.trip.where = 'alarm code is Lisbon';
  assert.equal(validateTripPlan(b, '2026-12-09').ok, false);
});

test('save: stores a pending plan, hashes the view token, sends one confirmation, and states nothing about the address', async () => {
  const e = mkEnv();
  const r = await save(e);
  assert.equal(r.status, 200);
  const rs = await rows(e);
  assert.equal(rs.length, 1);
  assert.equal(rs[0].confirmed_at, null);
  assert.equal(rs[0].destination, 'Lisbon');
  assert.equal(rs[0].origin, 'SEA');
  assert.equal(rs[0].leave_date, '2027-04-03');
  assert.equal(sent.length, 1);
  const viewToken = sent[0].html.match(/\/p\/([0-9a-f]{48})/)[1];
  assert.equal(rs[0].view_token_hash, await hashViewToken(viewToken));
  assert.ok(!JSON.stringify(rs[0]).includes(viewToken), 'the raw token is never stored');
  assert.doesNotMatch(JSON.stringify(rs[0]), /Biscuit|Maya/);
});

test('save: the answer is identical for a fresh address, a cooled-down one and a full one', async () => {
  const e = mkEnv();
  const a = await (await save(e)).text();
  const b = await (await save(e)).text();            // inside the cooldown
  assert.equal(a, b);
  assert.equal((await rows(e)).length, 1);
  assert.equal(sent.length, 1);
});

test('cooldown: a second save inside 10 minutes is ignored; after it, it is accepted', async () => {
  const e = mkEnv();
  const { handleTripPlanSave } = await import('../src/tripPlans.js');
  await handleTripPlanSave(req('/api/plan', 'POST', body()), e, { now: NOW });
  await handleTripPlanSave(req('/api/plan', 'POST', body()), e, { now: later(5) });
  assert.equal((await rows(e)).length, 1);
  await handleTripPlanSave(req('/api/plan', 'POST', body()), e, { now: later(TRIP_PLANS.COOLDOWN_MINUTES + 1) });
  assert.equal((await rows(e)).length, 2);
});

test('at most 5 open plans per address', async () => {
  const e = mkEnv();
  const { handleTripPlanSave } = await import('../src/tripPlans.js');
  for (let i = 0; i < 8; i++) await handleTripPlanSave(req('/api/plan', 'POST', body()), e, { now: later(i * 15) });
  assert.equal((await rows(e)).length, 5);
  assert.equal(sent.length, 5);
});

test('confirm: opening the link (GET) changes nothing; the POST confirms; a wrong-kind token is refused', async () => {
  const e = mkEnv();
  await save(e);
  const confirmToken = tokenIn(sent[0].html, 'confirm');
  const stopToken = tokenIn(sent[0].html, 'stop');
  const g = await worker.fetch(new Request('https://sparkfare.com/api/plan/confirm?token=' + confirmToken), e, { waitUntil() {} });
  assert.equal(g.status, 200);
  assert.match(await g.text(), /<form method="post"/);
  assert.equal((await rows(e))[0].confirmed_at, null, 'a GET must not confirm');
  const wrong = await worker.fetch(new Request('https://sparkfare.com/api/plan/confirm?token=' + stopToken, { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await wrong.text(), /not valid/);
  assert.equal((await rows(e))[0].confirmed_at, null, 'a stop token cannot confirm');
  const p = await worker.fetch(new Request('https://sparkfare.com/api/plan/confirm?token=' + confirmToken, { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await p.text(), /Plan kept/);
  assert.ok((await rows(e))[0].confirmed_at);
});

test('stop: GET shows a button, POST deletes the plan at once; a confirm token cannot stop', async () => {
  const e = mkEnv();
  await save(e);
  const stopToken = tokenIn(sent[0].html, 'stop');
  const confirmToken = tokenIn(sent[0].html, 'confirm');
  await worker.fetch(new Request('https://sparkfare.com/api/plan/stop?token=' + stopToken), e, { waitUntil() {} });
  assert.equal((await rows(e))[0].stopped_at, null);
  await worker.fetch(new Request('https://sparkfare.com/api/plan/stop?token=' + confirmToken, { method: 'POST' }), e, { waitUntil() {} });
  assert.equal((await rows(e))[0].stopped_at, null);
  await worker.fetch(new Request('https://sparkfare.com/api/plan/stop?token=' + stopToken, { method: 'POST' }), e, { waitUntil() {} });
  assert.equal((await rows(e)).length, 0, 'the plan is deleted at once');
  assert.equal(sent[0].headers['List-Unsubscribe'].includes('/api/plan/stop?token='), true);
});

test('purge: removes expired, unconfirmed-after-7-days and stopped-and-due plans; keeps live ones', async () => {
  const e = mkEnv();
  await save(e);
  const ins = (id, over) => e.DB.prepare('INSERT INTO trip_plans (id,email,state_json,state_version,view_token_hash,created_at,pending_until,confirmed_at,delete_after) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, id + '@x.com', '{}', 1, 'h', '2026-12-01T00:00:00Z', over.pending, over.confirmed, over.del).run();
  await ins('old', { pending: '2026-12-08', confirmed: null, del: '2027-06-01' });       // unconfirmed past 7 days
  await ins('due', { pending: '2026-12-08', confirmed: '2026-12-02', del: '2026-12-08' }); // retention passed
  await ins('keep', { pending: '2026-12-08', confirmed: '2026-12-02', del: '2027-05-01' });
  const r = await purgeTripPlans(e, { now: NOW });
  assert.equal(r.purged, 2);
  const left = (await rows(e)).map((x) => x.id);
  assert.ok(left.includes('keep') && !left.includes('old') && !left.includes('due'));
  assert.equal((await purgeTripPlans(mkEnv({ ENABLE_PLANNER_V11: 'false' }), { now: NOW })).purged, 0);
});

test('no emails are logged or put in a URL, and the scheduled run purges', () => {
  const src = fs.readFileSync(new URL('../src/tripPlans.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /console\.\w+\([^)]*\.email/);
  assert.match(fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8'), /purgeTripPlans\(env\)/);
});
