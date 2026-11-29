// G179 Stage 1: country guide data model, lint rules, renderer, route and flag. The fixture is a fictional country, not content.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lintGuide, lintAll, nearDuplicates } from '../scripts/country-guide-lint.mjs';
import { renderGuideHtml, handleCountryGuide, guideSlugFromPath, staleFacts, SECTION_IDS, guidePath } from '../src/countryGuides.js';
import { COUNTRY_GUIDES } from '../src/data/countryGuides.js';
import worker from '../src/index.js';

const base = JSON.parse(fs.readFileSync(new URL('./fixtures/country_guide_sample.json', import.meta.url)));
const clone = () => structuredClone(base);
const msgs = (g) => lintGuide(g).map((e) => `${e.where}: ${e.msg}`);

test('the fixture passes every rule', () => assert.deepEqual(msgs(base), []));
test('every guide in the registry passes lint, with no near-duplicates', () => {
  assert.ok(Object.keys(COUNTRY_GUIDES).length >= 1);
  assert.deepEqual(lintAll(COUNTRY_GUIDES), []);
});

// Stage 2 pilot drafts. Each lists exactly the gaps still open, so a guide cannot be promoted into the registry until its gaps are filled,
// and filling one makes this test ask for the list to be updated.
const DRAFT_GAPS = {
  'united-kingdom': ['entry.facts[0]', 'safety.facts[0]'],
  france: ['sections.language', 'entry.facts[0]', 'safety.facts[0]'],
  italy: ['sections.power', 'sections.language', 'sections.when_to_go'],
  colombia: ['sections.phone_data', 'sections.power', 'sections.tipping'],
};
for (const [slug, gaps] of Object.entries(DRAFT_GAPS)) {
  test(`pilot draft ${slug}: open gaps are exactly the listed ones and nothing else fails`, () => {
    const g = JSON.parse(fs.readFileSync(new URL(`../content/country_guides/drafts/${slug}.json`, import.meta.url)));
    assert.deepEqual(lintGuide(g).map((e) => e.where).sort(), [...gaps].sort());
    assert.ok(!(slug in COUNTRY_GUIDES), 'a draft with gaps must not be in the registry');
  });
}
test('all five pilot guides together have no near-duplicate sections', () => {
  const all = { ...COUNTRY_GUIDES };
  for (const slug of Object.keys(DRAFT_GAPS)) all[slug] = JSON.parse(fs.readFileSync(new URL(`../content/country_guides/drafts/${slug}.json`, import.meta.url)));
  assert.equal(Object.keys(all).length, 5);
  assert.deepEqual(nearDuplicates(all), []);
});
test('Japan renders from the registry with its facts, its State Department link and the passport rule', async () => {
  const res = handleCountryGuide('/blog/japan-travel-guide', { ENABLE_COUNTRY_GUIDES: 'true' }, { guides: COUNTRY_GUIDES });
  const html = await res.text();
  assert.match(html, /Japan travel guide for U\.S\. travelers/);
  assert.match(html, /Valid for your whole stay\./);
  assert.match(html, /travel\.state\.gov\/en\/international-travel\/travel-advisories\/japan\.html/);
  assert.match(html, /wwwnc\.cdc\.gov\/travel\/destinations\/traveler\/none\/japan/);
  assert.match(html, /aaa\.com\/vacation\/idpf\.html/);
  assert.ok(!/may earn a commission/.test(html), 'no partner on this page, so no commission line');
});

