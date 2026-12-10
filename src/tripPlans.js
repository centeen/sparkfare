// Planner v11 saved plans (Addendum T, T2.1; ROADMAP step 211). Dark: every route answers 404 unless ENABLE_PLANNER_V11 is exactly "true".
//
// A visitor presses Save in the planner; the browser sends the plan's "stored" fields (Addendum T section 5.3) and an email address.
// Nothing is kept as a live plan until they confirm: the confirmation email links to a page whose button POSTs (a scanner that only
// opens the link changes nothing). Every answer to such a save is the same whether or not the address could be mailed, so the form
// cannot be used to learn who has been mailed or suppressed.
// The one exception (D-194): when this Worker itself verifies a Clerk session and Clerk says the primary address is verified, a plan
// saved to that same address is kept at once. The browser cannot ask for that path: no flag or email field switches it on. 10-minute cooldown per address, at most 5 open plans per address.
//
// Never stored: the raw trip text, a booking paste, pet or helper names, passport expiry, the police-check city. Those fields are
// dropped if sent. Every id (topic, answer, step, extra, pet kind) is checked against the single tables; an unknown id is a 400.
import { COUNTRY_NAMES, LEAVE_BY_RULES, addDaysIso, daysBetweenIso, buildLeaveByIcs } from './data/leaveByRules.js';
import { PLAN_STEPS, buildPlanSteps } from './data/planSteps.js';
import { getRuleOverrides, ruleWatcherEnabled } from './ruleWatcher.js';
import { validateAnswers, isValidTopicId, CANONICAL_TOPIC_IDS } from './data/planAnswers.js';
import { looksLikeSecret } from './data/secretCheck.js';
import { ORIGIN_TIME_ZONES } from './originZones.js';
import { signPlanToken, verifyPlanToken } from './planReminders.js';
import { sendTripPlanConfirmEmail, sendTripPlanSavedEmail } from './email.js';

export const TRIP_PLANS = {
  STATE_VERSION: 1,
  COOLDOWN_MINUTES: 10,
  MAX_OPEN_PER_EMAIL: 5,
  PENDING_TTL_DAYS: 7,
  RETENTION_AFTER_BACK_DAYS: 30,
  RETENTION_NO_DATES_DAYS: 180,
  MAX_NIGHTS: 365,
  MAX_STATE_BYTES: 8192,
};

export const PET_KINDS = ['dog', 'cat', 'bird', 'fish', 'rabbit', 'hamster', 'ferret', 'chinchilla', 'hedgehog', 'turtle', 'iguana', 'lizard', 'snake', 'frog', 'tarantula', 'chicken', 'goat', 'horse', 'pig'];
export const EXTRAS = ['bags', 'sump', 'pipes', 'rx', 'pool', 'mow', 'pkg', 'hoa', 'ac'];
const MODES = ['plane', 'car', 'bus', 'boat'];
const STEP_IDS = new Set([...PLAN_STEPS.map((s) => s.id), ...LEAVE_BY_RULES.map((r) => r.id)]);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PLACE = /^[\p{L}\p{M}][\p{L}\p{M}' .,\-\/]{0,58}$/u;

export function tripPlansEnabled(env) {
  return env?.ENABLE_PLANNER_V11 === 'true';
}

export async function ensureTripPlanTables(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS trip_plans (
       id TEXT PRIMARY KEY, email TEXT NOT NULL, state_json TEXT NOT NULL, state_version INTEGER NOT NULL,
       destination TEXT, destination_country TEXT, leave_date TEXT, back_date TEXT, origin TEXT,
       view_token_hash TEXT NOT NULL, created_at TEXT NOT NULL, pending_until TEXT NOT NULL,
       confirmed_at TEXT, stopped_at TEXT, delete_after TEXT NOT NULL)`
  ).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_trip_plans_email ON trip_plans(email)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_trip_plans_delete ON trip_plans(delete_after)').run();
  // T2.4's reminder log lives here too, so deleting a plan can always delete its reminder rows (their due days imply the trip date).
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS trip_plan_reminders (
       plan_id TEXT NOT NULL, slot INTEGER NOT NULL, send_on TEXT NOT NULL,
       status TEXT NOT NULL DEFAULT 'scheduled', attempts INTEGER NOT NULL DEFAULT 0, sent_at TEXT,
       PRIMARY KEY (plan_id, slot))`
  ).run();
}

