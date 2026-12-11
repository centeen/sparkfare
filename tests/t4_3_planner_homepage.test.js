import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { homePageEnabled, renderHomePage, homeHead, HOME_DESCRIPTION, HOME_TITLE } from '../src/homePage.js';

// Addendum T, T4.3 (ROADMAP step 222, Q2a): the planner as the homepage, behind ENABLE_PLANNER_HOME. Flag off: "/" is the deal board, unchanged.
const START = fs.readFileSync('start.html', 'utf8');
const INDEX = fs.readFileSync('index.html', 'utf8');
const assets = { fetch: async (req) => { const p = new URL(req.url).pathname.replace(/^\/+/, '') || 'index.html'; return fs.existsSync(p) ? new Response(fs.readFileSync(p, 'utf8'), { status: 200, headers: { 'Content-Type': 'text/html' } }) : new Response('nf', { status: 404 }); } };
const ALL = { ENABLE_PLANNER_HOME: 'true', ENABLE_PLANNER_START: 'true', ENABLE_DEALS_PAGE: 'true' };
const get = (env, p = '/', init) => worker.fetch(new Request('https://sparkfare.com' + p, init), { ASSETS: assets, ...env }, { waitUntil() {} });
const head = (h) => h.slice(0, h.indexOf('</head>'));
const meta = (h, a, n) => (head(h).match(new RegExp(`<meta\\s+${a}="${n}"\\s+content="([^"]*)"`)) || [])[1];

test('flag off (or missing a prerequisite): "/" is the deal board file, unchanged', async () => {
  for (const env of [{}, { ENABLE_PLANNER_HOME: 'false' }, { ENABLE_PLANNER_HOME: 'true' }, { ENABLE_PLANNER_HOME: 'true', ENABLE_PLANNER_START: 'true' }, { ENABLE_PLANNER_HOME: 'true', ENABLE_DEALS_PAGE: 'true' }, { ENABLE_PLANNER_HOME: '1', ENABLE_PLANNER_START: 'true', ENABLE_DEALS_PAGE: 'true' }]) {
    const r = await get(env); assert.equal(r.status, 200); assert.equal(await r.text(), INDEX, JSON.stringify(env));
    assert.equal(homePageEnabled(env), false);
  }
});
test('all three flags on: "/" is the planner page, indexable, with the homepage head and the board linked', async () => {
  const r = await get(ALL); const h = await r.text();
  assert.equal(r.status, 200); assert.equal(r.headers.get('X-Robots-Tag'), null);
  assert.doesNotMatch(head(h), /name="robots"/);
  assert.match(h, /<h2 id="howH">Every pre-trip worry, handled\.<\/h2>/);
  assert.match(h, /href="\/deals">See every deal on the board/);
  assert.match(h, /<footer[^>]*>.*href="\/deals">Deals<\/a>/s);
  assert.equal((head(h).match(/rel="canonical"/g) || []).length, 1);
  assert.match(head(h), /<link rel="canonical" href="https:\/\/sparkfare\.com\/">/);
});
test('the homepage SEO head is complete and consistent (canonical, description, Open Graph, Twitter, JSON-LD)', async () => {
  const h = await (await get(ALL)).text();
  assert.match(head(h), new RegExp('<title>' + HOME_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</title>'));
  assert.ok(HOME_DESCRIPTION.length >= 70 && HOME_DESCRIPTION.length <= 200);
  assert.equal(meta(h, 'name', 'description'), HOME_DESCRIPTION);
  assert.equal(meta(h, 'property', 'og:description'), HOME_DESCRIPTION); assert.equal(meta(h, 'name', 'twitter:description'), HOME_DESCRIPTION);
  assert.equal(meta(h, 'property', 'og:url'), 'https://sparkfare.com/'); assert.equal(meta(h, 'name', 'twitter:card'), 'summary_large_image');
  const ld = JSON.parse(head(h).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(ld['@graph'].map((x) => x['@type']), ['Organization', 'WebSite']);
  assert.ok(fs.existsSync('og-default.png'));
});
test('the homepage copy follows the site rules: no "book", no urgency, no prediction', () => {
  assert.doesNotMatch(HOME_TITLE + ' ' + HOME_DESCRIPTION, /\bbook|hurry|last chance|don't miss|predict|guarantee|best price|cheapest/i);
  assert.doesNotMatch(renderHomePage(START).slice(0, 4000), /name="robots"/);
});
test('/start stays noindex and /deals is the board; "/" never loses its asset fallback when the flag is off', async () => {
  const s = await get(ALL, '/start'); assert.equal(s.headers.get('X-Robots-Tag'), 'noindex');
  assert.match(await s.text(), /<meta name="robots" content="noindex">/);
  assert.equal((await get(ALL, '/deals')).status, 200);
  const hd = await get({}, '/', { method: 'HEAD' }); assert.equal(hd.status, 200);
});
test('renderHomePage changes only the head, the board link and the footer links; start.html itself is untouched', () => {
  assert.match(START, /<meta name="robots" content="noindex">/);
  const h = renderHomePage(START);
  assert.ok(h.length > START.length);
  assert.equal(h.replace(homeHead(), '').includes('See every deal'), true);
  assert.equal(renderHomePage('<p>x</p>'), '<p>x</p>');
});
test('a shared-trip link to the homepage goes to the board, which handles it', async () => {
  const r = await get(ALL, '/?join=t1'); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), 'https://sparkfare.com/deals?join=t1');
  assert.equal((await get({}, '/?join=t1')).status, 200);
});
test('wrangler.jsonc ships ENABLE_PLANNER_HOME true (D-195) and sends "/" through the Worker', () => {
  const raw = fs.readFileSync('wrangler.jsonc', 'utf8');
  assert.match(raw, /"ENABLE_PLANNER_HOME":\s*"true"/);
  assert.match(raw, /"run_worker_first"\s*:\s*\[[^\]]*"\/",/);
});
