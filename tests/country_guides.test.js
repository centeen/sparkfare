// G179 Stage 1: country guide data model, lint rules, renderer, route and flag. The fixture is a fictional country, not content.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lintGuide, lintAll, nearDuplicates, sentenceSupport, unsupportedClaims } from '../scripts/country-guide-lint.mjs';
import { renderGuideHtml, omittedLine, handleCountryGuide, guideSlugFromPath, staleFacts, SECTION_IDS, guidePath } from '../src/countryGuides.js';
import { COUNTRY_GUIDES } from '../src/data/countryGuides.js';
import worker from '../src/index.js';

const base = JSON.parse(fs.readFileSync(new URL('./fixtures/country_guide_sample.json', import.meta.url)));
const clone = () => structuredClone(base);
const msgs = (g) => lintGuide(g).map((e) => `${e.where}: ${e.msg}`);

const bad = (name, mutate, expect) => test(`lint rejects: ${name}`, () => {
  const g = clone(); mutate(g);
  assert.ok(msgs(g).some((m) => expect.test(m)), JSON.stringify(msgs(g)));
});

test('the fixture passes every rule', () => assert.deepEqual(msgs(base), []));
test('every guide in the registry passes lint, with no near-duplicates', () => {
  assert.ok(Object.keys(COUNTRY_GUIDES).length >= 1);
  assert.deepEqual(lintAll(COUNTRY_GUIDES), []);
});

