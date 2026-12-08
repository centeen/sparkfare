import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { buildPlacesData, serializePlacesData } from '../scripts/build-planner-places.mjs';
import {
  DESTINATION_COUNTRY_MAP,
  COUNTRY_NAMES,
  LEAVE_BY_DESTINATIONS,
} from '../src/data/leaveByRules.js';
import {
  PLACES,
  ORIGINS,
  AIR,
  STATES,
  resolvePlace,
  resolveCountry,
  guessAbroad,
  knownCode,
  destCode,
  airName,
  isUS,
} from '../planner/places.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

test('every destination in ranked-deals, sparkfare_destinations, and DESTINATION_COUNTRY_MAP resolves with country and real IATA code', () => {
  const rankedFiles = [
    'sparkfare_ranked_deals.json',
    'sparkfare_ranked_deals_other_origins.json',
    'sparkfare_hourly_ranked_deals.json',
  ];
  const dealNames = new Set();
  const dealIataByName = new Map();

  for (const rel of rankedFiles) {
    const data = JSON.parse(read(rel));
    for (const bucket of ['deals', 'featured', 'priced_no_deal', 'insufficient_history', 'no_data']) {
      for (const row of (data[bucket] || [])) {
        if (!row || !row.display_name) continue;
        dealNames.add(row.display_name);
        const m = String(row.booking_link || '').match(/\/search\/([A-Z]{3})\d{4}([A-Z]{3})\d{4}/);
        if (m) dealIataByName.set(row.display_name, m[2]);
      }
    }
  }

  const destKeys = Object.keys(JSON.parse(read('sparkfare_destinations.json')));
  assert.ok(dealNames.size >= 40, 'ranked-deals files should cover all 40 destinations');
  assert.equal(destKeys.length, 40);

  for (const display of [...new Set([...dealNames, ...destKeys])]) {
    const res = resolvePlace(display);
    assert.ok(res, `Destination "${display}" must resolve via resolvePlace()`);
    const expCountry = DESTINATION_COUNTRY_MAP[display];
    assert.ok(expCountry, `Missing DESTINATION_COUNTRY_MAP for "${display}"`);
    assert.equal(res.country, expCountry, `Country mismatch for "${display}"`);
    assert.ok(COUNTRY_NAMES[res.country], `COUNTRY_NAMES must contain ${res.country}`);
    assert.match(res.code || '', /^[A-Z]{3}$/, `Destination "${display}" must resolve a real 3-letter IATA code`);
    if (dealIataByName.has(display)) {
      const linkCode = dealIataByName.get(display);
      const destEntry = PLACES.destinations.find((d) => d.display === display);
      assert.ok(destEntry && destEntry.codes.includes(linkCode), `${display} should include ranked-deals IATA code ${linkCode}`);
    }
  }

  for (const [key, expCountry] of Object.entries(DESTINATION_COUNTRY_MAP)) {
    const res = resolvePlace(key);
    assert.ok(res, `DESTINATION_COUNTRY_MAP key "${key}" must resolve`);
    assert.equal(res.country, expCountry, `Country mismatch for "${key}"`);
  }
});

test('planner/places.json stays in sync with generator, origins workflow, ORIGIN_CITIES, LEAVE_BY_DESTINATIONS, and COUNTRY_NAMES', () => {
  const onDisk = read('planner/places.json');
  const fresh = serializePlacesData(buildPlacesData(ROOT));
  assert.equal(onDisk, fresh, 'planner/places.json drifted from scripts/build-planner-places.mjs');

  const wf = read('.github/workflows/hourly-multi-origin-fetch.yml');
  const wfMatch = wf.match(/'schedule' && '([^']+)'/);
  assert.ok(wfMatch);
  const canonicalOrigins = [...wfMatch[1].matchAll(/\b[A-Z]{3}\b/g)].map((m) => m[0]);

  const helpers = read('src/emailTemplates/helpers.js');
  const cityMatch = helpers.match(/const ORIGIN_CITIES = \{([\s\S]*?)\};/);
  assert.ok(cityMatch);
  const originCities = {};
  for (const m of cityMatch[1].matchAll(/\b([A-Z]{3})\s*:\s*'([^']+)'/g)) {
    originCities[m[1]] = m[2];
  }

  assert.deepEqual(ORIGINS.map((o) => o.code), canonicalOrigins, 'ORIGINS must match workflow origin list');
  assert.equal(ORIGINS.length, 23);
  assert.equal(AIR.length, 22, 'AIR excludes TLV');
  assert.ok(!AIR.some(([code]) => code === 'TLV'));
  assert.equal(airName('TLV'), 'Tel Aviv');
  assert.equal(isUS('TLV'), false);
  assert.equal(isUS('JFK'), true);

  for (const o of ORIGINS) {
    assert.equal(o.city, originCities[o.code], `Origin city mismatch for ${o.code}`);
  }

  const destDisplays = PLACES.destinations.map((d) => d.display);
  const sparkDests = Object.keys(JSON.parse(read('sparkfare_destinations.json')));
  assert.deepEqual(destDisplays.slice().sort(), LEAVE_BY_DESTINATIONS.slice().sort());
  assert.deepEqual(destDisplays.slice().sort(), sparkDests.slice().sort());

  for (const [iso, name] of Object.entries(COUNTRY_NAMES)) {
    assert.equal(PLACES.countries[iso], name, `PLACES.countries[${iso}] must match COUNTRY_NAMES`);
  }
});

