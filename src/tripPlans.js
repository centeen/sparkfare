// Planner v11 saved plans (Addendum T, T2.1; ROADMAP step 211). Dark: every route answers 404 unless ENABLE_PLANNER_V11 is exactly "true".
//
// A visitor presses Save in the planner; the browser sends the plan's "stored" fields (Addendum T section 5.3) and an email address.
// Nothing is kept as a live plan until they confirm: the confirmation email links to a page whose button POSTs (a scanner that only
// opens the link changes nothing). Every answer to a save is the same whether or not the address could be mailed, so the form cannot be
// used to learn who has been mailed or suppressed. 10-minute cooldown per address, at most 5 open plans per address.
//
// Never stored: the raw trip text, a booking paste, pet or helper names, passport expiry, the police-check city. Those fields are
// dropped if sent. Every id (topic, answer, step, extra, pet kind) is checked against the single tables; an unknown id is a 400.
import { COUNTRY_NAMES, LEAVE_BY_RULES, addDaysIso, daysBetweenIso } from './data/leaveByRules.js';
import { PLAN_STEPS } from './data/planSteps.js';
import { validateAnswers, isValidTopicId, CANONICAL_TOPIC_IDS } from './data/planAnswers.js';
import { looksLikeSecret } from './data/secretCheck.js';
import { ORIGIN_TIME_ZONES } from './originZones.js';
import { signPlanToken, verifyPlanToken } from './planReminders.js';
import { sendTripPlanConfirmEmail } from './email.js';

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
export async function handleTripPlanSave(request, env, { now = new Date() } = {}) {
  if (!tripPlansEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  if (!env?.DB || !env.UNSUBSCRIBE_SECRET) return json(503, { ok: false, error: 'Saving is not available right now.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: 'Request body must be valid JSON' }); }
  const todayIso = now.toISOString().slice(0, 10);
  const v = validateTripPlan(body, todayIso);
  if (!v.ok) return json(400, { ok: false, error: v.error });
  const same = { ok: true, message: "If that address can receive email, we've sent a confirmation. Your plan is kept only after you confirm." };

  try {
    await ensureTripPlanTables(env);
    const since = new Date(now.getTime() - TRIP_PLANS.COOLDOWN_MINUTES * 60000).toISOString();
    if (await env.DB.prepare('SELECT 1 AS x FROM trip_plans WHERE email = ? AND created_at > ? LIMIT 1').bind(v.email, since).first()) return json(200, same);
    const open = await env.DB.prepare('SELECT COUNT(*) AS n FROM trip_plans WHERE email = ? AND stopped_at IS NULL AND (confirmed_at IS NOT NULL OR pending_until >= ?)').bind(v.email, todayIso).first();
    if ((open?.n || 0) >= TRIP_PLANS.MAX_OPEN_PER_EMAIL) return json(200, same);

    const id = newId();
    const viewToken = newViewToken();
    const t = v.state.trip;
    const deleteAfter = v.back ? addDaysIso(v.back, TRIP_PLANS.RETENTION_AFTER_BACK_DAYS) : addDaysIso(todayIso, TRIP_PLANS.RETENTION_NO_DATES_DAYS);
    await env.DB.prepare(
      `INSERT INTO trip_plans (id, email, state_json, state_version, destination, destination_country, leave_date, back_date, origin, view_token_hash, created_at, pending_until, delete_after)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, v.email, JSON.stringify(v.state), TRIP_PLANS.STATE_VERSION, t.where, t.country, t.leave, v.back, t.home, await hashViewToken(viewToken), now.toISOString(), addDaysIso(todayIso, TRIP_PLANS.PENDING_TTL_DAYS), deleteAfter).run();

    const appUrl = appUrlOf(env);
    const confirmUrl = `${appUrl}/api/plan/confirm?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripconfirm', id)}`;
    const stopUrl = `${appUrl}/api/plan/stop?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripstop', id)}`;
    try {
      await sendTripPlanConfirmEmail({ email: v.email, confirmUrl, stopUrl, viewUrl: `${appUrl}/p/${viewToken}` }, env);
    } catch (error) {
      console.error('Trip plan confirmation email failed:', error);
    }
  } catch (error) {
    console.error('Trip plan save failed:', error);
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
    intro: 'We will stop all emails about this plan and delete it.', button: 'Stop and delete',
    apply: (row) => env.DB.prepare('UPDATE trip_plans SET stopped_at = COALESCE(stopped_at, ?), delete_after = ? WHERE id = ?').bind(now.toISOString(), now.toISOString().slice(0, 10), row.id).run().then(() => null),
    done: { title: 'Plan stopped', body: '<p>This plan is stopped and will be deleted.</p>' },
  });
}

// ---- purge (the general daily run) --------------------------------------------------------------------------------------------------
export async function purgeTripPlans(env, { now = new Date() } = {}) {
  if (!tripPlansEnabled(env) || !env?.DB) return { purged: 0 };
  await ensureTripPlanTables(env);
  const todayIso = now.toISOString().slice(0, 10);
  const r = await env.DB.prepare('DELETE FROM trip_plans WHERE delete_after < ? OR (confirmed_at IS NULL AND pending_until < ?)').bind(todayIso, todayIso).run();
  return { purged: r?.meta?.changes ?? 0 };
}
