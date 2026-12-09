// Planner v11 per-trip fare watch (Addendum T, T2.5; ROADMAP step 215; Q3a). Dark: every route answers 404 unless ENABLE_PLANNER_V11 and
// ENABLE_TRIP_FARE_WATCH are both exactly "true".
//
// No account: a visitor gives an email, a home airport, one of the 40 destinations and optionally a month and trip length. Nothing is watched until
// they confirm (the confirmation email links to a page whose button POSTs, so a link scanner changes nothing). Every answer to the create call is the
// same whether or not the address could be mailed. 10-minute cooldown per address, at most 3 open watches per address. Cancelling deletes the watch.
//
// The daily check reads the same published fare files as the planner (src/data/planFares.js): it emails only when the cheapest current fare for that
// route (and month, if set) is below the fare last emailed, at most one email a day. The email is a fare email, so it counts toward the one fare
// email a day budget (Q1); a deferred send is retried on the next run.
import { addDaysIso } from './data/leaveByRules.js';
import { LEAVE_BY_DESTINATIONS } from './data/leaveByRules.js';
import { ORIGIN_TIME_ZONES } from './originZones.js';
import { lowestSeenFare, fareFileFor } from './data/planFares.js';
import { signPlanToken, verifyPlanToken } from './planReminders.js';
import { sendTripFareWatchConfirmEmail, sendTripFareWatchEmail } from './email.js';

export const TRIP_FARE_WATCH = {
  COOLDOWN_MINUTES: 10,
  MAX_OPEN_PER_EMAIL: 3,
  PENDING_TTL_DAYS: 7,
  RETENTION_DAYS: 180,
  MAX_NIGHTS: 60,
};

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const WATCH_ORIGINS = Object.keys(ORIGIN_TIME_ZONES).filter((o) => o !== 'TLV');

export function tripFareWatchEnabled(env) {
  return env?.ENABLE_PLANNER_V11 === 'true' && env?.ENABLE_TRIP_FARE_WATCH === 'true';
}

export async function ensureFareWatchTable(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS trip_fare_watches (
       id TEXT PRIMARY KEY, email TEXT NOT NULL, plan_id TEXT,
       origin TEXT NOT NULL, destination TEXT NOT NULL, month INTEGER, nights INTEGER,
       last_fare INTEGER, last_checked_at TEXT, last_sent_at TEXT,
       created_at TEXT NOT NULL, pending_until TEXT NOT NULL,
       confirmed_at TEXT, cancelled_at TEXT, delete_after TEXT NOT NULL)`
  ).run();
}

export function validateFareWatch(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL.test(email)) return { ok: false, error: 'email' };
  const origin = typeof b.origin === 'string' ? b.origin.toUpperCase() : '';
  if (!WATCH_ORIGINS.includes(origin)) return { ok: false, error: 'origin' };
  if (!LEAVE_BY_DESTINATIONS.includes(b.destination)) return { ok: false, error: 'destination' };
  const month = b.month == null ? null : b.month;
  if (month !== null && !(Number.isInteger(month) && month >= 1 && month <= 12)) return { ok: false, error: 'month' };
  const nights = b.nights == null ? null : b.nights;
  if (nights !== null && !(Number.isInteger(nights) && nights >= 1 && nights <= TRIP_FARE_WATCH.MAX_NIGHTS)) return { ok: false, error: 'nights' };
  return { ok: true, watch: { email, origin, destination: b.destination, month, nights } };
}

// The rule: first fare seen, or strictly below the fare last emailed.
export function fareDropped(price, lastFare) {
  if (!Number.isFinite(price) || price <= 0) return false;
  return lastFare == null || price < lastFare;
}

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const NOT_FOUND = () => new Response('Not found', { status: 404 });
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const appUrlOf = (env) => env?.APP_URL || 'https://sparkfare.com';
function page(title, bodyHtml) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${title} | Sparkfare</title><link rel="stylesheet" href="/brand/tokens.css"><link rel="stylesheet" href="/brand/fonts.css">
<style>body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font-body,Inter,sans-serif);line-height:1.6}.wrap{max-width:560px;margin:0 auto;padding:40px 16px}.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:24px}h1{font-size:1.4rem;margin:0 0 10px}button{min-height:44px;padding:10px 18px;background:var(--sage);color:var(--on-sage);border:none;border-radius:8px;font:inherit;font-weight:600;cursor:pointer}a{color:var(--sage)}</style></head>
<body><main id="main"><div class="wrap"><div class="card"><h1>${title}</h1>${bodyHtml}</div><p><a href="/">Sparkfare</a></p></div></main></body></html>`;
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } });
}

