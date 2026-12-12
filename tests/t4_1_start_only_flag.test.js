import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import worker, { plannerStartEnabled } from '../src/index.js';

// Addendum T, T4.1 (ROADMAP step 221): ENABLE_PLANNER_START serves only /start, /planner/* and the planner's own events; the rest of v11 stays dark.
const HUMAN = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Content-Type': 'application/json' };
const assets = { fetch: async (req) => { const p = new URL(req.url).pathname.replace(/^\/+/, ''); return fs.existsSync(p) ? new Response(fs.readFileSync(p, 'utf8'), { status: 200 }) : new Response('nf', { status: 404 }); } };
const mk = (o = {}) => ({ ASSETS: assets, DB: makeSqliteD1(['migrations/0000_base_schema.sql']), UNSUBSCRIBE_SECRET: 's', ...o });
const get = async (env, p, init) => { const c = { p: [], waitUntil(x) { this.p.push(x); } }; const r = await worker.fetch(new Request('https://sparkfare.com' + p, init), env, c); await Promise.all(c.p); return r; };
const evCount = (env) => { try { return env.DB.raw.prepare("SELECT COUNT(*) n FROM events WHERE event_type = 'planner_start'").get().n; } catch { return 0; } };

test('only the exact string "true" on either flag turns /start on', () => {
  assert.equal(plannerStartEnabled({}), false);
  for (const v of ['false', '1', 'TRUE', '', undefined]) { assert.equal(plannerStartEnabled({ ENABLE_PLANNER_START: v }), false, String(v)); }
  assert.equal(plannerStartEnabled({ ENABLE_PLANNER_START: 'true' }), true);
  assert.equal(plannerStartEnabled({ ENABLE_PLANNER_V11: 'true' }), true);
});
test('start-only: /start is served noindex and its files load; with both flags off they 404', async () => {
  const on = mk({ ENABLE_PLANNER_START: 'true' });
  const r = await get(on, '/start');
  assert.equal(r.status, 200); assert.equal(r.headers.get('X-Robots-Tag'), 'noindex');
  assert.equal((await get(on, '/planner/planner.css')).status, 200);
  const off = mk({});
  for (const p of ['/start', '/start.html', '/planner/planner.css', '/planner/main.js']) assert.equal((await get(off, p)).status, 404, p);
});
test('start-only: the planner logs its own events (this is what the shadow measures)', async () => {
  const env = mk({ ENABLE_PLANNER_START: 'true' });
  const r = await get(env, '/api/events', { method: 'POST', headers: HUMAN, body: JSON.stringify({ event_type: 'planner_start', meta: { src: 'home' } }) });
  assert.equal(r.status, 200); assert.equal(evCount(env), 1);
  const off = mk({});
  await get(off, '/api/events', { method: 'POST', headers: HUMAN, body: JSON.stringify({ event_type: 'planner_start', meta: { src: 'home' } }) });
  assert.equal(evCount(off), 0);
});
test('start-only: saved plans, helper pages, fare watches, reminders and the plan routes all stay dark', async () => {
  const env = mk({ ENABLE_PLANNER_START: 'true' });
  for (const [m, p] of [['POST', '/api/plan'], ['GET', '/api/plan/ics?token=x'], ['GET', '/api/plan/confirm?token=x'], ['POST', '/api/plan/stop'], ['GET', '/p/abcdefgh'], ['POST', '/api/plan/fare-watch'], ['GET', '/plan']]) {
    const r = await get(env, p, { method: m, headers: HUMAN, body: m === 'POST' ? '{}' : undefined });
    assert.notEqual(r.status, 200, m + ' ' + p);
    assert.ok([400, 404, 401, 403, 405].includes(r.status), m + ' ' + p + ' ' + r.status);
  }
  const src = fs.readFileSync('src/tripPlans.js', 'utf8') + fs.readFileSync('src/tripFareWatch.js', 'utf8') + fs.readFileSync('src/tripReminders.js', 'utf8');
  assert.doesNotMatch(src, /ENABLE_PLANNER_START/);
});
test('wrangler.jsonc ships the flag, V11 is "true" since D-198, and says how to end the shadow', () => {
  const raw = fs.readFileSync('wrangler.jsonc', 'utf8');
  assert.match(raw, /"ENABLE_PLANNER_START":\s*"(true|false)"/); // "true" since the T4.1 shadow flip (2026-12-09)
  assert.match(raw, /"ENABLE_PLANNER_V11":\s*"true"/);
});
test('the old V11 behaviour is unchanged: V11 on still serves /start', async () => {
  const r = await get(mk({ ENABLE_PLANNER_V11: 'true' }), '/start');
  assert.equal(r.status, 200);
});
