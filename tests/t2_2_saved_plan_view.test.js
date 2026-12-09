import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { handleTripPlanSave, handleTripPlanView, hashViewToken, renderTripPlanHtml } from '../src/tripPlans.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// Addendum T, T2.2 (ROADMAP step 212): the saved plan view /p/<token>. Dark behind ENABLE_PLANNER_V11. Real in-memory SQLite.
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
const post = (p, b, h = {}) => new Request('https://sparkfare.com' + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b) });
async function saved(e, { confirm = true } = {}) {
  await handleTripPlanSave(post('/api/plan', { email: 'a@example.com', plan: PLAN }), e, { now: NOW });
  const token = sent[0].html.match(/\/p\/([0-9a-f]{48})/)[1];
  if (confirm) {
    const ct = new URL(sent[0].html.match(/https:\/\/sparkfare\.com\/api\/plan\/confirm\?token=[^"'\s<]+/)[0]).searchParams.get('token');
    await worker.fetch(new Request('https://sparkfare.com/api/plan/confirm?token=' + ct, { method: 'POST' }), e, { waitUntil() {} });
  }
  return token;
}
const view = (e, t) => handleTripPlanView(new Request('https://sparkfare.com/p/' + t), e, t, { now: NOW });
const row = (e) => e.DB.prepare('SELECT * FROM trip_plans').first();

test('flag off: /p/<token> is 404 through the Worker', async () => {
  const e = mkEnv({ ENABLE_PLANNER_V11: 'false' });
  assert.equal((await worker.fetch(new Request('https://sparkfare.com/p/' + 'a'.repeat(48)), e, { waitUntil() {} })).status, 404);
});

test('a confirmed plan renders, with every privacy header', async () => {
  const e = mkEnv(); const t = await saved(e);
  const r = await view(e, t);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('X-Robots-Tag'), /noindex/);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.equal(r.headers.get('Referrer-Policy'), 'no-referrer');
  const html = await r.text();
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.match(html, /Lisbon/);
  assert.match(html, /<ul class="steps">/);
  assert.doesNotMatch(html, /a@example\.com|\/out\/|\/go\/|aviasales/i);
});

test('unknown, malformed, unconfirmed, stopped and expired plans all get the same 404', async () => {
  const e = mkEnv(); const t = await saved(e, { confirm: false });
  const bodies = new Set();
  const check = async (tok) => { const r = await view(e, tok); assert.equal(r.status, 404); bodies.add(await r.text()); };
  await check('f'.repeat(48));       // unknown
  await check('nope');               // malformed
  await check(t);                    // unconfirmed
  const id = (await row(e)).id;
  await e.DB.prepare("UPDATE trip_plans SET confirmed_at = '2026-12-09' WHERE id = ?").bind(id).run();
  assert.equal((await view(e, t)).status, 200);
  await e.DB.prepare("UPDATE trip_plans SET stopped_at = '2026-12-09' WHERE id = ?").bind(id).run();
  await check(t);                    // stopped
  await e.DB.prepare("UPDATE trip_plans SET stopped_at = NULL, delete_after = '2026-12-01' WHERE id = ?").bind(id).run();
  await check(t);                    // expired
  assert.equal(bodies.size, 1, 'every inactive state looks identical');
});

test('the page shows steps for the stored answers and never partner links or fares', async () => {
  const e = mkEnv(); const t = await saved(e);
  const html = await (await view(e, t)).text();
  assert.match(html, /mail/i);
  assert.doesNotMatch(html, /\$\d{2,}|round trip/i);
});

test('done tick: GET shows a button and changes nothing; POST writes it back and redirects to the plan', async () => {
  const e = mkEnv(); const t = await saved(e);
  const html = await (await view(e, t)).text();
  const m = html.match(/action="(\/api\/plan\/done\?[^"]+)"/);
  assert.ok(m, 'a Mark done form exists');
  const action = m[1].replace(/&amp;/g, '&');
  const g = await worker.fetch(new Request('https://sparkfare.com' + action), e, { waitUntil() {} });
  assert.match(await g.text(), /Mark done/);
  assert.deepEqual(JSON.parse((await row(e)).state_json).done, [], 'a GET must not tick');
  const step = new URL('https://x' + action).searchParams.get('step');
  const res = await worker.fetch(new Request('https://sparkfare.com' + action, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'view=' + t }), e, { waitUntil() {} });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('Location'), '/p/' + t);
  assert.deepEqual(JSON.parse((await row(e)).state_json).done, [step]);
  const again = await (await view(e, t)).text();
  assert.match(again, /class="is-done"/);
});

test('done tick: a token for one step cannot tick another, and a stopped plan records nothing', async () => {
  const e = mkEnv(); const t = await saved(e);
  const html = await (await view(e, t)).text();
  const action = html.match(/action="(\/api\/plan\/done\?[^"]+)"/)[1].replace(/&amp;/g, '&');
  const u = new URL('https://sparkfare.com' + action);
  u.searchParams.set('step', 'usps-hold-mail');
  const bad = await worker.fetch(new Request(u, { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await bad.text(), /not valid/);
  assert.deepEqual(JSON.parse((await row(e)).state_json).done, []);
  await e.DB.prepare("UPDATE trip_plans SET stopped_at = '2026-12-09'").run();
  const stopped = await worker.fetch(new Request('https://sparkfare.com' + action, { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await stopped.text(), /no longer active/);
  assert.deepEqual(JSON.parse((await row(e)).state_json).done, []);
});

test('a bad redirect target is never used: a wrong view token falls back to a page', async () => {
  const e = mkEnv(); const t = await saved(e);
  const html = await (await view(e, t)).text();
  const action = html.match(/action="(\/api\/plan\/done\?[^"]+)"/)[1].replace(/&amp;/g, '&');
  const res = await worker.fetch(new Request('https://sparkfare.com' + action, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'view=' + 'b'.repeat(48) }), e, { waitUntil() {} });
  assert.equal(res.status, 200);
});

test('the route is a Worker route and crawlers are told to stay out', () => {
  assert.match(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"\/p\/\*"/);
  assert.match(fs.readFileSync(new URL('../robots.txt', import.meta.url), 'utf8'), /^Disallow: \/p\/$/m);
});
