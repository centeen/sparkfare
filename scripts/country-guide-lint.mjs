#!/usr/bin/env node
// Country guide lint (G179, D-170). Every rule from the handoff that a machine can check. Runs in tests on every guide in the registry and on
// the fixture; the CLI (node scripts/country-guide-lint.mjs) lints the registry and exits 1 on any error. A guide that fails is not publishable.
import { scanText, loadAllowlist } from './check-referral-copy.js';
import { SECTION_IDS } from '../src/countryGuides.js';
import { isInsurancePartner } from '../src/meters.js';

export const US_OFFICIAL_DOMAINS = ['travel.state.gov', 'state.gov', 'cdc.gov', 'aaa.com', 'aata.com', 'usps.com'];
// Publish with gaps (owner decision, 2026-11-29): a guide may leave sections out, but only the ones it names in `omitted` with a reason,
// and it always keeps the three core sections (each ties to an official page) and at least MIN_SECTIONS in all.
const CORE = ['entry', 'safety', 'health'];
const MIN_SECTIONS = 6;
const ONE_LINE = ['entry', 'safety', 'health']; // plain line plus an official link, nothing more

const HOOK_BAN = /\d|[$€£%]|\b(cheap|cheaper|cheapest|price|prices|priced|cost|costs|fare|fares|deal|deals|best|better|worse|more than|less than|than|versus|vs|now|today|tonight|soon|season|summer|winter|spring|autumn|fall|month|week|year|when|always|never|ever|finally|latest|new)\b/i;
const PRICE_CLAIM = /[$€£]|\b(cheap|cheaper|cheapest|expensive|price|prices|priced|cost|costs|fare|fares|deal|deals|save|saved|saving|savings|discount|bargain|affordable|budget)\b/i;
const ITINERARY = /\b(day \d+|itinerary|itineraries|bundle|bundles|package deal)\b/i;
const NOT_ENGLISH = /[^\u0000-ɏ‐-‧ ←-⇿]/;
const ADVICE = /\b(you (?:must|should|need to) (?:apply|get|obtain)|apply for (?:a|an|your) (?:visa|residency|permit)|tax (?:advice|return)|immigration lawyer|legal advice|medical advice)\b/i;

// Hub condition A2 (2026-11-29): a prose line may not carry a claim its facts do not. A sentence passes if it is an instruction, or if at least
// 60% of its content words appear in the section's facts (the intro is checked against every fact in the guide). Humanizer edits that add a
// claim therefore fail lint. Heuristic, so a miss is fixed by rewording the line to what the fact says.
const STOP = new Set('the a an and or but of to in on at for from with by is are was were be been it its it\'s this that these those you your yours we our they their there here then than so if as not no yes do does did have has had can could will would should may might must also just only more most very too into onto about over under out up down off any all some such each both either neither before after when while which who whom what how why where'.split(' '));
const INSTRUCT = /^(check|read|look|see|start|bring|pack|carry|choose|pick|learn|plan|make sure|be sure|ask|talk|consider|keep|use|stamp|arrange|expect)\b/i;
const stem = (w) => w.replace(/[^a-z0-9]/g, '').slice(0, 5);
const contentWords = (t) => String(t).toLowerCase().split(/\s+/).map((w) => w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')).filter((w) => w.length >= 3 && !STOP.has(w)).map(stem).filter(Boolean);
export function sentenceSupport(sentence, factText) {
  if (INSTRUCT.test(sentence.trim())) return { ok: true, instruction: true, ratio: 1 };
  const have = new Set(contentWords(factText));
  const need = contentWords(sentence);
  if (!need.length) return { ok: true, ratio: 1 };
  const hit = need.filter((w) => have.has(w)).length;
  return { ok: hit / need.length >= 0.6, ratio: Number((hit / need.length).toFixed(2)), missing: need.filter((w) => !have.has(w)) };
}
export function unsupportedClaims(g) {
  const out = [];
  const factsOf = (ids) => ids.flatMap((id) => (g.sections?.[id]?.facts || []).map((f) => f.text)).join(' ');
  const all = factsOf(SECTION_IDS);
  const check = (where, text, pool) => { for (const sn of sentences(text)) { const r = sentenceSupport(sn, pool); if (!r.ok) out.push({ where, sentence: sn, ratio: r.ratio, missing: r.missing }); } };
  check('intro', g.intro, all);
  for (const id of SECTION_IDS) if (g.sections?.[id]?.prose) check(`${id}.prose`, g.sections[id].prose, factsOf([id]));
  return out;
}

const VACCINE = /\b(hepatitis|measles|yellow fever|encephalitis|chikungunya|polio|typhoid|rabies|malaria|dengue|covid|mmr|tdap)\b/i;
// "U.S." is not a sentence end.
const sentences = (t) => String(t || '').replace(/U\.S\./g, 'US').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return null; } };
const hostOk = (host, domains) => !!host && domains.some((d) => host === d || host.endsWith('.' + d));

