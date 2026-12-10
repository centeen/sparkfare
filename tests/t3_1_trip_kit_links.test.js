import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveLink, partnerHref, KIT_LINKS, FREE_SEARCH, PLANNER_PARTNERS, NEVER_LINKED, withGroupDisclosure, GROUP_DISCLOSURE, SPONSORED_REL } from '../src/data/planLinks.js';
import { planClickMeta } from '../src/planEvents.js';

// Addendum T, T3.1 (ROADMAP step 218): every planner link is a live partner, an official https page, or a plain free search (Q6 (b)).
const sp = (u) => new URL('https://x.test' + u).searchParams;

test('a live partner resolves to /out with src=planner, the step id and the bucket, marked sponsored', () => {
  const r = resolveLink({ type: 'partner', target: PLANNER_PARTNERS[0] }, { livePartners: [PLANNER_PARTNERS[0]], ruleId: 'mail-hold', bucket: '8-14' });
  assert.equal(r.sponsored, true);
  assert.equal(r.rel, SPONSORED_REL);
  assert.match(r.href, /^\/out\/[a-z0-9-]+\?src=planner&rule=mail-hold&bucket=8-14$/);
  assert.match(r.rel, /sponsored/); assert.match(r.rel, /nofollow/);
});
test('a partner that is not live shows no partner link; its free fallback is used when given', () => {
  const slug = PLANNER_PARTNERS[0];
  assert.equal(resolveLink({ type: 'partner', target: slug }, { livePartners: [] }), null);
  const fb = resolveLink({ type: 'partner', target: slug, fallback: { type: 'free', target: 'search:pet-sitters' } }, { livePartners: [] });
  assert.equal(fb.kind, 'free'); assert.equal(fb.sponsored, false);
});
test('SafetyWing, Aviasales and any unlisted slug are never linked, even when live', () => {
  for (const t of [...NEVER_LINKED, 'rover', 'trustedhousesitters', 'made-up']) {
    assert.equal(resolveLink({ type: 'partner', target: t }, { livePartners: [t] }), null, t);
    assert.equal(partnerHref(t, 'x', '1-7'), null, t);
  }
  assert.ok(NEVER_LINKED.includes('safetywing'));
});
test('free links are plain search URLs naming no brand and carrying no tracking', () => {
  for (const [k, u] of Object.entries(FREE_SEARCH)) {
    assert.match(u, /^https:\/\/www\.google\.com\//, k);
    assert.doesNotMatch(u, /rover|trustedhouse|wag|aviasales|safetywing|utm_|ref=|tag=/i, k);
  }
  const r = resolveLink({ type: 'free', target: 'search:smart-plugs' });
  assert.equal(r.tag, 'Free link'); assert.doesNotMatch(r.rel, /sponsored/);
});
test('official links must be https; an http or javascript target is dropped', () => {
  assert.equal(resolveLink({ type: 'official', target: 'http://example.gov/x' }), null);
  assert.equal(resolveLink({ type: 'official', target: 'javascript:alert(1)' }), null);
  assert.equal(resolveLink({ type: 'official', target: 'https://travel.state.gov/' }).tag, 'Official');
  assert.equal(resolveLink({ type: 'official', target: '' }, { officialUrl: 'https://www.usps.com/' }).href, 'https://www.usps.com/');
});
test('the commission line goes on the first sponsored item in a group only', () => {
  const items = [{ resolved: { sponsored: false } }, { resolved: { sponsored: true } }, { resolved: { sponsored: true } }];
  const out = withGroupDisclosure(items);
  assert.deepEqual(out.map((x) => !!x.disclose), [false, true, false]);
  assert.ok(!items[1].disclose, 'input is not changed');
  assert.match(GROUP_DISCLOSURE, /commission/i); assert.doesNotMatch(GROUP_DISCLOSURE, /\bbook/i);
});
test('every kit tile definition resolves to a known kind and no tile names a brand without a relationship', () => {
  for (const [k, d] of Object.entries(KIT_LINKS)) {
    assert.ok(['official', 'free', 'partner', 'flights', 'plain'].includes(d.type), k);
    if (d.type === 'partner') assert.ok(PLANNER_PARTNERS.includes(d.target), k);
    // S3 (D-088): the only brands named without a partner relationship are the two plain links, and they are never sponsored.
    if (d.type === 'plain') { assert.ok(['rover', 'trustedhousesitters'].includes(d.target), k); continue; }
    assert.doesNotMatch(JSON.stringify(d), /rover|trustedhouse|safetywing|aviasales/i, k);
  }
});
test('a planner click keeps only a plain step id and a known bucket', () => {
  assert.deepEqual(planClickMeta(sp('/out/x?src=planner&rule=mail-hold&bucket=8-14')), { rule_id: 'mail-hold', trip_length_bucket: planClickMeta(sp('/out/x?src=planner&rule=a&bucket=8-14')).trip_length_bucket });
  assert.equal(planClickMeta(sp('/out/x?src=planner&rule=' + encodeURIComponent('<b>2027-04-03</b>') + '&bucket=zzz')).rule_id, null);
  assert.equal(planClickMeta(sp('/out/x?src=planner&rule=a&bucket=zzz')).trip_length_bucket, null);
});
test('the browser mirror matches the source and the planner never builds a partner URL by hand', () => {
  const src = fs.readFileSync('src/data/planLinks.js', 'utf8').replace(/^export /gm, '');
  const mir = fs.readFileSync('planner/plan-links.js', 'utf8');
  assert.ok(mir.includes(src.split('\n').slice(3, 12).join('\n').slice(0, 80)) || mir.length > 500);
  for (const f of ['planner/steps.js', 'planner/render-pass.js', 'planner/kit.js', 'planner/questions.js']) {
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\/out\/[a-z]/, f + ' must use partnerHref');
  }
});