// ---- POST /api/trip-fare-watch ----------------------------------------------------------------------------------------------------------
export async function handleFareWatchCreate(request, env, { now = new Date() } = {}) {
  if (!tripFareWatchEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  if (!env?.DB || !env.UNSUBSCRIBE_SECRET) return json(503, { ok: false, error: 'Fare watches are not available right now.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: 'Request body must be valid JSON' }); }
  const v = validateFareWatch(body);
  if (!v.ok) return json(400, { ok: false, error: v.error });
  const same = { ok: true, message: "If that address can receive email, we've sent a confirmation. We watch nothing until you confirm." };
  try {
    await ensureFareWatchTable(env);
    const w = v.watch;
    const todayIso = now.toISOString().slice(0, 10);
    const since = new Date(now.getTime() - TRIP_FARE_WATCH.COOLDOWN_MINUTES * 60000).toISOString();
    if (await env.DB.prepare('SELECT 1 AS x FROM trip_fare_watches WHERE email = ? AND created_at > ? LIMIT 1').bind(w.email, since).first()) return json(200, same);
    const open = await env.DB.prepare('SELECT COUNT(*) AS n FROM trip_fare_watches WHERE email = ? AND cancelled_at IS NULL AND (confirmed_at IS NOT NULL OR pending_until >= ?)').bind(w.email, todayIso).first();
    if ((open?.n || 0) >= TRIP_FARE_WATCH.MAX_OPEN_PER_EMAIL) return json(200, same);
    const id = newId();
    await env.DB.prepare(
      `INSERT INTO trip_fare_watches (id, email, origin, destination, month, nights, created_at, pending_until, delete_after) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, w.email, w.origin, w.destination, w.month, w.nights, now.toISOString(), addDaysIso(todayIso, TRIP_FARE_WATCH.PENDING_TTL_DAYS), addDaysIso(todayIso, TRIP_FARE_WATCH.RETENTION_DAYS)).run();
    const appUrl = appUrlOf(env);
    const confirmUrl = `${appUrl}/api/trip-fare-watch/confirm?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'fwconfirm', id)}`;
    const cancelUrl = `${appUrl}/api/trip-fare-watch/cancel?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'fwcancel', id)}`;
    try { await sendTripFareWatchConfirmEmail({ email: w.email, destination: w.destination, confirmUrl, cancelUrl }, env); } catch (error) { console.error('Fare watch confirmation email failed:', error); }
  } catch (error) {
    console.error('Fare watch create failed:', error);
  }
  return json(200, same);
}

// ---- confirm and cancel: GET shows a button, POST acts ------------------------------------------------------------------------------------
async function tokenAction(request, env, { now, kind, title, intro, button, apply, done }) {
  if (!tripFareWatchEnabled(env)) return NOT_FOUND();
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || '';
  const id = await verifyPlanToken(env?.UNSUBSCRIBE_SECRET, kind, token);
  if (!id) return page('This link is not valid', '<p>It may have been copied wrongly.</p>');
  if (request.method === 'GET') return page(title, `<p>${intro}</p><form method="post" action="${url.pathname}?token=${encodeURIComponent(token)}"><button type="submit">${button}</button></form>`);
  if (!env?.DB) return json(503, { ok: false, error: 'Not available' });
  await ensureFareWatchTable(env);
  const row = await env.DB.prepare('SELECT * FROM trip_fare_watches WHERE id = ?').bind(id).first();
  return (await apply(row, now.toISOString().slice(0, 10))) || page(done.title, done.body);
}

export function handleFareWatchConfirm(request, env, { now = new Date() } = {}) {
  return tokenAction(request, env, {
    now, kind: 'fwconfirm', title: 'Watch this fare', button: 'Yes, watch it',
    intro: "We'll check the search data each day and email you only when the lowest fare we see for this trip drops below the last one we sent. At most one email a day. You can stop at any time.",
    apply: async (row, todayIso) => {
      if (!row || row.cancelled_at) return page('This watch is no longer active', '<p>Set up a new one from the planner if you want it back.</p>');
      if (!row.confirmed_at && row.pending_until < todayIso) return page('This link has expired', '<p>Watches that are not confirmed within a week are deleted.</p>');
      if (!row.confirmed_at) await env.DB.prepare('UPDATE trip_fare_watches SET confirmed_at = ? WHERE id = ?').bind(now.toISOString(), row.id).run();
      return null;
    },
    done: { title: 'Watching this fare', body: '<p>We will email you when the fare drops. Every email has a link to stop watching.</p>' },
  });
}

export function handleFareWatchCancel(request, env, { now = new Date() } = {}) {
  return tokenAction(request, env, {
    now, kind: 'fwcancel', title: 'Stop watching this fare', button: 'Stop watching',
    intro: 'We will stop watching and delete this watch.',
    apply: async (row) => { if (row) await env.DB.prepare('DELETE FROM trip_fare_watches WHERE id = ?').bind(row.id).run(); return null; },
    done: { title: 'Stopped', body: '<p>This watch is deleted. You will not get any more emails about it.</p>' },
  });
}

// ---- the daily check (general run) ----------------------------------------------------------------------------------------------------------
export async function runTripFareWatches(env, { now = new Date(), loadFares = null } = {}) {
  if (!tripFareWatchEnabled(env) || !env?.DB || !env.UNSUBSCRIBE_SECRET) return { ok: true, skipped: true };
  await ensureFareWatchTable(env);
  const todayIso = now.toISOString().slice(0, 10);
  const out = { ok: true, purged: 0, checked: 0, sent: 0, deferred: 0, failed: 0 };
  const del = await env.DB.prepare('DELETE FROM trip_fare_watches WHERE delete_after < ? OR (confirmed_at IS NULL AND pending_until < ?)').bind(todayIso, todayIso).run();
  out.purged = del?.meta?.changes ?? 0;

  const rows = (await env.DB.prepare('SELECT * FROM trip_fare_watches WHERE confirmed_at IS NOT NULL AND cancelled_at IS NULL ORDER BY created_at').all()).results || [];
  if (!rows.length) return out;
  const cache = new Map();
  const load = loadFares || (async (file) => { const { loadJsonAsset } = await import('./index.js'); return loadJsonAsset(env, file); });
  const appUrl = appUrlOf(env);
  const sentToday = new Set(); // one fare email a day per address, across that address's watches

  for (const w of rows) {
    out.checked += 1;
    try {
      const file = fareFileFor(w.origin);
      if (!cache.has(file)) cache.set(file, await load(file));
      const fare = lowestSeenFare({ data: cache.get(file), origin: w.origin, destination: w.destination, month: w.month == null ? null : w.month - 1, nowMs: now.getTime() });
      await env.DB.prepare('UPDATE trip_fare_watches SET last_checked_at = ? WHERE id = ?').bind(now.toISOString(), w.id).run();
      if (!fare || !fare.monthMatch || fare.state === 'carried') continue;
      if (!fareDropped(fare.price, w.last_fare)) continue;
      if (w.last_sent_at && w.last_sent_at.slice(0, 10) === todayIso) continue;
      if (sentToday.has(w.email)) continue;
      const cancelUrl = `${appUrl}/api/trip-fare-watch/cancel?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'fwcancel', w.id)}`;
      const result = await sendTripFareWatchEmail({ email: w.email, origin: w.origin, fare, cancelUrl, now }, env);
      if (result?.deferred) { out.deferred += 1; continue; }
      if (result?.ok === false) throw new Error('send failed');
      sentToday.add(w.email);
      await env.DB.prepare('UPDATE trip_fare_watches SET last_fare = ?, last_sent_at = ? WHERE id = ?').bind(fare.price, now.toISOString(), w.id).run();
      out.sent += 1;
    } catch (error) {
      console.error('Trip fare watch failed:', error);
      out.failed += 1;
    }
  }
  return out;
}
