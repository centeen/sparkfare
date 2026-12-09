import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import {
  fareFileFor, fareRecords, lowestSeenFare, dealsStrip, dataRetrievedNote, aviasalesSearchUrl, FARE_DISCLAIMER,
} from '../src/data/planFares.js';
import { fareNote } from '../src/priceFreshness.js';
import * as mirror from '../planner/plan-fares.js';
import placesData from '../planner/places.json' with { type: 'json' };
import { S, D, setToday, resetState } from '../planner/state.js';
import {
  routeFare, setFareData, resetFares, setFareClock, searchLink, ensureFares, faresState, onFaresChange,
} from '../planner/fares.js';
import { fareLine, flightsCard } from '../planner/questions.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const json = (rel) => JSON.parse(read(rel));

const JFK = json('sparkfare_ranked_deals.json');
const OTHER = json('sparkfare_ranked_deals_other_origins.json');
// The files change every hour, so the clock is taken from the file itself: "now" is shortly after it was written.
const NOW = Date.parse(JFK.generated_at) + 3600000;
setToday(D(2026, 11, 9));
setFareClock(() => NOW);

const rec = (over = {}) => ({
  display_name: 'Lisbon, Portugal', origin: 'JFK', price: 512, airline: 'TP', status: 'priced_no_deal', pct_below_avg: 0.02,
  basis_text: '2% below 30-day median, 14 observations', departure_at: '2027-03-09T11:30:00-05:00', return_at: '2027-03-16T09:00:00+00:00',
  found_at: new Date(NOW - 3 * 3600000).toISOString(), is_stale_fallback: false, booking_link: 'https://www.aviasales.com/search/JFK0903LIS16031?marker=314524', ...over,
});
const file = (over = {}) => ({ generated_at: new Date(NOW - 3600000).toISOString(), deals: [], featured: [], priced_no_deal: [], ...over });

