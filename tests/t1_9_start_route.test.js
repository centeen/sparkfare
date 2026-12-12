import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const ctx = { waitUntil() {} };

// Static assets served from the repository, like Cloudflare's asset binding.
const assets = {
  async fetch(req) {
    const p = new URL(req.url).pathname.replace(/^\//, '');
    const f = path.join(ROOT, p);
    if (!p || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(f), { status: 200 });
  },
};
// A database that fails loudly if the status route or the page ever touches it.
const noDb = new Proxy({}, { get() { throw new Error('the planner status must not read the database'); } });

const get = (p, env, init) => worker.fetch(new Request('https://sparkfare.com' + p, init), env, ctx);

test('status: 404 with no body to learn from while the flag is off, however the flag is spelled', async () => {
  for (const flag of [undefined, 'false', '', 'TRUE', 'True', '1', 'yes', ' true']) {
    const env = { DB: noDb, ASSETS: assets, ...(flag === undefined ? {} : { ENABLE_PLANNER_V11: flag }) };
    const r = await get('/api/planner/status', env);
    assert.equal(r.status, 404, String(flag));
    const body = await r.json();
    assert.deepEqual(body, { ok: false, error: 'Not found' });
  }
});

test('status: exactly the seven switches, nothing per visitor, cached for a minute', async () => {
  const r = await get('/api/planner/status', { DB: noDb, ASSETS: assets, ENABLE_PLANNER_V11: 'true' });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'application/json');
  assert.equal(r.headers.get('cache-control'), 'public, max-age=60');
  const body = await r.json();
  assert.deepEqual(Object.keys(body).sort(), ['enabled', 'fareWatch', 'homeCard', 'ok', 'passportCheck', 'reminders', 'saving', 'signinGate']);
  assert.deepEqual(body, { ok: true, enabled: true, passportCheck: false, reminders: false, homeCard: false, fareWatch: false, saving: true, signinGate: false });
});

test('status: each switch follows its own flag; the Home card also needs the leave-by plan, saved-plan reminders do not', async () => {
  const st = async (flags) => (await (await get('/api/planner/status', { DB: noDb, ASSETS: assets, ENABLE_PLANNER_V11: 'true', ...flags })).json());
  assert.equal((await st({ ENABLE_PASSPORT_CHECK: 'true' })).passportCheck, true);
  assert.equal((await st({ ENABLE_PASSPORT_CHECK: 'false' })).passportCheck, false);
  assert.equal((await st({ ENABLE_PLAN_REMINDERS: 'true' })).reminders, true, 'saved-plan reminders need the planner and reminder flags only');
  assert.equal((await st({ ENABLE_PLAN_REMINDERS: 'false', ENABLE_LEAVE_BY_PLAN: 'true' })).reminders, false);
  assert.equal((await st({ ENABLE_HOME_CARD: 'true' })).homeCard, false, 'the Home card needs ENABLE_LEAVE_BY_PLAN too');
  assert.equal((await st({ ENABLE_HOME_CARD: 'true', ENABLE_LEAVE_BY_PLAN: 'true' })).homeCard, true);
  assert.equal((await st({ ENABLE_PASSPORT_CHECK: 'true', ENABLE_PLAN_REMINDERS: 'true', ENABLE_HOME_CARD: 'true', ENABLE_LEAVE_BY_PLAN: 'true' })).fareWatch, false, 'no fare watch until T2.5');
});

test('status: GET only, and a query string or header changes nothing', async () => {
  const env = { DB: noDb, ASSETS: assets, ENABLE_PLANNER_V11: 'true' };
  const base = await (await get('/api/planner/status', env)).json();
  const withQuery = await (await get('/api/planner/status?email=a@b.co&when=2027-03-01', env, { headers: { cookie: 'x=1', authorization: 'Bearer nope' } })).json();
  assert.deepEqual(withQuery, base);
  const post = await get('/api/planner/status', env, { method: 'POST', body: '{}' });
  assert.notEqual(post.status, 200);
});

test('/start: dark by default, and when on it is noindex in the header and in the page', async () => {
  const off = await get('/start', { DB: noDb, ASSETS: assets, ENABLE_PLANNER_V11: 'false' });
  assert.equal(off.status, 404);
  const on = await get('/start', { DB: noDb, ASSETS: assets, ENABLE_PLANNER_V11: 'true' });
  assert.equal(on.status, 200);
  assert.match(on.headers.get('x-robots-tag') || '', /noindex/);
  assert.match(on.headers.get('content-type') || '', /text\/html/);
  const html = await on.text();
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<main id="main"/);
});

test('/start is in no sitemap and has no link from any page or the shared header', async () => {
  for (const f of ['sitemap.xml', 'robots.txt']) assert.doesNotMatch(read(f), /\/start\b|\/planner\//, f);
  const env = { DB: makeSqliteD1(['migrations/0000_base_schema.sql']), ASSETS: assets, ENABLE_PLANNER_V11: 'true' };
  for (const p of ['/sitemap-routes.xml']) {
    const r = await get(p, env);
    const xml = await r.text();
    assert.doesNotMatch(xml, /\/start\b|\/planner\//, p);
  }
  const header = read('src/siteHeader.js').replace('<a href="/start" data-my-plan hidden>My plan</a>', '') + read('site-footer.js') + read('index.html').replace('<a href="/start" data-my-plan hidden>My plan</a>', '');
  assert.doesNotMatch(header, /href="\/start"|href="\/start\.html"/); // T4.4 added "My plan" by script (brand/header.js), not as markup
  const linked = [];
  for (const dir of ['.', 'blog', 'data']) {
    for (const f of fs.readdirSync(path.join(ROOT, dir))) {
      if (!f.endsWith('.html') || f === 'start.html') continue;
      // T4.4: the only allowed links are the hidden entry blocks (revealed by brand/header.js only when the planner status route says on).
      const page = read(path.join(dir, f)).replace(/<(p|div)[^>]*data-planner-entry hidden[\s\S]*?<\/\1>/g, '');
      if (/href="\/start(\.html)?"/.test(page)) linked.push(path.join(dir, f));
    }
  }
  assert.deepEqual(linked, [], 'no page may link to /start except a hidden entry block');
});

test('routing: /api/* reaches the Worker, so the status route is served by it and not as a static file', () => {
  const raw = read('wrangler.jsonc');
  assert.match(raw, /"\/api\/\*"/);
  assert.match(raw, /"ENABLE_PLANNER_V11"\s*:\s*"true"/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'api', 'planner', 'status')), 'no static file may shadow the route');
});

test('the status route does not read or write the database, and logs nothing about the visitor', () => {
  const src = read('src/index.js');
  const block = src.slice(src.indexOf("url.pathname === '/api/planner/status'"), src.indexOf("The standalone passport page asks this once"));
  assert.ok(block.length > 200 && block.length < 1500);
  assert.doesNotMatch(block, /env\.DB|logEvent|request\.(json|text|headers)|url\.search/);
});
