// S3 (D-088): Rover and TrustedHousesitters are plain, unpaid /out/ links with the vetting and commission lines under them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { resolveLink, UNPAID_LINKS, BRAND_LINKS, KIT_LINKS, SITTER_NOTE, LANE_NOTE } from '../src/data/planLinks.js';
import { kit, kitLink } from '../planner/kit.js';
import { linkHTML, linkBtn } from '../planner/steps.js';
import { resetState, S } from '../planner/state.js';

const out = (slug, env = {}) => worker.fetch(new Request('https://sparkfare.com/out/' + slug + '?src=planner&rule=pet-sitter-find&bucket=8-14'), env, { waitUntil() {} });

test('/out/ sends to the plain brand address: no affiliate tag, sub id or traveler data', async () => {
  for (const [slug, url] of Object.entries(UNPAID_LINKS)) {
    const r = await out(slug);
    assert.equal(r.status, 302, slug);
    assert.equal(r.headers.get('location'), url);
    assert.match(url, /^https:\/\/www\.(rover|trustedhousesitters)\.com\/\?utm_source=sparkfare$/);
  }
  assert.equal((await out('constructor')).status, 404);
});

test('a pending partner row does not block the unpaid link, and a live one would win', async () => {
  const db = (row) => ({ prepare: () => ({ bind: () => ({ first: async () => row, run: async () => ({}) }), run: async () => ({}) }) });
  assert.equal((await out('rover', { DB: db({ slug: 'rover', status: 'pending', url_template: 'x' }) })).headers.get('location'), UNPAID_LINKS.rover);
  assert.equal((await out('rover', { DB: db({ slug: 'rover', status: 'live', url_template: 'https://example.com/aff' }) })).headers.get('location'), 'https://example.com/aff');
});

test('sitter searches resolve to named, unsponsored brand links; other free searches are unchanged', () => {
  for (const t of Object.keys(BRAND_LINKS)) {
    const r = resolveLink({ type: 'free', target: t }, { ruleId: 'x', bucket: '8-14' });
    assert.equal(r.kind, 'brand');
    assert.equal(r.sponsored, false);
    assert.equal(r.rel, 'nofollow noopener noreferrer');
    assert.match(r.href, /^\/out\/(rover|trustedhousesitters)\?src=planner&rule=x&bucket=8-14$/);
  }
  assert.match(resolveLink(KIT_LINKS.housecheck).href, /google\.com\/maps/);
});

test('the approved strings, with the vetting and commission lines directly under each link', () => {
  resetState();
  Object.assign(S, { where: 'Lisbon', abroad: true, nights: 8, mode: 'plane', w: { pet: true, house: true }, ch: { pet: 'paid', house: 'paid' } });
  for (const html of [linkHTML(['Find a sitter', 'f', 'search:pet-sitters'], { id: 'pet-sitter-find' }), linkBtn(['House-sitters near you', 'f', 'search:house-sitters'], 'house')]) {
    assert.match(html, /<\/a><p class="tiny brandn">/);
    assert.ok(html.includes("Sparkfare doesn&#39;t vet sitters. Choose someone you trust.") || html.includes(SITTER_NOTE));
    assert.ok(html.includes(LANE_NOTE));
    assert.doesNotMatch(html, /Free link|recommended|trusted pet/i);
  }
  S.ch = {};
  const tiles = kit()['At home'];
  assert.deepEqual(tiles.filter((x) => kitLink(x)?.kind === 'brand').map((x) => x.t), [
    'Hire a local pet sitter on Rover',
    'Swap a free stay for pet care on TrustedHousesitters',
    'Swap a free stay for a house sitter on TrustedHousesitters',
  ]);
  assert.ok(tiles.some((x) => x.key === 'housecheck'), 'the Google Maps house check stays');
});