const bad = (name, mutate, expect) => test(`lint rejects: ${name}`, () => {
  const g = clone(); mutate(g);
  assert.ok(msgs(g).some((m) => expect.test(m)), JSON.stringify(msgs(g)));
});
bad('a missing section', (g) => { delete g.sections.tipping; }, /tipping: missing/);
bad('a fact with no cited source', (g) => { g.sections.money.facts[0].sourceUrl = ''; }, /sourceUrl/);
bad('an official link off the allowlist', (g) => { g.sections.money.facts[0].officialUrl = 'https://blog.example.com/x'; }, /allowlist/);
bad('entry not linking the State Department', (g) => { g.sections.entry.facts[0].officialUrl = 'https://www.aaa.com/x'; }, /entry/);
bad('health not linking the CDC', (g) => { g.sections.health.facts[0].officialUrl = 'https://travel.state.gov/x'; }, /health/);
bad('driving without AAA or AATA', (g) => { g.sections.getting_around.facts[0].officialUrl = 'https://examplia.gov.example/d'; }, /AAA or AATA/);
bad('a hook with a digit', (g) => { g.intro = '3 things to know about Examplia.'; }, /hook rule/);
bad('a hook with a price word', (g) => { g.intro = 'Examplia is cheap and easy.'; }, /hook rule/);
bad('a hook with a timing word', (g) => { g.intro = 'Examplia is lovely in summer.'; }, /hook rule/);
bad('a price claim', (g) => { g.sections.money.prose = 'Meals cost little.'; }, /price/);
bad('a currency symbol', (g) => { g.sections.money.prose = 'Bring $20 notes.'; }, /price/);
bad('banned referral wording', (g) => { g.sections.power.prose = 'Book an adapter early.'; }, /referral-copy/);
bad('an itinerary', (g) => { g.sections.when_to_go.prose = 'Day 1 is the old town.'; }, /itinerary/);
bad('insurance outside "ask your insurer"', (g) => { g.sections.health.prose = 'Buy travel insurance.'; }, /insurance/);
bad('non-English text', (g) => { g.sections.language.prose = 'Привет всем.'; }, /English/);
bad('a long entry section', (g) => { g.sections.entry.prose = 'One line. A second line.'; }, /one plain line/);
bad('two facts in safety', (g) => { g.sections.safety.facts.push(structuredClone(g.sections.safety.facts[0])); }, /one fact/);
bad('an insurance partner', (g) => { g.sections.money.partner = 'safetywing'; g.sections.money.partnerLine = 'x'; }, /insurance partners/);
bad('a partner with no line', (g) => { g.sections.money.partner = 'wise'; }, /partnerLine/);
bad('a checked date older than a fact', (g) => { g.checkedAt = '2026-01-01'; }, /earlier than the newest fact/);
bad('a missing checked date', (g) => { delete g.checkedAt; }, /checkedAt/);
test('a partner that is not live is rejected when the live list is given', () => {
  const g = clone(); g.sections.money.partner = 'wise'; g.sections.money.partnerLine = 'For spending abroad:';
  assert.ok(lintGuide(g, { livePartnerSlugs: ['yesim'] }).some((e) => /not a live partner/.test(e.msg)));
});

test('near-duplicate sections across guides are flagged, distinct ones are not', () => {
  const a = clone(); const b = clone(); b.slug = 'other';
  assert.ok(nearDuplicates({ examplia: a, other: b }).length > 0);
  b.sections = Object.fromEntries(Object.entries(b.sections).map(([k, v]) => [k, { ...v, prose: `Unrelated words about ${k} here, entirely different from the first guide, with no overlap at all.`, facts: [{ ...v.facts[0], text: `A different ${k} fact with its own particular wording and nothing shared.` }] }]));
  assert.deepEqual(nearDuplicates({ examplia: a, other: b }), []);
});
test('a single shared long sentence is flagged', () => {
  const a = clone(); const b = clone(); b.slug = 'other';
  for (const id of SECTION_IDS) { b.sections[id].prose = `Nothing here matches ${id}.`; b.sections[id].facts[0].text = `Fact for ${id} differs.`; }
  b.sections.tipping.prose = a.sections.tipping.prose + ' Servers appreciate a small tip in cash at small places.';
  a.sections.tipping.prose = 'Servers appreciate a small tip in cash at small places.';
  assert.ok(nearDuplicates({ x: a, y: b }).some((d) => d.sharedSentence));
});