test('domestic list (all 50 states + DC, national parks, generic phrases) and accented aliases resolve properly', () => {
  assert.equal(STATES.length, 51, '50 US states plus District of Columbia');

  const domesticSamples = [
    'Alabama', 'Alaska', 'Georgia', 'New Mexico', 'Wyoming', 'District of Columbia',
    'Yellowstone', 'Yosemite', 'Grand Canyon', 'Zion', 'Acadia', 'Joshua Tree',
    'the beach', 'the lake', 'the shore', 'the mountains', 'camping', 'national park',
    'Asheville', 'Austin', 'Scottsdale', 'San Diego', 'Honolulu',
  ];
  for (const place of domesticSamples) {
    const res = resolvePlace(place);
    assert.ok(res, `Domestic place "${place}" must resolve`);
    assert.equal(res.abroad, false, `"${place}" must be domestic (abroad: false)`);
    assert.equal(res.country, 'US', `"${place}" must have country US`);
    assert.equal(guessAbroad(place), false);
    assert.equal(resolveCountry(place, false), 'US');
  }

  // Georgia US state vs Tbilisi, Georgia (country GE)
  assert.equal(resolvePlace('Georgia').country, 'US');
  assert.equal(resolvePlace('Tbilisi, Georgia').country, 'GE');
  assert.equal(resolvePlace('Tbilisi, Georgia').abroad, true);

  const accentedPairs = [
    ['Bogotá', 'Bogota', 'CO'],
    ['Cancún', 'Cancun', 'MX'],
    ['Kraków', 'Krakow', 'PL'],
    ['Medellín', 'Medellin', 'CO'],
    ['Zürich', 'Zurich', 'CH'],
    ['Reykjavík', 'Reykjavik', 'IS'],
    ['São Paulo', 'Sao Paulo', 'BR'],
    ['Tromsø', 'Tromso', 'NO'],
    ['Málaga', 'Malaga', 'ES'],
    ['Québec', 'Quebec', 'CA'],
    ['Curaçao', 'Curacao', 'CW'],
  ];
  for (const [acc, plain, iso] of accentedPairs) {
    const r1 = resolvePlace(acc);
    const r2 = resolvePlace(plain);
    assert.ok(r1 && r2, `Both "${acc}" and "${plain}" must resolve`);
    assert.equal(r1.country, iso);
    assert.equal(r2.country, iso);
    assert.equal(r1.name, r2.name, `"${acc}" and "${plain}" must resolve to canonical name`);
    assert.equal(r1.abroad, true);
  }
});

test('no fake airport codes are invented and planner/places.js has no hardcoded legacy place lists', () => {
  assert.equal(knownCode('Lisbon'), 'LIS');
  assert.equal(knownCode('Cancún'), 'CUN');
  assert.equal(knownCode('Cancun'), 'CUN');
  assert.equal(knownCode('Bogotá'), 'BOG');
  assert.equal(knownCode('Bogota'), 'BOG');
  assert.equal(knownCode('Japan'), '');
  assert.equal(destCode('Japan'), 'Japan', 'Country without a single airport code must show its name, never JAP');
  assert.equal(destCode('Yellowstone'), 'Yellowstone');
  assert.equal(destCode(''), 'Trip');

  const placesSrc = read('planner/places.js');
  assert.match(placesSrc, /import\s+placesData\s+from\s+['"]\.\/places\.json['"]\s+with\s+\{\s*type:\s*['"]json['"]\s*\}/);
  for (const legacy of ['UD', 'NEAR', 'FOREIGN', 'DOMS']) {
    assert.doesNotMatch(placesSrc, new RegExp('\\b' + legacy + '\\b'), `Legacy list ${legacy} must not remain in planner/places.js`);
  }
  assert.match(placesSrc, /export const AIR = placesData\.origins/);
  assert.match(placesSrc, /export const STATES = placesData\.domestic\.states/);
  assert.match(placesSrc, /export const GAZ = placesData\.abroad\.map/);
  assert.match(placesSrc, /export const CODES = Object\.fromEntries/);
});

test('planner/places.json stays 404 while ENABLE_PLANNER_V11 is off and serves JSON when enabled (real SQLite D1, offline, mocked clock)', async () => {
  const realFetch = globalThis.fetch;
  const RealDate = Date;
  const FROZEN_NOW = Date.UTC(2026, 11, 8, 12, 0, 0);
  globalThis.fetch = async () => {
    throw new Error('Unexpected outbound network call');
  };
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(FROZEN_NOW);
      else super(...args);
    }
    static now() { return FROZEN_NOW; }
  };

  try {
    const db = await makeSqliteD1();
    const ctx = { waitUntil: () => {} };
    const fakeAssets = {
      fetch: async (req) => {
        const rel = new URL(req.url).pathname.replace(/^\/+/, '');
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return new Response(fs.readFileSync(full, 'utf8'), {
            status: 200,
            headers: { 'content-type': rel.endsWith('.json') ? 'application/json' : 'text/html' },
          });
        }
        return new Response('Not found', { status: 404 });
      },
    };

    const offEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false' };
    for (const p of ['/planner/places.json', '/planner/places.js', '/start']) {
      const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), offEnv, ctx);
      assert.equal(res.status, 404, `${p} must return 404 when ENABLE_PLANNER_V11 is off`);
    }

    const onEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'true' };
    const placesRes = await worker.fetch(new Request('https://sparkfare.com/planner/places.json'), onEnv, ctx);
    assert.equal(placesRes.status, 200);
    const parsed = JSON.parse(await placesRes.text());
    assert.equal(parsed.origins.length, 23);
    assert.equal(parsed.destinations.length, 40);
  } finally {
    globalThis.fetch = realFetch;
    globalThis.Date = RealDate;
  }
});
