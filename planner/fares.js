// Fares for the planner (T1.8): loads the published ranked-deals file for the visitor's airport and answers from it.
// Only a file name is requested (the same public files the homepage reads); nothing about the trip leaves the browser.
import {
  fareFileFor, lowestSeenFare, dealsStrip, dataRetrievedNote, aviasalesSearchUrl, FARE_DISCLAIMER, LINK_DISCLOSURE,
} from './plan-fares.js';
import { sparkfareDestination, destCode, isUS } from './places.js';

export { FARE_DISCLAIMER, LINK_DISCLOSURE, aviasalesSearchUrl, dataRetrievedNote };

const cache = new Map(); // file -> { status: 'loading' | 'ready' | 'error', data }
let changed = () => {};
let clock = () => Date.now();

export function onFaresChange(fn) { changed = typeof fn === 'function' ? fn : () => {}; }
export function setFareClock(fn) { clock = fn; }
export const fareNow = () => clock();

// Test seam and cache fill: hand the loader a parsed file.
export function setFareData(origin, data) { cache.set(fareFileFor(origin), { status: data ? 'ready' : 'error', data: data || null }); }
export function resetFares() { cache.clear(); }

export function faresState(origin) {
  const e = cache.get(fareFileFor(origin));
  return e ? e.status : 'idle';
}
export function faresData(origin) {
  const e = cache.get(fareFileFor(origin));
  return e && e.status === 'ready' ? e.data : null;
}

export function ensureFares(origin) {
  const file = fareFileFor(origin);
  if (cache.has(file) || typeof fetch !== 'function') return;
  cache.set(file, { status: 'loading', data: null });
  fetch('/' + file, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('fares ' + r.status))))
    .then((data) => { cache.set(file, { status: 'ready', data }); changed(); })
    .catch(() => { cache.set(file, { status: 'error', data: null }); changed(); });
}

// What the flights card and the plan step say about a trip's fare.
//   { kind: 'fare', fare, dest } | { kind: 'domestic' } | { kind: 'unknown' } | { kind: 'loading' } | { kind: 'error' } | { kind: 'none', dest }
export function routeFare({ where, home, abroad, leave }) {
  if (abroad === false) return { kind: 'domestic' };
  if (!where || !home) return { kind: 'unknown' };
  const dest = sparkfareDestination(where);
  if (!dest) return { kind: 'unknown' };
  ensureFares(home);
  const st = faresState(home);
  if (st === 'loading' || st === 'idle') return { kind: 'loading' };
  if (st === 'error') return { kind: 'error' };
  const month = leave ? new Date(leave).getUTCMonth() : null;
  const fare = lowestSeenFare({ data: faresData(home), origin: home, destination: dest.display, month, nowMs: clock() });
  return fare ? { kind: 'fare', fare, dest } : { kind: 'none', dest };
}

export function stripFor(origin, limit = 4) {
  return dealsStrip({ data: faresData(origin), origin, nowMs: clock(), limit });
}

// The Aviasales search link for the trip as filled in, or null when something needed is missing.
export function searchLink({ home, where, leave, back, travelers }) {
  const dest = sparkfareDestination(where);
  const code = dest ? dest.code : destCode(where);
  if (!/^[A-Z]{3}$/.test(code) || isUS(code)) return null;
  return aviasalesSearchUrl({ origin: home, destinationCode: code, leave, back, travelers });
}