test('the page renders every section, the checked date and official links, escaped', () => {
  const g = clone(); g.sections.money.facts[0].text = 'A <script>alert(1)</script> fact.';
  const html = renderGuideHtml({ ...g, slug: 'examplia' });
  for (const id of SECTION_IDS) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /Facts checked 2026-11-20/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.equal((html.match(/<main id="main">/g) || []).length, 1);
  assert.ok(!html.includes('<script>alert(1)'));
  assert.match(html, /travel\.state\.gov/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /rel="canonical" href="https:\/\/sparkfare\.com\/blog\/examplia-travel-guide"/);
});
test('the commission line and a sponsored partner link appear only with a live partner, after the answer', () => {
  const g = clone(); g.sections.phone_data.partner = 'yesim'; g.sections.phone_data.partnerLine = 'A travel eSIM option:';
  const none = renderGuideHtml({ ...g, slug: 'examplia' });
  assert.ok(!none.includes('commission') && !none.includes('/out/yesim'));
  const html = renderGuideHtml({ ...g, slug: 'examplia' }, { livePartners: [{ slug: 'yesim', name: 'Yesim' }] });
  assert.match(html, /may earn a commission/);
  assert.match(html, /href="\/out\/yesim\?src=country-guide" rel="sponsored nofollow noopener"/);
  assert.ok(html.indexOf('Local SIM cards') < html.indexOf('/out/yesim'));
  assert.ok(html.indexOf('may earn a commission') < html.indexOf('/out/yesim'));
});
test('an insurance partner is never rendered even if listed', () => {
  const g = clone(); g.sections.money.partner = 'safetywing'; g.sections.money.partnerLine = 'x';
  assert.ok(!renderGuideHtml({ ...g, slug: 'examplia' }, { livePartners: [{ slug: 'safetywing', name: 'SafetyWing' }] }).includes('/out/safetywing'));
});

test('slug parsing', () => {
  assert.equal(guideSlugFromPath('/blog/japan-travel-guide'), 'japan');
  assert.equal(guideSlugFromPath('/blog/south-korea-travel-guide'), 'south-korea');
  assert.equal(guideSlugFromPath('/blog/japan'), null);
  assert.equal(guideSlugFromPath('/blog/../x-travel-guide'), null);
  assert.equal(guidePath('japan'), '/blog/japan-travel-guide');
});
test('the route is dark with the flag off and renders with it on', async () => {
  const guides = { examplia: base };
  assert.equal(handleCountryGuide('/blog/examplia-travel-guide', { ENABLE_COUNTRY_GUIDES: 'false' }, { guides }), null);
  assert.equal(handleCountryGuide('/blog/examplia-travel-guide', {}, { guides }), null);
  assert.equal(handleCountryGuide('/blog/nowhere-travel-guide', { ENABLE_COUNTRY_GUIDES: 'true' }, { guides }), null);
  const res = handleCountryGuide('/blog/examplia-travel-guide', { ENABLE_COUNTRY_GUIDES: 'true' }, { guides });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Examplia travel guide/);
});
test('the Worker answers 404 for an unknown guide path even with the flag on', async () => {
  const env = { ENABLE_COUNTRY_GUIDES: 'true', ASSETS: { fetch: async () => new Response('nf', { status: 404 }) } };
  const res = await worker.fetch(new Request('https://sparkfare.com/blog/nowhere-travel-guide'), env, { waitUntil() {} });
  assert.notEqual(res.status, 200);
});
test('wrangler.jsonc declares the flag as "false"', () => {
  assert.match(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"ENABLE_COUNTRY_GUIDES": "false"/);
});

test('stale facts: older than 180 days or a bad date are listed, newer are not', () => {
  const g = clone(); g.sections.money.facts[0].asOf = '2026-04-01'; g.sections.power.facts[0].asOf = 'garbage';
  const out = staleFacts({ examplia: g }, '2026-11-29');
  assert.deepEqual(out.map((x) => x.section).sort(), ['money', 'power']);
  assert.equal(out.find((x) => x.section === 'money').ageDays, 242);
});