export function guideTexts(g) {
  const out = [{ where: 'intro', text: g.intro || '' }, { where: 'description', text: g.description || '' }];
  for (const id of SECTION_IDS) {
    const s = g.sections?.[id];
    if (!s) continue;
    out.push({ where: `${id}.prose`, text: s.prose || '' });
    if (s.partnerLine) out.push({ where: `${id}.partnerLine`, text: s.partnerLine });
    (s.facts || []).forEach((f, i) => out.push({ where: `${id}.facts[${i}]`, text: f.text || '' }));
  }
  return out.filter((t) => t.text);
}

export function lintGuide(g, { allowlist = loadAllowlist(), livePartnerSlugs = null } = {}) {
  const errors = [];
  const err = (where, msg) => errors.push({ where, msg });
  if (!g || typeof g !== 'object') return [{ where: 'guide', msg: 'not an object' }];
  for (const k of ['iso', 'country', 'slug', 'intro', 'checkedAt']) if (!g[k]) err(k, 'missing');
  if (!['approved', 'pending_review'].includes(g.status)) err('status', 'must be "approved" or "pending_review"');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug || '')) err('slug', 'must be lowercase letters, digits, hyphens');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(g.checkedAt || '')) err('checkedAt', 'must be YYYY-MM-DD ("Facts checked" line)');
  const domains = [...US_OFFICIAL_DOMAINS, ...(g.officialDomains || [])];
  let maxAsOf = '';
  for (const id of CORE) if (!g.sections?.[id]) err(`sections.${id}`, 'core section missing');
  for (const id of SECTION_IDS) {
    if (!g.sections?.[id] && !CORE.includes(id) && !g.omitted?.[id]) err(`sections.${id}`, 'missing and not listed in omitted with a reason');
    if (g.sections?.[id] && g.omitted?.[id]) err(`omitted.${id}`, 'listed as omitted but the section exists');
  }
  for (const [id, why] of Object.entries(g.omitted || {})) {
    if (!SECTION_IDS.includes(id) || CORE.includes(id)) err(`omitted.${id}`, 'not an omittable section');
    else if (!String(why || '').trim()) err(`omitted.${id}`, 'a reason is required');
  }
  if (Object.keys(g.sections || {}).length < MIN_SECTIONS) err('sections', `a guide needs at least ${MIN_SECTIONS} sections`);
  for (const id of Object.keys(g.sections || {})) if (!SECTION_IDS.includes(id)) err(`sections.${id}`, 'unknown section');
  for (const id of SECTION_IDS) {
    const s = g.sections?.[id];
    if (!s) continue;
    const facts = s.facts || [];
    if (!facts.length) err(`${id}.facts`, 'a section needs at least one cited fact');
    facts.forEach((f, i) => {
      const w = `${id}.facts[${i}]`;
      if (!f.text) err(w, 'text missing');
      if (f.unverified) err(w, 'unverified: the official page was not opened; open it and remove the flag');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.asOf || '')) err(w, 'asOf must be YYYY-MM-DD'); else if (f.asOf > maxAsOf) maxAsOf = f.asOf;
      if (!f.sourceUrl || !/^https:\/\//.test(f.sourceUrl)) err(w, 'sourceUrl (cited source, https) required');
      if (f.officialUrl && !hostOk(hostOf(f.officialUrl), domains)) err(w, `officialUrl host ${hostOf(f.officialUrl)} not on the official-domain allowlist or the guide's officialDomains`);
      if (!f.officialUrl && !hostOk(hostOf(f.sourceUrl), domains)) err(w, 'no officialUrl and the cited source is not on the allowlist');
    });
    if (ONE_LINE.includes(id)) {
      if (sentences(s.prose).length > 1) err(`${id}.prose`, 'one plain line only; the rest belongs on the official page');
      if (facts.length > 1) err(`${id}.facts`, 'one fact plus its official link only');
    }
    if (s.partner) {
      if (isInsurancePartner(s.partner)) err(`${id}.partner`, 'insurance partners are blocked (ROADMAP step 19)');
      if (livePartnerSlugs && !livePartnerSlugs.includes(s.partner)) err(`${id}.partner`, `${s.partner} is not a live partner`);
      if (!s.partnerLine) err(`${id}.partnerLine`, 'a partner needs a plain line that follows the answer');
    }
  }
  if (g.sections?.entry?.facts?.some((f) => !hostOk(hostOf(f.officialUrl), ['travel.state.gov']))) err('entry', 'entry facts must link the State Department country page');
  if (g.sections?.safety?.facts?.some((f) => !hostOk(hostOf(f.officialUrl), ['travel.state.gov']))) err('safety', 'safety must link the State Department advisory');
  if (g.sections?.health?.facts?.some((f) => !hostOk(hostOf(f.officialUrl), ['cdc.gov']))) err('health', 'health must link the CDC destination page');
  if (g.sections?.getting_around && !g.sections.getting_around.facts?.some((f) => hostOk(hostOf(f.officialUrl), ['aaa.com', 'aata.com']))) err('getting_around', 'driving must link AAA or AATA (IDP)');
  if (maxAsOf && g.checkedAt && g.checkedAt < maxAsOf) err('checkedAt', `earlier than the newest fact (${maxAsOf})`);
  if (g.intro && HOOK_BAN.test(sentences(g.intro)[0] || '')) err('intro', 'hook rule: first sentence has a digit, currency, comparison, price or timing word');
  for (const { where, text } of guideTexts(g)) {
    if (PRICE_CLAIM.test(text)) err(where, 'price claim or price word');
    if (ITINERARY.test(text)) err(where, 'itinerary or bundle wording (T2, T3)');
    if (NOT_ENGLISH.test(text)) err(where, 'non-English characters (English only)');
    if (ADVICE.test(text)) err(where, 'visa, tax, health or legal advice beyond one line plus the official link');
    if (/\binsur(?:ance|er|ers|e)\b/i.test(text) && !sentences(text).every((s) => !/\binsur/i.test(s) || /\bask your\b/i.test(s))) err(where, 'insurance may only appear as "ask your insurer..."');
    const hits = scanText(text, 'guide.html', allowlist, '.html');
    for (const h of hits) err(where, `referral-copy rule ${h.id}: ${h.text}`);
    if (VACCINE.test(text)) err(where, 'names a vaccine or disease; use the CDC pointer line only (Hub A3)');
  }
  for (const u of unsupportedClaims(g)) err(u.where, `claim not carried by its fact: "${u.sentence}" (support ${u.ratio})`);
  for (const id of SECTION_IDS) for (const [i, f] of (g.sections?.[id]?.facts || []).entries()) if (f.sourceDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.sourceDate)) err(`${id}.facts[${i}]`, 'sourceDate must be YYYY-MM-DD');
  return errors;
}