// Deleting a saved plan deletes every row that carries or implies its dates: the plan, its reminder log and the helper pages made for it.
// (Gate C, D-188: a deleted plan must leave nothing behind.) Fare watches are separate and have their own cancel link.
export async function deleteTripPlan(env, planId) {
  await env.DB.prepare('DELETE FROM trip_plan_reminders WHERE plan_id = ?').bind(planId).run();
  try { await env.DB.prepare('DELETE FROM home_cards WHERE trip_plan_id = ?').bind(planId).run(); } catch { /* home_cards or its trip_plan_id column does not exist yet: nothing to delete */ }
  await env.DB.prepare('DELETE FROM trip_plans WHERE id = ?').bind(planId).run();
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const bool = (v) => v === true;
const uniq = (a) => [...new Set(a)];

// Returns { ok: true, state, email } with only the stored fields, or { ok: false, error }.
export function validateTripPlan(body, todayIso) {
  const b = isObj(body) ? body : {};
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL.test(email)) return { ok: false, error: 'email' };
  const p = isObj(b.plan) ? b.plan : {};
  if (p.v !== TRIP_PLANS.STATE_VERSION) return { ok: false, error: 'version' };

  const t = isObj(p.trip) ? p.trip : {};
  const where = t.where == null || t.where === '' ? null : t.where;
  if (where !== null && (typeof where !== 'string' || !PLACE.test(where) || looksLikeSecret(where))) return { ok: false, error: 'where' };
  const country = t.country == null ? null : t.country;
  if (country !== null && !(country === 'US' || Object.prototype.hasOwnProperty.call(COUNTRY_NAMES, country))) return { ok: false, error: 'country' };
  if (t.abroad != null && typeof t.abroad !== 'boolean') return { ok: false, error: 'abroad' };
  const leave = t.leave == null ? null : t.leave;
  if (leave !== null && (typeof leave !== 'string' || !ISO.test(leave) || Number.isNaN(Date.parse(leave)))) return { ok: false, error: 'dates' };
  // a day of slack for a visitor whose date is a day ahead of ours
  if (leave !== null && leave < addDaysIso(todayIso, -1)) return { ok: false, error: 'dates' };
  const nights = t.nights == null ? null : t.nights;
  if (nights !== null && !(Number.isInteger(nights) && nights >= 1 && nights <= TRIP_PLANS.MAX_NIGHTS)) return { ok: false, error: 'nights' };
  const month = t.month == null ? null : t.month;
  if (month !== null && !(Number.isInteger(month) && month >= 1 && month <= 12)) return { ok: false, error: 'month' };
  const mode = t.mode == null ? null : t.mode;
  if (mode !== null && !MODES.includes(mode)) return { ok: false, error: 'mode' };
  const home = t.home == null ? null : t.home;
  if (home !== null && !(typeof home === 'string' && Object.prototype.hasOwnProperty.call(ORIGIN_TIME_ZONES, home))) return { ok: false, error: 'home' };
  const trav = t.trav == null ? 1 : t.trav;
  if (!(Number.isInteger(trav) && trav >= 1 && trav <= 9)) return { ok: false, error: 'travelers' };

  const worries = Array.isArray(p.worries) ? p.worries : null;
  if (!worries || worries.length > CANONICAL_TOPIC_IDS.length || !worries.every(isValidTopicId)) return { ok: false, error: 'worries' };
  const answers = p.answers == null ? {} : p.answers;
  const av = validateAnswers(answers, { abroad: t.abroad ?? null, nights, mode });
  if (!av.ok) return { ok: false, error: 'answers' };

  const pet = isObj(p.pet) ? p.pet : {};
  const kinds = Array.isArray(pet.kinds) ? pet.kinds : [];
  if (!kinds.every((k) => PET_KINDS.includes(k))) return { ok: false, error: 'pet' };
  const extras = Array.isArray(p.extras) ? p.extras : [];
  if (!extras.every((x) => EXTRAS.includes(x))) return { ok: false, error: 'extras' };
  const done = Array.isArray(p.done) ? p.done : [];
  if (!done.every((id) => typeof id === 'string' && STEP_IDS.has(id))) return { ok: false, error: 'done' };
  const conf = isObj(p.conf) ? p.conf : {};
  if (!Object.entries(conf).every(([k, v]) => isValidTopicId(k) && typeof v === 'boolean')) return { ok: false, error: 'conf' };

  const state = {
    v: TRIP_PLANS.STATE_VERSION,
    trip: { where, country, abroad: t.abroad ?? null, leave, nights, month, mode, home, trav, kids: bool(t.kids), family: bool(t.family) },
    worries: uniq(worries),
    answers: { ...answers },
    pet: { kinds: uniq(kinds), diet: bool(pet.diet) },
    extras: uniq(extras),
    remind: bool(p.remind),
    renter: bool(p.renter),
    lawn: bool(p.lawn),
    done: uniq(done).slice(0, 80),
    conf: { ...conf },
  };
  if (JSON.stringify(state).length > TRIP_PLANS.MAX_STATE_BYTES) return { ok: false, error: 'size' };
  const back = leave && nights ? addDaysIso(leave, nights) : null;
  return { ok: true, email, state, back };
}