test('the browser copies are the Worker files: fare logic and freshness wording', () => {
  execFileSync(process.execPath, ['scripts/sync-plan-fares.js', '--check'], { cwd: ROOT });
  assert.equal(mirror.aviasalesSearchUrl({ origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-09', back: '2027-03-16', travelers: 1 }),
    aviasalesSearchUrl({ origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-09', back: '2027-03-16', travelers: 1 }));
  assert.ok(read('planner/price-freshness.js').includes('Search data retrieved'));
});

test('the prototype faresFor(), season() and preview routes are gone', () => {
  const all = ['planner/places.js', 'planner/questions.js', 'planner/main.js', 'planner/steps.js'].map(read).join('\n');
  assert.doesNotMatch(all, /\bfaresFor\b|\bfareEstimateFor\b|PREVIEW_ROUTES|ORIGIN_FARE_FACTOR|export function season\b/);
  const search = read('planner/main.js').match(/case 'search-flights': \{[\s\S]*?\n    \}/)[0];
  assert.doesNotMatch(search, /prototype/);
  assert.match(search, /window\.open\(url, '_blank', 'noopener,noreferrer'\)/);
});

test('a fare is the real record: price, freshness wording and the Aviasales disclaimer', () => {
  const f = lowestSeenFare({ data: file({ priced_no_deal: [rec()] }), origin: 'JFK', destination: 'Lisbon, Portugal', nowMs: NOW });
  assert.equal(f.price, 512);
  assert.equal(f.verdict.kind, 'typical');
  assert.match(f.note, /^Search data retrieved 3 h ago/);
  assert.equal(f.note, fareNote(rec(), NOW, 'UTC', false));
  assert.equal(f.monthMatch, true);
  assert.equal(lowestSeenFare({ data: file({ priced_no_deal: [rec()] }), origin: 'JFK', destination: 'Lisbon, Portugal', month: 2, nowMs: NOW }).monthMatch, true);
  assert.equal(lowestSeenFare({ data: file({ priced_no_deal: [rec()] }), origin: 'JFK', destination: 'Lisbon, Portugal', month: 7, nowMs: NOW }).monthMatch, false);
  assert.equal(FARE_DISCLAIMER, 'Price can differ on Aviasales. Bags may cost extra.');
});

test('no fare for a flight that has gone, a price last seen too long ago, another origin or an unknown place', () => {
  const at = (r) => lowestSeenFare({ data: file({ priced_no_deal: [r] }), origin: 'JFK', destination: 'Lisbon, Portugal', nowMs: NOW });
  assert.equal(at(rec({ departure_at: new Date(NOW + 20 * 3600000).toISOString() })), null, 'leaves within 48 h');
  assert.equal(at(rec({ found_at: new Date(NOW - 9 * 86400000).toISOString() })), null, 'last seen over 3 days ago');
  assert.equal(at(rec({ origin: 'LAX' })), null);
  assert.equal(lowestSeenFare({ data: file({ priced_no_deal: [rec()] }), origin: 'JFK', destination: 'Atlantis', nowMs: NOW }), null);
  assert.equal(lowestSeenFare({ data: null, origin: 'JFK', destination: 'Lisbon, Portugal', nowMs: NOW }), null);
  assert.equal(at(rec({ price: 0 })), null);
  assert.equal(at(rec({ price: 'cheap' })), null);
});

test('verdicts: a deal needs a real drop, a featured fare has none', () => {
  const d = file({
    deals: [rec({ status: 'deal', pct_below_avg: 0.27, display_name: 'Tokyo, Japan' })],
    featured: [rec({ status: 'featured', pct_below_avg: null, display_name: 'Petra, Jordan', price: 600 })],
    priced_no_deal: [rec({ display_name: 'Madrid, Spain', price: 420 })],
  });
  const get = (name) => lowestSeenFare({ data: d, origin: 'JFK', destination: name, nowMs: NOW }).verdict;
  assert.deepEqual([get('Tokyo, Japan').kind, get('Tokyo, Japan').pct], ['deal', 27]);
  assert.equal(get('Petra, Jordan'), null);
  assert.equal(get('Madrid, Spain').kind, 'typical');
});

test('deals strip: verified deals first by biggest drop, then cheapest, limited, nothing stale', () => {
  const d = file({
    deals: [rec({ status: 'deal', pct_below_avg: 0.2, display_name: 'A, X', price: 700 }), rec({ status: 'deal', pct_below_avg: 0.3, display_name: 'B, X', price: 800 })],
    priced_no_deal: [rec({ display_name: 'C, X', price: 300 }), rec({ display_name: 'D, X', price: 200 }), rec({ display_name: 'E, X', price: 100, found_at: new Date(NOW - 10 * 86400000).toISOString() }), rec({ display_name: 'F, X', price: 500, origin: 'LAX' })],
  });
  assert.deepEqual(dealsStrip({ data: d, origin: 'JFK', nowMs: NOW, limit: 4 }).map((x) => x.city), ['B', 'A', 'D', 'C']);
  assert.equal(dealsStrip({ data: d, origin: 'JFK', nowMs: NOW, limit: 2 }).length, 2);
  assert.deepEqual(dealsStrip({ data: null, origin: 'JFK', nowMs: NOW }), []);
  assert.match(dataRetrievedNote(d, NOW), /^Search data retrieved 1 h ago\.$/);
});

test('which file: JFK has its own daily file, every other airport the combined one', () => {
  assert.equal(fareFileFor('JFK'), 'sparkfare_ranked_deals.json');
  assert.equal(fareFileFor('lax'), 'sparkfare_ranked_deals_other_origins.json');
});

test('real data: every shown fare matches a published record, and the Aviasales link rebuilds exactly', () => {
  const codeOf = Object.fromEntries(placesData.destinations.map((d) => [d.display, d.code]));
  let checked = 0;
  for (const data of [JFK, OTHER]) {
    for (const origin of [...new Set(['deals', 'featured', 'priced_no_deal'].flatMap((k) => data[k]).map((r) => r.origin))].slice(0, 8)) {
      const strip = dealsStrip({ data, origin, nowMs: NOW, limit: 4 });
      strip.forEach((s) => {
        const r = fareRecords(data, origin).find((x) => x.display_name === s.display);
        assert.equal(s.price, Math.round(r.price));
        const url = aviasalesSearchUrl({ origin, destinationCode: codeOf[s.display], leave: r.departure_at.slice(0, 10), back: r.return_at.slice(0, 10), travelers: 1 });
        assert.equal(url, r.booking_link, `${origin} ${s.display}`);
        checked += 1;
      });
    }
  }
  assert.ok(checked >= 8, 'expected real fares to check, got ' + checked);
});

test('search link: filled in from the trip, never from bad input', () => {
  assert.equal(aviasalesSearchUrl({ origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-09', back: '2027-03-16', travelers: 2 }),
    'https://www.aviasales.com/search/JFK0903LIS16032?marker=314524');
  assert.equal(aviasalesSearchUrl({ origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-09', travelers: 1 }), 'https://www.aviasales.com/search/JFK0903LIS1?marker=314524');
  for (const bad of [
    { origin: 'JFK', destinationCode: 'LIS', leave: '', back: '2027-03-16', travelers: 1 },
    { origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-16', back: '2027-03-09', travelers: 1 },
    { origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-09', back: '2027-03-16', travelers: 0 },
    { origin: 'JFK', destinationCode: 'LIS', leave: '2027-03-09', back: '2027-03-16', travelers: 12 },
    { origin: 'JFK', destinationCode: 'Lisbon', leave: '2027-03-09', travelers: 1 },
    { origin: 'JFK', destinationCode: 'JFK', leave: '2027-03-09', travelers: 1 },
    { origin: 'JFK', destinationCode: 'LIS', leave: '2027-3-9', travelers: 1 },
  ]) assert.equal(aviasalesSearchUrl(bad), null, JSON.stringify(bad));
  assert.match(searchLink({ home: 'JFK', where: 'Lisbon', leave: '2027-03-09', back: '2027-03-16', travelers: 2 }), /^https:\/\/www\.aviasales\.com\/search\/JFK0903LIS16032\?marker=314524$/);
  assert.equal(searchLink({ home: 'JFK', where: 'Boston', leave: '2027-03-09', back: '2027-03-16', travelers: 2 }), null, 'a US city has no search link here');
  assert.equal(searchLink({ home: 'JFK', where: 'Some Made Up Town', leave: '2027-03-09', back: '2027-03-16', travelers: 2 }), null);
});

test('flights card: loading, real fare, domestic and unknown places, no invented numbers', () => {
  resetFares(); resetState(); setToday(D(2026, 11, 9));
  const trip = { where: 'Lisbon', home: 'JFK', abroad: true, leave: null };
  const origFetch = globalThis.fetch;
  globalThis.fetch = undefined; // nothing can load: the card must not guess
  try { assert.equal(routeFare(trip).kind, 'loading'); } finally { globalThis.fetch = origFetch; }
  resetFares();
  setFareData('JFK', file({ priced_no_deal: [rec()] }));
  const ok = routeFare(trip);
  assert.equal(ok.kind, 'fare');
  const html = fareLine(ok);
  assert.match(html, /\$512/);
  assert.match(html, /Search data retrieved 3 h ago/);
  assert.match(html, /Price can differ on Aviasales\. Bags may cost extra\./);
  assert.match(html, /2% below 30-day median, 14 observations/);
  assert.equal(routeFare({ ...trip, abroad: false }).kind, 'domestic');
  assert.match(fareLine({ kind: 'domestic' }), /no fare here/);
  assert.equal(routeFare({ ...trip, where: 'Some Made Up Town' }).kind, 'unknown');
  assert.equal(routeFare({ ...trip, where: 'Tokyo' }).kind, 'none'); // a destination we track, but no record in this file
  setFareData('JFK', null);
  assert.equal(routeFare(trip).kind, 'error');
  resetFares();
});

test('the flights card prints the sponsored-link disclosure beside the search button', () => {
  resetFares(); resetState();
  S.where = 'Lisbon'; S.home = 'JFK'; S.abroad = true;
  setFareData('JFK', file({ priced_no_deal: [rec()] }));
  const html = flightsCard();
  assert.match(html, /Sponsored link: Sparkfare may earn a commission/);
  assert.match(html, /Opens Aviasales with this filled in/);
  assert.match(html, /\$512/);
  resetFares();
});

test('loading asks only for the public file by name, and nothing about the trip', async () => {
  resetFares();
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { calls.push([String(url), opts]); return new Response(JSON.stringify(file()), { status: 200 }); };
  try {
    let fired = 0;
    onFaresChange(() => { fired += 1; });
    ensureFares('LAX'); ensureFares('SEA'); // one request, not two: both use the combined file
    assert.equal(faresState('LAX'), 'loading');
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(faresState('LAX'), 'ready');
    assert.equal(fired, 1);
    assert.deepEqual(calls.map((c) => c[0]), ['/sparkfare_ranked_deals_other_origins.json']);
    assert.equal(calls[0][1].cache, 'no-store');
  } finally { globalThis.fetch = realFetch; onFaresChange(null); resetFares(); }
});

test('worker: the planner is still dark (real SQLite D1, stubbed network)', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { throw new Error('unexpected network call: ' + u); };
  try {
    const env = { DB: makeSqliteD1(), ENABLE_PLANNER_V11: 'false', ASSETS: { fetch: async () => new Response('asset', { status: 200 }) } };
    for (const p of ['/start', '/planner/fares.js', '/planner/plan-fares.js', '/planner/price-freshness.js']) {
      const r = await worker.fetch(new Request('https://sparkfare.com' + p), env, { waitUntil() {} });
      assert.equal(r.status, 404, p);
    }
  } finally { globalThis.fetch = realFetch; }
});
