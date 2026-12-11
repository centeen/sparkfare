import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker, { dealsPageEnabled, dealsPageIndexable, renderDealsPage } from '../src/index.js';

// Addendum T, T4.2 (ROADMAP step 222, Q2a): the deal board also lives at /deals behind ENABLE_DEALS_PAGE; the homepage is unchanged.
const INDEX = fs.readFileSync('index.html', 'utf8');
const assets = { fetch: async (req) => { const p = new URL(req.url).pathname.replace(/^\/+/, ''); if (p === 'sparkfare_ranked_deals.json') return new Response(JSON.stringify({ deals: [], featured: [], priced_no_deal: [] }), { status: 200 }); return fs.existsSync(p) ? new Response(fs.readFileSync(p, 'utf8'), { status: 200 }) : new Response('nf', { status: 404 }); } };
const get = (env, p) => worker.fetch(new Request('https://sparkfare.com' + p), { ASSETS: assets, ...env }, { waitUntil() {} });
const canon = (h) => (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
const ogUrl = (h) => (h.match(/<meta property="og:url" content="([^"]+)"/) || [])[1];

test('only the exact string "true" turns /deals on; off it is 404', async () => {
  for (const v of [undefined, 'false', '1', 'TRUE']) { assert.equal(dealsPageEnabled({ ENABLE_DEALS_PAGE: v }), false); assert.equal((await get({ ENABLE_DEALS_PAGE: v }, '/deals')).status, 404); }
  assert.equal(dealsPageEnabled({ ENABLE_DEALS_PAGE: 'true' }), true);
});
test('on, /deals is the same board page and scripts as the homepage', async () => {
  const r = await get({ ENABLE_DEALS_PAGE: 'true' }, '/deals');
  assert.equal(r.status, 200);
  const h = await r.text();
  assert.equal(h.replace(/https:\/\/sparkfare\.com\/(deals)?(?=")/g, ''), INDEX.replace(/https:\/\/sparkfare\.com\/(?=")/g, ''), 'only the canonical and og:url differ');
  assert.match(h, /sparkfare_ranked_deals\.json/);
});
test('before the homepage flip /deals is noindex, canonical and og:url point at the homepage, and it is not in the sitemap', async () => {
  const env = { ENABLE_DEALS_PAGE: 'true' };
  const r = await get(env, '/deals'); const h = await r.text();
  assert.equal(r.headers.get('X-Robots-Tag'), 'noindex');
  assert.equal(canon(h), 'https://sparkfare.com/'); assert.equal(ogUrl(h), 'https://sparkfare.com/');
  assert.equal(dealsPageIndexable(env), false);
  const sm = await (await get(env, '/sitemap-routes.xml')).text();
  assert.doesNotMatch(sm, /sparkfare\.com\/deals</);
});
test('after the flip (ENABLE_PLANNER_HOME) /deals is indexable with its own canonical and is in the sitemap', async () => {
  const env = { ENABLE_DEALS_PAGE: 'true', ENABLE_PLANNER_HOME: 'true' };
  const r = await get(env, '/deals'); const h = await r.text();
  assert.equal(r.headers.get('X-Robots-Tag'), null);
  assert.equal(canon(h), 'https://sparkfare.com/deals'); assert.equal(ogUrl(h), 'https://sparkfare.com/deals');
  assert.match(await (await get(env, '/sitemap-routes.xml')).text(), /<loc>https:\/\/sparkfare\.com\/deals<\/loc>/);
  assert.equal(dealsPageIndexable({ ENABLE_PLANNER_HOME: 'true' }), false); // the home flag alone does nothing
});
test('renderDealsPage changes only the canonical and og:url, and the homepage file itself is untouched', () => {
  assert.equal(canon(renderDealsPage(INDEX, true)), 'https://sparkfare.com/deals');
  assert.equal(renderDealsPage('<p>x</p>', true), '<p>x</p>');
  assert.equal(canon(INDEX), 'https://sparkfare.com/'); assert.equal(ogUrl(INDEX), 'https://sparkfare.com/');
});
test('wrangler.jsonc ships the flag and routes /deals through the Worker', () => {
  const raw = fs.readFileSync('wrangler.jsonc', 'utf8');
  assert.match(raw, /"ENABLE_DEALS_PAGE":\s*"(true|false)"/); // "true" since the 2026-12-09 flip
  assert.match(raw, /"run_worker_first"\s*:\s*\[[^\]]*"\/deals"/);
  assert.match(raw, /"ENABLE_PLANNER_HOME":\s*"true"/); // flipped 2026-12-11 (D-195)
});