// ---- tokens: 192-bit view token, only its SHA-256 (with a prefix) is stored ---------------------------------------------------------
export function newViewToken() {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function hashViewToken(token) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('trip-plan:' + token));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---- responses -----------------------------------------------------------------------------------------------------------------------
// The signed-in person's own verified address, or null. The session is checked here and the address is read from Clerk, never from the request.
// Any failure means null, which sends the save down the confirmation path.
export async function verifiedAddress(request, env, { getSession, getUser = clerkUser }) {
  try {
    const session = await getSession(request, env);
    if (!session?.authenticated || !session.user?.id) return null;
    const user = await getUser(env, session.user.id);
    const primary = user?.emailAddresses?.find((e) => e.id === user.primaryEmailAddressId);
    if (primary?.verification?.status !== 'verified') return null;
    return String(primary.emailAddress || '').trim().toLowerCase() || null;
  } catch (error) {
    console.error('Trip plan address check failed:', error?.message || error);
    return null;
  }
}
async function clerkUser(env, userId) {
  const { createClerkClient } = await import('@clerk/backend');
  return createClerkClient({ secretKey: env.CLERK_SECRET_KEY }).users.getUser(userId);
}

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const NOT_FOUND = () => new Response('Not found', { status: 404 });
function page(title, bodyHtml) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${title} | Sparkfare</title><link rel="stylesheet" href="/brand/tokens.css"><link rel="stylesheet" href="/brand/fonts.css">
<style>body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font-body,Inter,sans-serif);line-height:1.6}.wrap{max-width:560px;margin:0 auto;padding:40px 16px}.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:24px}h1{font-size:1.4rem;margin:0 0 10px}button{min-height:44px;padding:10px 18px;background:var(--sage);color:var(--on-sage);border:none;border-radius:8px;font:inherit;font-weight:600;cursor:pointer}a{color:var(--sage)}</style></head>
<body><main id="main"><div class="wrap"><div class="card"><h1>${title}</h1>${bodyHtml}</div><p><a href="/">Sparkfare</a></p></div></main></body></html>`;
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } });
}
const appUrlOf = (env) => env?.APP_URL || 'https://sparkfare.com';

// ---- POST /api/plan ------------------------------------------------------------------------------------------------------------------
export async function handleTripPlanSave(request, env, { now = new Date(), ownAddress = null } = {}) {
  if (!tripPlansEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  if (!env?.DB || !env.UNSUBSCRIBE_SECRET) return json(503, { ok: false, error: 'Saving is not available right now.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: 'Request body must be valid JSON' }); }
  const todayIso = now.toISOString().slice(0, 10);
  const own = ownAddress ? await ownAddress() : null;
  // A signed-in save may leave the address out. A different one typed in takes the confirmation path like anyone else's.
  const typed = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const v = validateTripPlan(own && !typed ? { ...body, email: own } : body, todayIso);
  if (!v.ok) return json(400, { ok: false, error: v.error });
  // The person owns this address, so real answers are safe here: there is nothing for them to enumerate.
  const verified = !!own && v.email === own;
  const refuse = (status, error) => (verified ? json(status, { ok: false, error }) : null);
  const same = { ok: true, message: "If that address can receive email, we've sent a confirmation. Your plan is kept only after you confirm." };

  try {
    await ensureTripPlanTables(env);
    const since = new Date(now.getTime() - TRIP_PLANS.COOLDOWN_MINUTES * 60000).toISOString();
    if (await env.DB.prepare('SELECT 1 AS x FROM trip_plans WHERE email = ? AND created_at > ? LIMIT 1').bind(v.email, since).first()) return refuse(429, 'cooldown') || json(200, same);
    const open = await env.DB.prepare('SELECT COUNT(*) AS n FROM trip_plans WHERE email = ? AND stopped_at IS NULL AND (confirmed_at IS NOT NULL OR pending_until >= ?)').bind(v.email, todayIso).first();
    if ((open?.n || 0) >= TRIP_PLANS.MAX_OPEN_PER_EMAIL) return refuse(409, 'limit') || json(200, same);

    const id = newId();
    const viewToken = newViewToken();
    const t = v.state.trip;
    const deleteAfter = v.back ? addDaysIso(v.back, TRIP_PLANS.RETENTION_AFTER_BACK_DAYS) : addDaysIso(todayIso, TRIP_PLANS.RETENTION_NO_DATES_DAYS);
    await env.DB.prepare(
      `INSERT INTO trip_plans (id, email, state_json, state_version, destination, destination_country, leave_date, back_date, origin, view_token_hash, created_at, pending_until, delete_after)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, v.email, JSON.stringify(v.state), TRIP_PLANS.STATE_VERSION, t.where, t.country, t.leave, v.back, t.home, await hashViewToken(viewToken), now.toISOString(), addDaysIso(todayIso, TRIP_PLANS.PENDING_TTL_DAYS), deleteAfter).run();

    const appUrl = appUrlOf(env);
    if (verified) {
      await env.DB.prepare('UPDATE trip_plans SET confirmed_at = ? WHERE id = ?').bind(now.toISOString(), id).run();
      const viewUrl = `${appUrl}/p/${viewToken}`;
      const stopUrl = `${appUrl}/api/plan/stop?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripstop', id)}`;
      let emailed = false;
      try {
        const sent = await sendTripPlanSavedEmail({ email: v.email, viewUrl, stopUrl }, env);
        emailed = !!sent?.ok && !sent.mocked && !sent.deferred;
      } catch (error) {
        console.error('Trip plan saved email failed:', error);
      }
      return json(200, { ok: true, saved: true, emailed, viewUrl, stopUrl });
    }
    const confirmUrl = `${appUrl}/api/plan/confirm?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripconfirm', id)}`;
    const stopUrl = `${appUrl}/api/plan/stop?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripstop', id)}`;
    try {
      await sendTripPlanConfirmEmail({ email: v.email, confirmUrl, stopUrl, viewUrl: `${appUrl}/p/${viewToken}` }, env);
    } catch (error) {
      console.error('Trip plan confirmation email failed:', error);
    }
  } catch (error) {
    console.error('Trip plan save failed:', error);
    if (verified) return json(503, { ok: false, error: 'unavailable' }); // never say "saved" when it was not
  }
  return json(200, same);
}