// The shared AAA sentence is the same on every guide on purpose; it is not filler.
const isAaaFact = (f) => hostOk(hostOf(f?.officialUrl), ['aaa.com']);
const words = (t) => String(t).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
function shingles(t, n = 5) {
  const w = words(t); const set = new Set();
  for (let i = 0; i + n <= w.length; i++) set.add(w.slice(i, i + n).join(' '));
  return set;
}

// Pairs of guides whose same section reads alike (Jaccard of 5-word shingles) or that share a long identical sentence.
export function nearDuplicates(guides, { threshold = 0.4, minWords = 8 } = {}) {
  const slugs = Object.keys(guides); const out = [];
  for (let a = 0; a < slugs.length; a++) for (let b = a + 1; b < slugs.length; b++) {
    for (const id of SECTION_IDS) {
      if (ONE_LINE.includes(id)) continue; // templated by design: one plain line plus the official link
      const ta = [guides[slugs[a]].sections?.[id]?.prose, ...(guides[slugs[a]].sections?.[id]?.facts || []).filter((f) => !isAaaFact(f)).map((f) => f.text)].filter(Boolean).join(' ');
      const tb = [guides[slugs[b]].sections?.[id]?.prose, ...(guides[slugs[b]].sections?.[id]?.facts || []).filter((f) => !isAaaFact(f)).map((f) => f.text)].filter(Boolean).join(' ');
      if (!ta || !tb) continue;
      const A = shingles(ta); const B = shingles(tb);
      const inter = [...A].filter((x) => B.has(x)).length; const uni = new Set([...A, ...B]).size;
      const j = uni ? inter / uni : 0;
      const sa = new Set(sentences(ta).filter((s) => words(s).length >= minWords).map((s) => words(s).join(' ')));
      const sharedSentence = sentences(tb).some((s) => words(s).length >= minWords && sa.has(words(s).join(' ')));
      if (j >= threshold || sharedSentence) out.push({ a: slugs[a], b: slugs[b], section: id, similarity: Number(j.toFixed(2)), sharedSentence });
    }
  }
  return out;
}

export function lintAll(guides, opts) {
  const errors = [];
  for (const [slug, g] of Object.entries(guides)) for (const e of lintGuide({ ...g, slug: g.slug || slug }, opts)) errors.push({ slug, ...e });
  for (const d of nearDuplicates(guides)) errors.push({ slug: `${d.a} / ${d.b}`, where: d.section, msg: `near-duplicate section (similarity ${d.similarity}${d.sharedSentence ? ', shared sentence' : ''})` });
  return errors;
}

import { fileURLToPath } from 'node:url';
import path from 'node:path';
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { COUNTRY_GUIDES } = await import('../src/data/countryGuides.js');
  const errors = lintAll(COUNTRY_GUIDES);
  for (const e of errors) console.error(`${e.slug} ${e.where}: ${e.msg}`);
  console.log(`${Object.keys(COUNTRY_GUIDES).length} guides, ${errors.length} problems`);
  process.exit(errors.length ? 1 : 0);
}
