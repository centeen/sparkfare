// Police vacation-check table (Addendum T, T3.3; ROADMAP step 220; Q5 (a)). Pure and zero-import: it runs in the Worker and, through
// scripts/sync-police-checks.js, in the browser (planner/police-checks.js). One row per city program: its official page, a quote of its
// limits, and the date that quote was read. Every row is also a watched rule (policeRules), so the weekly rule watcher holds it when its
// page changes. A city not in the table shows "Not in our list yet" and how to ask the non-emergency line.
//
// THE TABLE IS EMPTY ON PURPOSE. The rows come from T3.4 owner-verified research (the metros around the 22 US hubs, about 40 to 80
// cities); nothing here may be filled in from memory. Until then the planner keeps its older built-in cities (planner/places.js POL).
// A row looks like:
//   { id: 'san-diego-ca', city: 'San Diego', state: 'CA', keywords: ['san diego'], summary: 'Periodic checks of the outside of your home.',
//     limits: ['City residents only', 'Up to 30 days'], quote: 'the program page's own words', lead: 14, min: 3, max: 30,
//     officialUrl: 'https://...', asOf: '2026-12-09' }
export const POLICE_CHECKS = [];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const https = (u) => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u);
const num = (v) => v == null || (Number.isInteger(v) && v >= 0 && v <= 365);

// Returns a list of problems with one row (empty list = fine). Used by the tests and by policeRules.
export function policeRowProblems(r) {
  const p = [];
  if (!r || typeof r !== 'object') return ['not an object'];
  if (!/^[a-z0-9-]{3,60}$/.test(r.id || '')) p.push('id');
  if (!r.city || typeof r.city !== 'string') p.push('city');
  if (!/^[A-Z]{2}$/.test(r.state || '')) p.push('state');
  if (!Array.isArray(r.keywords) || !r.keywords.length || r.keywords.some((k) => typeof k !== 'string' || !k || k !== k.toLowerCase())) p.push('keywords');
  if (!r.summary || typeof r.summary !== 'string') p.push('summary');
  if (!Array.isArray(r.limits) || !r.limits.length || r.limits.some((l) => typeof l !== 'string' || !l.trim())) p.push('limits');
  if (!r.quote || typeof r.quote !== 'string' || r.quote.trim().length < 20) p.push('quote');
  if (!https(r.officialUrl)) p.push('officialUrl');
  if (!ISO_DAY.test(r.asOf || '')) p.push('asOf');
  if (!num(r.lead) || !num(r.min) || !num(r.max)) p.push('numbers');
  if (r.min != null && r.max != null && r.min > r.max) p.push('min>max');
  return p;
}

// The rows the planner and the watcher may use: valid ones only, so a half-finished row is never shown or watched.
export function validPoliceChecks(rows = POLICE_CHECKS) {
  return (rows || []).filter((r) => policeRowProblems(r).length === 0);
}

// Watched-rule shape (same fields as LEAVE_BY_RULES / PASSPORT_RULES) for the weekly rule watcher.
export function policeRules(rows = POLICE_CHECKS) {
  return validPoliceChecks(rows).map((r) => ({
    id: 'police-' + r.id, kind: 'police', status: 'active', title: 'Police vacation check: ' + r.city + ', ' + r.state,
    quote: r.quote, asOf: r.asOf, officialUrl: r.officialUrl, sourceUrl: r.officialUrl, sourceName: r.city + ' police program page',
  }));
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// The row for what the visitor typed, or null (then "Not in our list yet"). A row held by the watcher is passed in `heldIds` and not matched.
export function findPoliceCheck(text, rows = POLICE_CHECKS, heldIds = []) {
  const v = norm(text);
  if (!v) return null;
  const held = new Set(heldIds);
  for (const r of validPoliceChecks(rows)) {
    if (held.has('police-' + r.id)) continue;
    if (r.keywords.some((k) => v.includes(norm(k)))) return r;
  }
  return null;
}

// What the planner's older step code expects ({ c, d, lim, lead, min, max }), plus the source.
export function toPlannerProgram(r) {
  return { k: r.keywords, c: r.city + ', ' + r.state, d: r.summary, lim: r.limits.slice(), lead: r.lead || 0, min: r.min || 0, max: r.max || 0, url: r.officialUrl, asOf: r.asOf, sourced: true,
    source: { url: r.officialUrl, name: r.city + ' police program page', quote: r.quote, asOf: r.asOf } };
}