// ---- GET/POST /api/plan/confirm and /api/plan/stop -------------------------------------------------------------------------------------
async function tokenAction(request, env, { now, kind, title, intro, button, apply, done }) {
  if (!tripPlansEnabled(env)) return NOT_FOUND();
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || '';
  const id = await verifyPlanToken(env?.UNSUBSCRIBE_SECRET, kind, token);
  if (!id) return page('This link is not valid', '<p>It may have been copied wrongly. You can save a plan again from the planner.</p>');
  if (request.method === 'GET') {
    // Opening the link changes nothing: a scanner that follows links must not be able to confirm or stop for someone.
    return page(title, `<p>${intro}</p><form method="post" action="${url.pathname}?token=${encodeURIComponent(token)}"><button type="submit">${button}</button></form>`);
  }
  if (!env?.DB) return json(503, { ok: false, error: 'Not available' });
  await ensureTripPlanTables(env);
  const row = await env.DB.prepare('SELECT * FROM trip_plans WHERE id = ?').bind(id).first();
  const todayIso = now.toISOString().slice(0, 10);
  if (!row && kind === 'tripstop') return page(done.title, done.body); // already deleted: say so, not "expired"
  if (!row) return page('This plan has expired', '<p>Plans that are not confirmed within a week are deleted. You can save a plan again from the planner.</p>');
  return (await apply(row, todayIso)) || page(done.title, done.body);
}

