// Country guides (G179, D-170). Data model, renderer and route handler. No guide text lives in this file: every sentence comes from a
// guide's data (src/data/countryGuides.js), and every fact in it is {text, officialUrl, sourceUrl, asOf}. Behind ENABLE_COUNTRY_GUIDES
// ("false" until the Guard read passes). Rules the content must pass (copy, hook, links, near-duplicates) are checked by
// scripts/country-guide-lint.mjs, which runs in tests; this file only shapes and escapes.
import { SITE_NAV_HTML } from './siteHeader.js';
import { passportRuleFor, passportRequirementText } from './data/leaveByRules.js';
import { isInsurancePartner } from './meters.js';

// The common questions, in page order. `id` is the data key.
export const SECTIONS = [
  { id: 'entry', title: 'Entry and passport' },
  { id: 'money', title: 'Money and cards' },
  { id: 'phone_data', title: 'Phone and data' },
  { id: 'power', title: 'Power plugs' },
  { id: 'language', title: 'Language' },
  { id: 'tipping', title: 'Tipping' },
  { id: 'airport_to_city', title: 'Airport to city' },
  { id: 'getting_around', title: 'Getting around and driving' },
  { id: 'safety', title: 'Safety' },
  { id: 'health', title: 'Health' },
  { id: 'when_to_go', title: 'When to go' },
];

export const SECTION_IDS = SECTIONS.map((s) => s.id);
export const ENABLE_FLAG = 'ENABLE_COUNTRY_GUIDES';
export const STALE_DAYS = 180;
export const COMMISSION_LINE = 'Sparkfare may earn a commission if you buy through this link, at no extra cost to you.';

// A guide is served and listed in the sitemap only when its status is "approved" (the Hub's read plus the owner's go). New guides start as
// "pending_review": they are in the registry so they are linted and tested, but no visitor or crawler sees them.
export const APPROVED = 'approved';
export const PENDING = 'pending_review';
export const isPublished = (g) => g?.status === APPROVED;

export function countryGuidesEnabled(env) {
  return env?.[ENABLE_FLAG] === 'true';
}

