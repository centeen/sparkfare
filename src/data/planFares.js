// Planner fares (T1.8). Pure functions over the published ranked-deals files; no I/O, no clock of their own.
// Runs in the Worker (tests) and, through scripts/sync-plan-fares.js, in the browser (planner/plan-fares.js).
// Edit this file, then run `node scripts/sync-plan-fares.js`.
//
// Honest by construction: a fare is the cheapest cached price the data holds for that origin and destination,
// with its own freshness. Nothing is estimated. No match, a flight that has gone or a price last seen too long ago
// means no fare, and the card says so. Domestic trips have no fare (the data is for the 40 Sparkfare destinations).
import { freshnessState, fareNote, relativeAge } from '../priceFreshness.js';

export const FARE_FILE_JFK = 'sparkfare_ranked_deals.json';
export const FARE_FILE_OTHER = 'sparkfare_ranked_deals_other_origins.json';
export const AVIASALES_MARKER = '314524';
export const FARE_DISCLAIMER = 'Price can differ on Aviasales. Bags may cost extra.';
export const LINK_DISCLOSURE = 'Sponsored link: Sparkfare may earn a commission if you buy through it, at no extra cost to you. Sparkfare does not sell or book travel.';

const BUCKETS = ['deals', 'featured', 'priced_no_deal'];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function fareFileFor(origin) {
  return String(origin || '').toUpperCase() === 'JFK' ? FARE_FILE_JFK : FARE_FILE_OTHER;
}

export function fareRecords(data, origin) {
  if (!data || typeof data !== 'object') return [];
  const o = String(origin || '').toUpperCase();
  const out = [];
  for (const b of BUCKETS) {
    for (const r of Array.isArray(data[b]) ? data[b] : []) {
      if (r && r.origin === o && typeof r.display_name === 'string' && Number.isFinite(r.price) && r.price > 0) out.push({ ...r, bucket: b });
    }
  }
  return out;
}

function verdictOf(r) {
  if (r.status === 'deal' || r.bucket === 'deals') {
    const pct = Number.isFinite(r.pct_below_avg) ? Math.round(r.pct_below_avg * 100) : null;
    return pct && pct > 0 ? { kind: 'deal', pct, basis: r.basis_text || '' } : null;
  }
  if (r.status === 'priced_no_deal' || r.bucket === 'priced_no_deal') return { kind: 'typical', pct: null, basis: r.basis_text || '' };
  return null; // featured: priced, but not judged against a history
}

function cityOf(display) { return String(display).split(',')[0].trim(); }
function countryOf(display) { return String(display).split(',').slice(1).join(',').trim(); }

function shape(r, nowMs) {
  const state = freshnessState(r, nowMs);
  if (state === 'gone' || state === 'lapsed') return null;
  const dep = Date.parse(r.departure_at);
  return {
    display: r.display_name, city: cityOf(r.display_name), country: countryOf(r.display_name),
    price: Math.round(r.price), airline: r.airline || '', verdict: verdictOf(r),
    departureDay: r.departure_at ? String(r.departure_at).slice(0, 10) : '', returnDay: r.return_at ? String(r.return_at).slice(0, 10) : '',
    departureMonth: Number.isNaN(dep) ? null : new Date(String(r.departure_at).slice(0, 10) + 'T00:00:00Z').getUTCMonth(),
    state, note: fareNote(r, nowMs, 'UTC', false), age: state === 'current' ? relativeAge(Date.parse(r.found_at), nowMs) : '', bookingLink: r.booking_link || '',
  };
}

// The cheapest cached fare for one route. `month` (0 to 11) is the month the visitor wants to travel; the data holds one
// departure date per route, so the answer says whether that date is in the month (monthMatch) rather than pretending.
export function lowestSeenFare({ data, origin, destination, month = null, nowMs = Date.now() }) {
  if (!destination) return null;
  const rec = fareRecords(data, origin).find((r) => r.display_name === destination);
  if (!rec) return null;
  const f = shape(rec, nowMs);
  if (!f) return null;
  f.monthMatch = month == null || f.departureMonth === month;
  return f;
}

// Up to `limit` fares for the "worth a look" strip: verified deals first (biggest drop first), then the cheapest of the rest.
export function dealsStrip({ data, origin, nowMs = Date.now(), limit = 4 }) {
  const rows = fareRecords(data, origin).map((r) => ({ r, f: shape(r, nowMs) })).filter((x) => x.f);
  const deals = rows.filter((x) => x.f.verdict && x.f.verdict.kind === 'deal').sort((a, b) => b.f.verdict.pct - a.f.verdict.pct);
  const rest = rows.filter((x) => !(x.f.verdict && x.f.verdict.kind === 'deal')).sort((a, b) => a.f.price - b.f.price);
  return deals.concat(rest).slice(0, limit).map((x) => x.f);
}

// How old the file's data is, for one line under the strip.
export function dataRetrievedNote(data, nowMs = Date.now()) {
  const t = data && data.generated_at ? Date.parse(data.generated_at) : NaN;
  if (Number.isNaN(t)) return '';
  const h = Math.max(0, (nowMs - t) / 3600000);
  return 'Search data retrieved ' + (h < 1 ? 'under 1 h' : h < 48 ? Math.floor(h) + ' h' : Math.floor(h / 24) + ' days') + ' ago.';
}

// The Aviasales search link, in the same shape as the fetch script's link builder:
// <origin><leave DDMM><destination><back DDMM><adults>?marker=...  A one-way search has no back date.
export function aviasalesSearchUrl({ origin, destinationCode, leave, back = null, travelers = 1, marker = AVIASALES_MARKER }) {
  const o = String(origin || '').toUpperCase();
  const d = String(destinationCode || '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(o) || !/^[A-Z]{3}$/.test(d) || o === d) return null;
  if (!ISO_DAY.test(String(leave || ''))) return null;
  if (back != null && back !== '' && (!ISO_DAY.test(String(back)) || back <= leave)) return null;
  const n = Math.floor(Number(travelers));
  if (!(n >= 1 && n <= 9)) return null;
  const ddmm = (day) => day.slice(8, 10) + day.slice(5, 7);
  const route = o + ddmm(leave) + d + (back ? ddmm(back) : '') + n;
  return 'https://www.aviasales.com/search/' + route + '?marker=' + marker;
}