export async function handleTripPlanConfirm(request, env, { now = new Date() } = {}) {
  return tokenAction(request, env, {
    now, kind: 'tripconfirm', title: 'Keep your plan',
    intro: "Confirm and we'll keep this plan so you can open it again. You can stop and delete it at any time.", button: 'Yes, keep my plan',
    apply: (row, todayIso) => {
      if (row.stopped_at) return page('This plan was stopped', '<p>Save a new plan from the planner if you want to keep one.</p>');
      if (!row.confirmed_at && row.pending_until < todayIso) return page('This plan has expired', '<p>Plans that are not confirmed within a week are deleted. You can save a plan again from the planner.</p>');
      if (!row.confirmed_at) return env.DB.prepare('UPDATE trip_plans SET confirmed_at = ? WHERE id = ?').bind(now.toISOString(), row.id).run().then(() => null);
      return null;
    },
    done: { title: 'Plan kept', body: "<p>Your plan is saved. We'll only email you about it if you asked us to. Every email has a link to stop and delete it.</p>" },
  });
}

export async function handleTripPlanStop(request, env, { now = new Date() } = {}) {
  return tokenAction(request, env, {
    now, kind: 'tripstop', title: 'Stop and delete this plan',
    intro: 'We will stop all emails about this plan and delete it now, with its reminders and any helper pages made for it.', button: 'Stop and delete',
    apply: (row) => deleteTripPlan(env, row.id).then(() => null), // deleted at once, with its reminder rows and helper pages
    done: { title: 'Plan deleted', body: '<p>This plan is deleted, with its reminders and any helper pages made for it.</p>' },
  });
}

// ---- purge (the general daily run) --------------------------------------------------------------------------------------------------
export async function purgeTripPlans(env, { now = new Date() } = {}) {
  if (!tripPlansEnabled(env) || !env?.DB) return { purged: 0 };
  await ensureTripPlanTables(env);
  const todayIso = now.toISOString().slice(0, 10);
  const due = (await env.DB.prepare('SELECT id FROM trip_plans WHERE delete_after < ? OR (confirmed_at IS NULL AND pending_until < ?)').bind(todayIso, todayIso).all()).results || [];
  for (const r of due) await deleteTripPlan(env, r.id);
  // A reminder row whose plan is gone for any other reason is removed too: nothing about a plan's dates outlives it.
  await env.DB.prepare('DELETE FROM trip_plan_reminders WHERE plan_id NOT IN (SELECT id FROM trip_plans)').run();
  return { purged: due.length };
}

// ---- GET /p/<token>: the saved plan, T2.2 ---------------------------------------------------------------------------------------------
// The page is private. It is found only by a 192-bit token (hash-only storage), is never indexed, cached or sent a referrer, and shows no
// fares, no partner links and no emails. Unknown, unconfirmed, stopped and expired plans all get the same 404, so a guess learns nothing.
const TOKEN_SHAPE = /^[0-9a-f]{48}$/;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PRIVATE_HEADERS = { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
const inactive = () => new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Plan not found | Sparkfare</title></head><body><main><h1>This plan is no longer active.</h1><p><a href="/">Sparkfare</a></p></main></body></html>', { status: 404, headers: PRIVATE_HEADERS });
const dayLabel = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });

async function activePlanByToken(env, token, now) {
  if (!env?.DB || !TOKEN_SHAPE.test(token || '')) return null;
  await ensureTripPlanTables(env);
  const r = await env.DB.prepare('SELECT * FROM trip_plans WHERE view_token_hash = ?').bind(await hashViewToken(token)).first();
  if (!r || !r.confirmed_at || r.stopped_at || r.delete_after < now.toISOString().slice(0, 10)) return null;
  return r;
}

export function stepsForPlan(state, { todayIso, overrides = null } = {}) {
  const t = state.trip || {};
  return buildPlanSteps({
    destination: t.where || '', whereLabel: t.where || '', country: t.country, abroad: t.abroad, departureDate: t.leave, nights: t.nights || 7, mode: t.mode,
    homeCode: t.home, worries: state.worries, answers: state.answers, pet: state.pet, extras: state.extras, renter: state.renter, lawn: state.lawn,
    today: todayIso, overrides,
  });
}