export function guidePath(slug) {
  return `/blog/${slug}-travel-guide`;
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHttps(url) {
  return typeof url === 'string' && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null;
}

function factHtml(fact) {
  const official = safeHttps(fact.officialUrl);
  const cited = safeHttps(fact.sourceUrl);
  const links = [
    official ? `<a href="${esc(official)}" rel="noopener noreferrer">Official page</a>` : '',
    cited && cited !== official ? `<a href="${esc(cited)}" rel="noopener noreferrer">Source</a>` : '',
  ].filter(Boolean).join(' · ');
  const dated = fact.sourceDate ? `source dated ${esc(fact.sourceDate)}, ` : '';
  return `<li>${esc(fact.text)} <span class="meta">${links}${links ? ', ' : ''}${dated}checked ${esc(fact.asOf)}</span></li>`;
}

// The entry line comes from the same passport records the leave-by plan and the rule watcher use, so a rule that changes there changes here.
function entryRuleHtml(guide) {
  const rule = guide.iso ? passportRuleFor(guide.iso) : null;
  if (!rule || rule.status === 'held' || rule.kind === 'check') return '';
  const rec = rule.recommendMonths ? ` The page recommends ${esc(rule.recommendMonths)} months of validity.` : '';
  const pageDate = rule.pageDate ? ` (page updated ${esc(rule.pageDate)})` : '';
  return `<p class="rule">${esc(passportRequirementText(rule))}${rec} <span class="meta">From the State Department page${pageDate}, checked ${esc(rule.asOf)}.</span></p>`;
}

function partnerHtml(guide, sectionId, section, livePartners) {
  const slug = section.partner;
  if (!slug || isInsurancePartner(slug)) return '';
  const p = (livePartners || []).find((x) => x.slug === slug);
  if (!p) return '';
  const label = esc(p.name || slug);
  const href = `/out/${encodeURIComponent(slug)}?src=${encodeURIComponent('country-guide')}`;
  return `<p class="partner">${esc(section.partnerLine || '')} <a href="${href}" rel="sponsored nofollow noopener">${label}</a></p>`;
}

// "This guide does not cover X, Y and Z yet." Names the sections the guide leaves out (Hub condition B3). Empty when nothing is omitted.
export function omittedLine(guide) {
  const titles = SECTIONS.filter((x) => guide.omitted?.[x.id]).map((x) => x.title.toLowerCase());
  if (!titles.length) return '';
  const list = titles.length === 1 ? titles[0] : titles.slice(0, -1).join(', ') + ' and ' + titles[titles.length - 1];
  return `This guide does not cover ${list} yet.`;
}

export function renderGuideHtml(guide, { livePartners = [], cityGuides = {}, siteNav = SITE_NAV_HTML } = {}) {
  const name = esc(guide.country);
  const hasPartner = SECTIONS.some((s) => guide.sections?.[s.id]?.partner && partnerHtml(guide, s.id, guide.sections[s.id], livePartners));
  const body = SECTIONS.map((s) => {
    const sec = guide.sections?.[s.id];
    if (!sec) return '';
    const facts = (sec.facts || []).map(factHtml).join('\n');
    return `<section id="${s.id}">
  <h2>${esc(s.title)}</h2>
  ${s.id === 'entry' ? entryRuleHtml(guide) : ''}
  ${sec.prose ? `<p>${esc(sec.prose)}</p>` : ''}
  ${facts ? `<ul class="facts">\n${facts}\n</ul>` : ''}
  ${partnerHtml(guide, s.id, sec, livePartners)}
</section>`;
  }).filter(Boolean).join('\n');
  const cities = (guide.cityGuides || []).filter((c) => cityGuides[c]).map((c) => `<li><a href="/blog/${esc(c)}">${esc(cityGuides[c])}</a></li>`).join('');
  const title = `${guide.country} travel guide for U.S. travelers`;
  const canon = `https://sparkfare.com${guidePath(guide.slug)}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(guide.description || guide.intro || title)}">
<link rel="canonical" href="${esc(canon)}">
<link rel="icon" href="/favicon.png" sizes="any">
<link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
body{margin:0;font-family:var(--font-body);background:var(--sand);color:var(--text);line-height:1.6}
.wrap{max-width:760px;margin:0 auto;padding:48px 20px 80px}
.card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:28px}
h1{margin-top:0;font-size:2rem;letter-spacing:-0.03em}h2{font-size:1.25rem;margin-top:2em}
.card p,.card li{max-width:var(--measure)}.meta{font-size:.8125rem;color:var(--muted)}a{color:var(--sage)}
</style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<div class="wrap">
${siteNav}
<link rel="stylesheet" href="/brand/header.css">
<script src="/brand/header.js"></script>
<main id="main">
<div class="card">
<h1>${esc(title)}</h1>
<p>${esc(guide.intro)}</p>
<p class="meta">Facts checked ${esc(guide.checkedAt)}. Rules change, so each fact links to its official page.</p>
${omittedLine(guide) ? `<p class="meta">${esc(omittedLine(guide))}</p>` : ''}
${hasPartner ? `<p class="meta">${esc(COMMISSION_LINE)}</p>` : ''}
${body}
${cities ? `<h2>City guides</h2><ul>${cities}</ul>` : ''}
</div>
</main>
</div>
<script src="/nav-auth.js"></script>
<script>syncNavAuthStateLazy();</script>
<script src="/site-footer.js" defer></script>
</body>
</html>`;
}

// Matches /blog/<slug>-travel-guide and returns the slug, or null.
export function guideSlugFromPath(pathname) {
  const m = /^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)-travel-guide$/.exec(pathname || '');
  return m ? m[1] : null;
}

// Route handler. Flag off or unknown slug: null, so the caller falls through to its normal not-found. Never throws.
export function handleCountryGuide(pathname, env, { guides, livePartners = [], cityGuides = {} } = {}) {
  const slug = guideSlugFromPath(pathname);
  if (!slug || !countryGuidesEnabled(env)) return null;
  const guide = guides?.[slug];
  if (!guide || !isPublished(guide)) return null;
  return new Response(renderGuideHtml({ ...guide, slug }, { livePartners, cityGuides }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

// Sitemap entries for the guides (D-172): only while the flag is on, so a dark guide is never advertised to crawlers.
export function guideSitemapUrls(env, guides, base = 'https://sparkfare.com') {
  if (!countryGuidesEnabled(env)) return [];
  return Object.keys(guides || {}).filter((k) => isPublished(guides[k])).sort().map((slug) => base + guidePath(slug));
}

// Facts older than STALE_DAYS, for the monthly report. Reports only; never edits copy.
export function staleFacts(guides, today, maxDays = STALE_DAYS) {
  const t = Date.parse(today + 'T00:00:00Z');
  const out = [];
  for (const [slug, g] of Object.entries(guides || {})) {
    for (const s of SECTIONS) {
      (g.sections?.[s.id]?.facts || []).forEach((f, i) => {
        const age = Math.floor((t - Date.parse(f.asOf + 'T00:00:00Z')) / 86400000);
        if (!Number.isFinite(age) || age > maxDays) out.push({ slug, section: s.id, index: i, asOf: f.asOf, ageDays: Number.isFinite(age) ? age : null, officialUrl: f.officialUrl });
      });
    }
  }
  return out;
}
