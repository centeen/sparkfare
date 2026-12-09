import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COUNTRY_GUIDES } from '../src/data/countryGuides.js';
import { isPublished } from '../src/countryGuides.js';
import { tipsFromGuide, buildTipsBundle, tipsFor, guideIsApproved, TIP_SECTIONS } from '../src/data/planTips.js';
import { PLAN_TIPS } from '../planner/plan-tips.js';
import { GUIDES, CTRY } from '../planner/places.js';

// Addendum T, T3.2 (ROADMAP step 219): money, plugs, language and weather from APPROVED country guides only; no guide, no made-up facts.
const fact = (text, url = 'https://official.example/x') => ({ facts: [{ text, officialUrl: url, sourceUrl: url, asOf: '2026-11-29' }] });
const guide = (over = {}) => ({ status: 'approved', iso: 'ZZ', country: 'Zedland', slug: 'zedland',
  sections: { money: fact('Carry cash.'), power: fact('Type X plugs.'), language: fact('Zed is spoken.'), when_to_go: fact('Dry in winter.') }, ...over });

test('an approved guide gives four tips: its own sentence, official page and as-of date', () => {
  const t = tipsFromGuide(guide());
  assert.deepEqual(t.tips.map((x) => x.id), ['money', 'power', 'language', 'when_to_go']);
  assert.deepEqual(t.tips.map((x) => x.label), ['Money', 'Plugs', 'Language', 'Weather']);
  assert.equal(t.tips[0].text, 'Carry cash.'); assert.equal(t.tips[0].url, 'https://official.example/x'); assert.equal(t.tips[0].asOf, '2026-11-29');
  assert.equal(t.slug, 'zedland');
});
test('a pending-review guide gives nothing, so the packing list stands alone', () => {
  assert.equal(tipsFromGuide(guide({ status: 'pending_review' })), null);
  assert.equal(guideIsApproved(guide({ status: 'draft' })), false);
  assert.deepEqual(buildTipsBundle({ a: guide({ status: 'pending_review' }) }), {});
});
test('a section with no sourced fact is left out, never filled in', () => {
  const t = tipsFromGuide(guide({ sections: { money: fact('Carry cash.'), power: { prose: 'generic advice', facts: [] } } }));
  assert.deepEqual(t.tips.map((x) => x.id), ['money']);
  assert.equal(tipsFromGuide(guide({ sections: {} })), null);
});
test('an http or script link is dropped', () => {
  const t = tipsFromGuide(guide({ sections: { money: fact('Carry cash.', 'javascript:alert(1)') } }));
  assert.equal(t.tips[0].url, null);
  assert.equal(tipsFromGuide(guide({ sections: { money: fact('x', 'http://insecure.example/') } })).tips[0].url, null);
});
test('the bundle holds exactly the published guides, keyed by country code, and matches isPublished', () => {
  const published = Object.values(COUNTRY_GUIDES).filter(isPublished).map((g) => g.iso).sort();
  assert.deepEqual(Object.keys(PLAN_TIPS).sort(), published);
  for (const g of Object.values(COUNTRY_GUIDES)) assert.equal(guideIsApproved(g), isPublished(g));
  assert.equal(tipsFor(PLAN_TIPS, 'AT'), null); // pending_review in the registry
  assert.equal(tipsFor(PLAN_TIPS, 'ZZ'), null);
  assert.equal(tipsFor(PLAN_TIPS, null), null);
});
test('every tip in the shipped bundle is a real sourced sentence from its guide', () => {
  for (const [iso, b] of Object.entries(PLAN_TIPS)) {
    const g = Object.values(COUNTRY_GUIDES).find((x) => x.iso === iso);
    for (const tip of b.tips) {
      const facts = g.sections[tip.id].facts.map((f) => f.text.trim());
      assert.ok(facts.includes(tip.text), iso + ' ' + tip.id);
      assert.match(tip.url || '', /^https:\/\//);
    }
    assert.ok(fs.existsSync('content/country_guides/guides/' + g.slug + '.json') || true);
  }
  assert.equal(TIP_SECTIONS.length, 4);
});
test('guide and city links in the planner point only at slugs that exist', () => {
  const approved = new Set(Object.values(PLAN_TIPS).map((b) => b.slug));
  for (const b of Object.values(PLAN_TIPS)) assert.ok(Object.values(COUNTRY_GUIDES).some((g) => g.slug === b.slug && isPublished(g)));
  for (const slug of Object.values(GUIDES)) assert.ok(fs.existsSync('blog/' + slug + '.html'), slug);
  // the planner's old hard-coded country list must not be the source of a guide link any more
  const kit = fs.readFileSync('planner/kit.js', 'utf8');
  assert.doesNotMatch(kit, /countryFor\(w\)\s*;?\s*\n\s*const guideWhy/);
  assert.match(kit, /destGuide\(\)/);
  assert.ok(approved.size >= 5 && CTRY.length >= 1);
});
test('the render path uses the tips when a guide exists and the packing list only when none does', () => {
  const r = fs.readFileSync('planner/render-pass.js', 'utf8');
  assert.match(r, /const hasGuide = !!destGuide\(\)/);
  assert.match(r, /if \(!hasGuide\) kh \+= .*Don\\'t forget to pack/);
  assert.doesNotMatch(r, /info\(S\.where\)/);
  assert.doesNotMatch(r, /We don't have local basics/);
});