export async function renderTripPlanHtml(row, env, token, now) {
  const state = JSON.parse(row.state_json);
  const todayIso = now.toISOString().slice(0, 10);
  const overrides = ruleWatcherEnabled(env) ? await getRuleOverrides(env) : null;
  const built = stepsForPlan(state, { todayIso, overrides });
  const done = new Set(state.done || []);
  const secret = env.UNSUBSCRIBE_SECRET;
  const deleteToken = secret ? await signPlanToken(secret, 'tripstop', row.id) : '';
  const item = async (st, past) => {
    const isDone = done.has(st.id);
    const link = st.link && st.link.type === 'official' && /^https:\/\//i.test(st.link.target || '') ? st.link : null;
    const form = isDone
      ? '<span class="done">Done</span>'
      : `<form method="post" action="/api/plan/done?step=${encodeURIComponent(st.id)}&amp;token=${encodeURIComponent(await signPlanToken(secret, 'tripdone-' + st.id, row.id))}"><input type="hidden" name="view" value="${esc(token)}"><button type="submit">Mark done</button></form>`;
    return `<li class="${isDone ? 'is-done' : ''}"><b>${esc(st.title)}</b>`
      + (st.heldNotice ? `<p>${esc(st.heldNotice)}</p>` : st.why ? `<p>${esc(st.why)}</p>` : '')
      + (past ? `<p class="meta">${esc(st.pastNote || '')}</p>` : st.actByText ? `<p class="meta">${esc(st.actByText)}</p>` : '')
      + (link ? `<p><a href="${esc(link.target)}" target="_blank" rel="noopener noreferrer">${esc(link.label || 'Official page')} ↗</a> <em>Official</em></p>` : '')
      + form + '</li>';
  };
  const lists = [];
  if (built.steps.length) lists.push(`<ul class="steps">${(await Promise.all(built.steps.map((x) => item(x, false)))).join('')}</ul>`);
  if (built.pastItems.length) lists.push(`<h2>Past their window</h2><ul class="steps">${(await Promise.all(built.pastItems.map((x) => item(x, true)))).join('')}</ul>`);
  const t = state.trip || {};
  const dates = row.leave_date ? `${esc(dayLabel(row.leave_date))}${row.back_date ? ' to ' + esc(dayLabel(row.back_date)) : ''}` : 'Dates not set yet';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<title>Your trip plan | Sparkfare</title>
<link rel="stylesheet" href="/brand/tokens.css"><link rel="stylesheet" href="/brand/fonts.css">
<style>
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font-body);line-height:1.5}
.wrap{max-width:40rem;margin:var(--space-5) auto;padding:0 var(--space-4)}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:var(--space-5)}
h1{font-family:var(--font-display);font-weight:500;font-size:var(--text-xl);margin:0 0 var(--space-1)}
h2{font-family:var(--font-display);font-weight:500;font-size:var(--text-lg);margin:var(--space-5) 0 var(--space-1)}
.sub,.meta{color:var(--ink-2);font-size:var(--text-sm);margin:var(--space-1) 0}
.steps{list-style:none;margin:var(--space-3) 0;padding:0}.steps li{padding:var(--space-3) 0;border-top:1px solid var(--line)}.steps p{margin:var(--space-1) 0}
.is-done b{text-decoration:line-through;color:var(--ink-2)}.done{color:var(--ink-2);font-size:var(--text-sm)}
a{color:var(--sage)}button{font:inherit;min-height:44px;padding:var(--space-2) var(--space-4);background:var(--card);color:var(--sage);border:1.5px solid var(--sage);border-radius:var(--radius);cursor:pointer}
@media print{body{background:white}.card{border:0}form{display:none}}
</style></head><body><main id="main"><div class="wrap"><div class="card">
<h1>${t.where ? esc(t.where) : 'Your trip'}</h1>
<p class="sub">${dates}</p>
${lists.join('\n') || '<p>Nothing is due yet.</p>'}
${lists.length ? `<p class="sub"><a href="/api/plan/ics?token=${esc(token)}">Add the dated steps to your calendar</a></p>` : ''}
${deleteToken ? `<form method="post" action="/api/plan/stop?token=${encodeURIComponent(deleteToken)}"><button type="submit">Delete this plan</button></form><p class="sub">Deleting removes the plan, its reminders and any helper pages made for it.</p>` : ''}
<p class="sub">This page is private: anyone with the link can see it. Sparkfare shows everyone the same fares, account or not.</p>
</div></div></main></body></html>`;
}

export async function handleTripPlanView(request, env, token, { now = new Date() } = {}) {
  if (!tripPlansEnabled(env)) return NOT_FOUND();
  let row;
  try { row = await activePlanByToken(env, token, now); } catch (error) { console.error('Trip plan view failed:', error); return inactive(); }
  if (!row) return inactive();
  try { return new Response(await renderTripPlanHtml(row, env, token, now), { status: 200, headers: PRIVATE_HEADERS }); } catch (error) { console.error('Trip plan render failed:', error); return inactive(); }
}

// ---- GET /api/plan/ics?token=<view token>: the plan's dated steps as a calendar file, T2.6 ----------------------------------------------------
// One all-day event per open step that has a date, UID <plan id>-<step id>@sparkfare.com (stable, so re-adding updates rather than duplicates).
// Event text is the step title and its why line only: no names, no email, no plan link. Same 404 as the page for unknown, unconfirmed, stopped or expired.
export async function handleTripPlanIcs(request, env, { now = new Date() } = {}) {
  if (!tripPlansEnabled(env)) return NOT_FOUND();
  const token = new URL(request.url).searchParams.get('token') || '';
  let row;
  try { row = await activePlanByToken(env, token, now); } catch (error) { console.error('Trip plan ics failed:', error); return inactive(); }
  if (!row) return inactive();
  try {
    const state = JSON.parse(row.state_json);
    const todayIso = now.toISOString().slice(0, 10);
    const overrides = ruleWatcherEnabled(env) ? await getRuleOverrides(env) : null;
    const done = new Set(state.done || []);
    const items = stepsForPlan(state, { todayIso, overrides }).steps.filter((s) => s.status === 'active' && s.actByDate && !done.has(s.id));
    const ics = buildLeaveByIcs(items, { uidPrefix: row.id, stamp: String(row.confirmed_at).slice(0, 10) });
    return new Response(ics, { status: 200, headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="sparkfare-plan.ics"', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  } catch (error) { console.error('Trip plan ics render failed:', error); return inactive(); }
}

// ---- POST /api/plan/done: a tick on the saved page, written back to the plan (G8 pattern: a signed link; opening it changes nothing) -----
export async function handleTripPlanDone(request, env, { now = new Date() } = {}) {
  if (!tripPlansEnabled(env)) return NOT_FOUND();
  const url = new URL(request.url);
  const step = url.searchParams.get('step') || '';
  const planId = STEP_IDS.has(step) ? await verifyPlanToken(env?.UNSUBSCRIBE_SECRET, 'tripdone-' + step, url.searchParams.get('token') || '') : null;
  if (!planId) return page('This link is not valid', '<p>It may have been copied wrongly.</p>');
  if (request.method !== 'POST') {
    return page('Mark this done?', `<form method="post" action="${esc(url.pathname + url.search)}"><button type="submit">Mark done</button></form>`);
  }
  if (!env?.DB) return json(503, { ok: false, error: 'Not available' });
  await ensureTripPlanTables(env);
  const row = await env.DB.prepare('SELECT * FROM trip_plans WHERE id = ?').bind(planId).first();
  if (!row || !row.confirmed_at || row.stopped_at) return page('This plan is no longer active', '<p>Nothing was changed.</p>');
  const state = JSON.parse(row.state_json);
  const done = new Set(state.done || []); done.add(step);
  state.done = [...done].slice(0, 80);
  await env.DB.prepare('UPDATE trip_plans SET state_json = ? WHERE id = ?').bind(JSON.stringify(state), planId).run();
  let view = '';
  try { view = String((await request.formData()).get('view') || ''); } catch { /* no form body */ }
  if (TOKEN_SHAPE.test(view) && (await hashViewToken(view)) === row.view_token_hash) {
    return new Response(null, { status: 303, headers: { Location: '/p/' + view, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  }
  return page('Marked done', '<p>This step is marked done.</p>');
}