// Publish with gaps: omissions must be named with a reason, core sections stay, and at least six sections remain.
test('the five pilot guides are all in the registry with their omissions named', () => {
  const approved = Object.entries(COUNTRY_GUIDES).filter(([, g]) => g.status === 'approved').map(([k]) => k).sort();
  assert.deepEqual(approved, ['aruba', 'bahamas', 'colombia', 'costa-rica', 'dominican-republic', 'france', 'greece', 'italy', 'japan', 'united-kingdom']);
  assert.deepEqual(Object.keys(COUNTRY_GUIDES.italy.omitted).sort(), ['language', 'power', 'when_to_go']);
  assert.deepEqual(Object.keys(COUNTRY_GUIDES.colombia.omitted).sort(), ['phone_data', 'power', 'tipping']);
  assert.deepEqual(Object.keys(COUNTRY_GUIDES.france.omitted), ['language']);
});
test('all guides together have no near-duplicate sections', () => assert.deepEqual(nearDuplicates(COUNTRY_GUIDES), []));
bad('a section left out without being listed as omitted', (g) => { delete g.sections.power; }, /power: missing and not listed/);
bad('an omission with no reason', (g) => { delete g.sections.power; g.omitted = { power: '  ' }; }, /reason is required/);
bad('a section listed as omitted that exists', (g) => { g.omitted = { power: 'x' }; }, /listed as omitted but the section exists/);
bad('omitting a core section', (g) => { delete g.sections.health; g.omitted = { health: 'x' }; }, /core section missing|not an omittable/);
bad('fewer than six sections', (g) => { g.omitted = {}; for (const id of ['money', 'phone_data', 'power', 'language', 'tipping', 'airport_to_city']) { delete g.sections[id]; g.omitted[id] = 'no source'; } }, /at least 6 sections/);
test('a guide with named omissions passes lint and renders only the sections it has', () => {
  const g = clone(); delete g.sections.power; delete g.sections.tipping; g.omitted = { power: 'no approved source found', tipping: 'no approved source found' };
  assert.deepEqual(msgs(g), []);
  const html = renderGuideHtml({ ...g, slug: 'examplia' });
  assert.ok(!html.includes('id="power"') && !html.includes('id="tipping"') && html.includes('id="entry"'));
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

bad('a core section missing', (g) => { delete g.sections.entry; }, /entry: core section missing/);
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
test('wrangler.jsonc turns the flag on for the approved pilot (D-172)', () => {
  assert.match(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"ENABLE_COUNTRY_GUIDES": "true"/);
});
test('D-172: the guides are in the route sitemap only while the flag is on, as indexable pages', async () => {
  const { guideSitemapUrls } = await import('../src/countryGuides.js');
  assert.deepEqual(guideSitemapUrls({ ENABLE_COUNTRY_GUIDES: 'false' }, COUNTRY_GUIDES), []);
  assert.deepEqual(guideSitemapUrls({}, COUNTRY_GUIDES), []);
  const urls = guideSitemapUrls({ ENABLE_COUNTRY_GUIDES: 'true' }, COUNTRY_GUIDES);
  const approvedSlugs = Object.entries(COUNTRY_GUIDES).filter(([, g]) => g.status === 'approved').map(([k]) => k);
  assert.equal(urls.length, approvedSlugs.length);
  assert.ok(urls.includes('https://sparkfare.com/blog/japan-travel-guide'));
  const env = { ENABLE_COUNTRY_GUIDES: 'true', ASSETS: { fetch: async () => new Response('{}') } };
  const res = await worker.fetch(new Request('https://sparkfare.com/sitemap-routes.xml'), env, { waitUntil() {} });
  const xml = await res.text();
  for (const slug of approvedSlugs) assert.ok(xml.includes(`/blog/${slug}-travel-guide</loc>`), slug);
  const off = await (await worker.fetch(new Request('https://sparkfare.com/sitemap-routes.xml'), { ...env, ENABLE_COUNTRY_GUIDES: 'false' }, { waitUntil() {} })).text();
  assert.ok(!off.includes('-travel-guide'));
});
test('a served guide page is indexable (no noindex, canonical to itself)', async () => {
  const res = handleCountryGuide('/blog/japan-travel-guide', { ENABLE_COUNTRY_GUIDES: 'true' }, { guides: COUNTRY_GUIDES });
  const html = await res.text();
  assert.ok(!/noindex/i.test(html) && !/noindex/i.test(res.headers.get('x-robots-tag') || ''));
  assert.match(html, /rel="canonical" href="https:\/\/sparkfare\.com\/blog\/japan-travel-guide"/);
});
test('B2a: no France.fr article written for British readers backs any guide fact', () => {
  assert.ok(!JSON.stringify(COUNTRY_GUIDES.france).includes('transport-getting-around-france'));
  assert.equal(COUNTRY_GUIDES.france.sections.getting_around.facts.length, 1);
});

test('stale facts: older than 180 days or a bad date are listed, newer are not', () => {
  const g = clone(); g.sections.money.facts[0].asOf = '2026-04-01'; g.sections.power.facts[0].asOf = 'garbage';
  const out = staleFacts({ examplia: g }, '2026-11-29');
  assert.deepEqual(out.map((x) => x.section).sort(), ['money', 'power']);
  assert.equal(out.find((x) => x.section === 'money').ageDays, 242);
});

// Hub conditions of 2026-11-29 (A2, A3, A4, B2, B3, C1).
const pool = (g) => Object.values(g.sections).flatMap((x) => x.facts.map((f) => f.text)).join(' ');
test('A2: lines that add a claim their fact does not carry are rejected, instructions and supported lines pass', () => {
  const g = clone();
  const set = (id, t) => { g.sections[id].prose = t; return msgs(g).filter((m) => m.startsWith(id + '.prose')); };
  assert.ok(set('tipping', 'Tipping there is loose and optional.').length, 'the Hub\'s own example');
  assert.ok(set('language', 'English is what you will mostly hear.').length);
  assert.ok(set('phone_data', 'SIM cards are easy to find after you land.').length);
  assert.deepEqual(set('tipping', 'Service is usually included in restaurant bills.'), []);
  assert.deepEqual(set('power', 'Check each device before plugging it in.'), []);
});
test('A2: a humanizer rewrite that adds a claim to the intro is caught', () => {
  const g = clone(); g.intro = 'Examplia is famous for its warm hospitality.';
  assert.ok(unsupportedClaims(g).some((u) => u.where === 'intro'));
  assert.ok(!sentenceSupport('Examplia uses the example unit.', pool(base)).instruction === false || sentenceSupport('Examplia uses the example unit.', pool(base)).ok);
});
test('A2: "U.S." does not split a sentence', () => {
  const g = clone(); g.sections.getting_around.prose = 'Check whether a U.S. license needs an International Driving Permit.';
  assert.deepEqual(msgs(g).filter((m) => m.startsWith('getting_around.prose')), []);
});
bad('A3: a vaccine named in a fact', (g) => { g.sections.health.facts[0].text = 'CDC recommends hepatitis A vaccination.'; }, /names a vaccine/);
bad('A3: a disease named in prose', (g) => { g.sections.entry.prose = 'Check measles rules.'; }, /names a vaccine/);
test('A3: every registry guide uses the CDC pointer line and names no vaccine', () => {
  for (const [slug, g] of Object.entries(COUNTRY_GUIDES)) {
    assert.equal(g.sections.health.facts.length, 1, slug);
    assert.match(g.sections.health.facts[0].text, /^Check the CDC's .+ page for vaccines and health notices before you go\.$/, slug);
    assert.match(g.sections.health.facts[0].officialUrl, /^https:\/\/wwwnc\.cdc\.gov\/travel\/destinations\//, slug);
    assert.ok(!/hepatitis|measles|yellow fever|encephalitis|chikungunya|dengue|polio/i.test(JSON.stringify(g)), slug);
  }
});
test('A4: the passport line shows its checked date, the page date and "recommended" where the source says so', () => {
  const it = renderGuideHtml({ ...COUNTRY_GUIDES.italy, slug: 'italy' });
  assert.match(it, /The page recommends 6 months of validity\./);
  assert.match(it, /checked 2026-10-16/);
  assert.match(it, /page updated August 11, 2025/);
  const jp = renderGuideHtml({ ...COUNTRY_GUIDES.japan, slug: 'japan' });
  assert.ok(!/recommends/.test(jp.split('id="money"')[0]), 'Japan has no recommended validity');
});
test('B1: State Department lines are pointers and describe no page contents', () => {
  for (const [slug, g] of Object.entries(COUNTRY_GUIDES)) for (const id of ['entry', 'safety']) {
    assert.match(g.sections[id].facts[0].text, /^(See|Check|Start from) the State Department/i, `${slug} ${id}`);
    assert.ok(!/\b(lists|shows|links to|has a)\b/i.test(g.sections[id].facts[0].text), `${slug} ${id}`);
  }
});
test('B2: a fact shows the source\'s own date when it has one', () => {
  const fr = renderGuideHtml({ ...COUNTRY_GUIDES.france, slug: 'france' });
  assert.match(fr, /source dated 2012-03-22/);
  assert.match(fr, /source dated 2019-03-06/);
  assert.match(renderGuideHtml({ ...COUNTRY_GUIDES.japan, slug: 'japan' }), /source dated 2026-08-25/);
});
bad('B2: a malformed source date', (g) => { g.sections.money.facts[0].sourceDate = 'March 2019'; }, /sourceDate must be/);
test('B3: the page names the topics it does not cover yet', () => {
  assert.equal(omittedLine(COUNTRY_GUIDES.france), 'This guide does not cover language yet.');
  assert.equal(omittedLine(COUNTRY_GUIDES.italy), 'This guide does not cover power plugs, language and when to go yet.');
  assert.equal(omittedLine(COUNTRY_GUIDES.colombia), 'This guide does not cover phone and data, power plugs and tipping yet.');
  assert.equal(omittedLine(COUNTRY_GUIDES.japan), '');
  assert.match(renderGuideHtml({ ...COUNTRY_GUIDES.italy, slug: 'italy' }), /This guide does not cover power plugs, language and when to go yet\./);
  assert.ok(!/does not cover/.test(renderGuideHtml({ ...COUNTRY_GUIDES.japan, slug: 'japan' })));
});
test('C1: no "still" in the Japan intro, and no tipping "loose and optional" claim anywhere', () => {
  assert.ok(!/\bstill\b/i.test(COUNTRY_GUIDES.japan.intro));
  assert.ok(!/loose and optional/i.test(JSON.stringify(COUNTRY_GUIDES)));
});

import { factDiff } from '../scripts/country-guide-factdiff.mjs';
test('fact-diff: a prose-only rewrite that stays inside its facts passes', () => {
  const after = clone(); after.sections.tipping.prose = 'Service is included in restaurant bills.'; after.intro = 'Examplia has the example unit and standard voltage.';
  assert.deepEqual(factDiff(base, after), []);
});
test('fact-diff: a changed fact, link, date or omission is flagged', () => {
  for (const mutate of [(g) => { g.sections.money.facts[0].text += ' x'; }, (g) => { g.sections.money.facts[0].officialUrl = 'https://www.aaa.com/other'; }, (g) => { g.sections.money.facts[0].asOf = '2026-01-01'; }, (g) => { g.omitted = { power: 'x' }; }, (g) => { g.checkedAt = '2026-12-31'; }]) {
    const after = clone(); mutate(after);
    assert.ok(factDiff(base, after).some((p) => p.kind === 'changed'));
  }
});
test('fact-diff: a sentence with no matching fact is flagged', () => {
  const after = clone(); after.sections.tipping.prose = 'Tipping there is loose and optional.';
  assert.ok(factDiff(base, after).some((p) => p.kind === 'unsupported' && p.where === 'tipping.prose'));
});
test('fact-diff CLI exits 0 on identical files and 1 on a rewrite that adds a claim', async () => {
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os'); const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fd-'));
  const a = path.join(dir, 'a.json'); const b = path.join(dir, 'b.json');
  fs.writeFileSync(a, JSON.stringify(base)); fs.writeFileSync(b, JSON.stringify(base));
  const script = new URL('../scripts/country-guide-factdiff.mjs', import.meta.url).pathname;
  assert.equal(spawnSync('node', [script, a, b]).status, 0);
  const bad = clone(); bad.intro = 'Examplia is famous for its hospitality.'; fs.writeFileSync(b, JSON.stringify(bad));
  assert.equal(spawnSync('node', [script, a, b]).status, 1);
});

test('D-172: only approved guides are served and listed; a pending_review guide is dark', async () => {
  const env = { ENABLE_COUNTRY_GUIDES: 'true' };
  const { guideSitemapUrls } = await import('../src/countryGuides.js');
  const guides = { ...COUNTRY_GUIDES, examplia: { ...base, status: 'pending_review' } };
  assert.equal(handleCountryGuide('/blog/examplia-travel-guide', env, { guides }), null);
  assert.ok(!guideSitemapUrls(env, guides).some((u) => u.includes('examplia')));
  const approved = Object.values(COUNTRY_GUIDES).filter((g) => g.status === 'approved').length;
  assert.equal(guideSitemapUrls(env, guides).length, approved);
});
bad('a guide without a valid status', (g) => { g.status = 'draft'; }, /status/);

import { classifyQuote, toRuleEntry, parseCsv } from '../scripts/passport-record-from-quote.mjs';
import { PASSPORT_RULES } from '../src/data/leaveByRules.js';
test('passport classifier agrees with every record already in PASSPORT_RULES', () => {
  assert.ok(PASSPORT_RULES.length >= 34);
  for (const r of PASSPORT_RULES) {
    const c = classifyQuote(r.quote);
    assert.deepEqual({ kind: c.kind, months: c.months ?? null, days: c.days ?? null, rec: c.recommendMonths ?? null },
      { kind: r.kind, months: r.months ?? null, days: r.days ?? null, rec: r.recommendMonths ?? null }, r.country);
  }
});
test('passport classifier: unknown wording becomes "check" and a held record, never a guess', () => {
  assert.equal(classifyQuote('Your passport should be in good condition.').kind, 'check');
  assert.match(toRuleEntry({ iso: 'XX', page_date: 'June 1, 2026', quote: 'Bring a passport.' }, '2026-11-30'), /status: 'held'/);
  assert.match(toRuleEntry({ iso: 'XX', page_date: 'June 1, 2026', quote: 'Must have 3 months validity beyond your date of departure.' }, '2026-11-30'), /kind: 'departure', months: 3.*status: 'active'/);
});
test('passport input sheet: lists exactly the guide countries that have no record, blank and ready to fill', () => {
  const rows = parseCsv(fs.readFileSync(new URL('../content/country_guides/passport_records_input.csv', import.meta.url), 'utf8'));
  const have = new Set(PASSPORT_RULES.map((r) => r.country));
  const top = JSON.parse(fs.readFileSync(new URL('../content/country_guides/top50.json', import.meta.url)));
  const want = new Set([...top.countries.map((c) => c.iso), 'MX', 'CA'].filter((i) => !have.has(i)));
  assert.deepEqual(new Set(rows.map((r) => r.iso)), want);
  assert.equal(rows.length, 30);
  assert.ok(rows.every((r) => !r.quote && !r.page_date), 'the sheet ships blank: nothing is invented');
});
