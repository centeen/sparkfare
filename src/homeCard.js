// The Home card (Addendum G, task G9, ROADMAP step 95): a private page the traveler shares with whoever stays behind (a house or pet
// sitter, a neighbor, a relative). The traveler lists tasks (by day, or daily) and a few "if something goes wrong" notes.
// Rules this file enforces, each with a test:
//  - no codes or passwords: text that looks like an alarm/door/gate/garage/lock/key-box code or a Wi-Fi password is refused;
//  - the link is a random token of 192 bits; only its SHA-256 is stored; the page is noindex and never cached;
//  - the card expires 7 days after the back date and the traveler can remove it any time (a second secret that only they hold);
//  - the keeper needs no account; the page has no partner links and no Sparkfare signup prompt;
//  - only a count of opens is logged (no token, no address); only a size bucket of the task list is logged at creation.
import { planEventMeta, PLAN_SOURCE } from './planEvents.js';
import { verifyPlanToken } from './planReminders.js';
import { hashViewToken } from './tripPlans.js';
import { looksLikeSecret } from './data/secretCheck.js';

export { looksLikeSecret };

export const HOME_CARD = {
  EXPIRES_AFTER_DAYS: 7, // after the back date
  PURGE_AFTER_DAYS: 1, // a row is deleted this long after it expired
  MAX_TASKS: 30,
  MAX_NOTES: 10,
  MAX_TASK_CHARS: 120,
  MAX_NOTE_CHARS: 300,
  MAX_LABEL_CHARS: 40,
  MAX_TRIP_DAYS: 120,
  MAX_DAYS_AHEAD: 366,
};

export const CODE_REFUSAL = "Please don't put codes or passwords here. Share those in person.";
export const INACTIVE_MESSAGE = 'This card is no longer active.';

// T2.3: helper pages v2 (pet or home page with typed sections). Dark behind ENABLE_PLANNER_V11; independent of ENABLE_HOME_CARD.
export function helperPagesEnabled(env) {
  return env?.ENABLE_PLANNER_V11 === 'true';
}
export const HELPER_PAGES = { MAX_PER_PLAN: 2, MAX_SECTIONS: 12 };
// The only section labels a helper page may carry (the planner's noteSecs() labels), per page type. A free label would be a free-text channel.
export const PAGE_SECTIONS = {
  pet: ['Food', 'Food and special diet', 'Litter', 'Walks', 'Tank', 'Tank, cage or habitat', 'Pen and water', 'Vet', 'Little things', 'Mail and packages', "If you can't reach us"],
  home: ['Visits', 'Building', 'Trash', 'If something breaks', 'Sump pump', 'Heat and water', 'Pool service', 'Plants', 'Plants and yard', 'Mail and packages', "If you can't reach us"],
};

export function homeCardEnabled(env) {
  return env?.ENABLE_HOME_CARD === 'true' && env?.ENABLE_LEAVE_BY_PLAN === 'true';
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function validIso(s) {
  if (typeof s !== 'string' || !ISO.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function tasksBucket(n) { return n <= 3 ? '1-3' : n <= 9 ? '4-9' : '10+'; }

// Returns { ok: true, card } or { ok: false, error, secret?: true }. Pure: `todayIso` is passed in.
export function validateCard(body, todayIso) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request.' };
  const { leaveDate, backDate } = body;
  if (!validIso(leaveDate) || !validIso(backDate)) return { ok: false, error: 'Enter the day you leave and the day you are back.' };
  if (backDate < leaveDate) return { ok: false, error: 'The back date is before the day you leave.' };
  if (backDate < todayIso) return { ok: false, error: 'The back date has already passed.' };
  if (daysBetween(todayIso, backDate) > HOME_CARD.MAX_DAYS_AHEAD) return { ok: false, error: 'That is too far ahead.' };
  if (daysBetween(leaveDate, backDate) > HOME_CARD.MAX_TRIP_DAYS) return { ok: false, error: 'That trip is longer than a card supports.' };

  const rawTasks = Array.isArray(body.tasks) ? body.tasks : [];
  const rawNotes = Array.isArray(body.notes) ? body.notes : [];
  if (rawTasks.length < 1) return { ok: false, error: 'Add at least one task.' };
  if (rawTasks.length > HOME_CARD.MAX_TASKS) return { ok: false, error: `A card holds up to ${HOME_CARD.MAX_TASKS} tasks.` };
  if (rawNotes.length > HOME_CARD.MAX_NOTES) return { ok: false, error: `A card holds up to ${HOME_CARD.MAX_NOTES} notes.` };

  const tasks = [];
  for (const t of rawTasks) {
    const text = clean(t?.text, HOME_CARD.MAX_TASK_CHARS);
    if (!text) return { ok: false, error: 'Every task needs a few words.' };
    if (looksLikeSecret(text)) return { ok: false, error: CODE_REFUSAL, secret: true };
    const when = t?.when === 'daily' ? 'daily' : t?.when;
    if (when !== 'daily') {
      if (!validIso(when)) return { ok: false, error: 'Every task is either daily or on a day.' };
      if (when < leaveDate || when > backDate) return { ok: false, error: 'A task day falls outside your trip.' };
    }
    tasks.push({ text, when });
  }
  const notes = [];
  for (const n of rawNotes) {
    const label = clean(n?.label, HOME_CARD.MAX_LABEL_CHARS);
    const text = clean(n?.text, HOME_CARD.MAX_NOTE_CHARS);
    if (!label && !text) continue;
    if (looksLikeSecret(label) || looksLikeSecret(text)) return { ok: false, error: CODE_REFUSAL, secret: true };
    notes.push({ label: label || 'Note', text });
  }
  return { ok: true, card: { leaveDate, backDate, tasks, notes } };
}

// T2.3: a helper page. Returns { ok: true, page } or { ok: false, error, secret? }. Every text goes through looksLikeSecret().
export function validatePage(body, todayIso) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request.' };
  const pageType = body.pageType;
  if (!Object.prototype.hasOwnProperty.call(PAGE_SECTIONS, pageType)) return { ok: false, error: 'Choose a pet page or a home page.' };
  const sections = validateSections(pageType, body.sections);
  if (!sections.ok) return sections;
  const { leaveDate, backDate } = body;
  if (!validIso(leaveDate) || !validIso(backDate)) return { ok: false, error: 'Enter the day you leave and the day you are back.' };
  if (backDate < leaveDate) return { ok: false, error: 'The back date is before the day you leave.' };
  if (backDate < todayIso) return { ok: false, error: 'The back date has already passed.' };
  if (daysBetween(todayIso, backDate) > HOME_CARD.MAX_DAYS_AHEAD) return { ok: false, error: 'That is too far ahead.' };
  if (daysBetween(leaveDate, backDate) > HOME_CARD.MAX_TRIP_DAYS) return { ok: false, error: 'That trip is longer than a page supports.' };
  return { ok: true, page: { pageType, leaveDate, backDate, sections: sections.sections } };
}

export function validateSections(pageType, raw) {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length < 1) return { ok: false, error: 'Fill in at least one section.' };
  if (list.length > HELPER_PAGES.MAX_SECTIONS) return { ok: false, error: `A page holds up to ${HELPER_PAGES.MAX_SECTIONS} sections.` };
  const allowed = PAGE_SECTIONS[pageType] || [];
  const out = []; const seen = new Set();
  for (const sec of list) {
    const label = typeof sec?.label === 'string' ? sec.label : '';
    if (!allowed.includes(label)) return { ok: false, error: 'That section is not part of this page.' };
    if (seen.has(label)) return { ok: false, error: 'Each section can appear once.' };
    seen.add(label);
    const text = clean(sec?.text, HOME_CARD.MAX_NOTE_CHARS);
    if (looksLikeSecret(text)) return { ok: false, error: CODE_REFUSAL, secret: true };
    if (text) out.push({ label, text });
  }
  if (!out.length) return { ok: false, error: 'Fill in at least one section.' };
  return { ok: true, sections: out };
}

// ---- storage ----

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
export function newSecret() { return b64url(crypto.getRandomValues(new Uint8Array(24))); } // 192 bits
export async function hashSecret(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('home-card:' + s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{32}$/;

export async function ensureHomeCardTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS home_cards (
    view_hash TEXT PRIMARY KEY,
    manage_hash TEXT NOT NULL,
    plan_id TEXT,
    leave_date TEXT NOT NULL,
    back_date TEXT NOT NULL,
    tasks_json TEXT NOT NULL,
    notes_json TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    removed_at TEXT,
    created_at TEXT NOT NULL
  )`).run();
  // T2.3: columns for helper pages v2. A column that is already there is fine.
  for (const col of ['page_type TEXT', 'sections_json TEXT', 'trip_plan_id TEXT']) {
    try { await env.DB.prepare('ALTER TABLE home_cards ADD COLUMN ' + col).run(); } catch { /* already there */ }
  }
}

const json = (status, payload) => new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const appUrlOf = (env) => (env.APP_URL || 'https://sparkfare.com').replace(/\/$/, '');

// A card is tied to a plan only by a token the confirm page issued (signed 'plan-card:<id>'). A missing, forged or stale token, or a plan
// that is not confirmed or was stopped, just leaves the card unlinked; the answer to the visitor is the same either way.
async function linkedPlanId(env, token) {
  if (typeof token !== 'string' || !token) return null;
  try {
    const id = await verifyPlanToken(env.UNSUBSCRIBE_SECRET, 'card', token);
    if (!id) return null;
    const row = await env.DB.prepare('SELECT confirmed_at, stopped_at FROM away_plans WHERE id = ?').bind(id).first();
    return row && row.confirmed_at && !row.stopped_at ? id : null;
  } catch { return null; }
}

// POST /api/home-card. Returns the link to share and the one to remove it with. The two secrets are shown once and never stored in the clear.
export async function handleCardCreate(request, env, { now = new Date(), logEvent = null } = {}) {
  if (!homeCardEnabled(env) && !helperPagesEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  if (!env.DB) return json(503, { ok: false, error: 'Home cards are not available right now.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: 'Invalid request.' }); }
  if (body && typeof body === 'object' && body.pageType !== undefined) return createHelperPage(body, env, { now });
  if (!homeCardEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  const v = validateCard(body, now.toISOString().slice(0, 10));
  if (!v.ok) return json(400, { ok: false, error: v.error, secret: v.secret === true });
  await ensureHomeCardTable(env);
  const planId = await linkedPlanId(env, body?.planToken);
  const view = newSecret();
  const manage = newSecret();
  const c = v.card;
  await env.DB.prepare(
    `INSERT INTO home_cards (view_hash, manage_hash, plan_id, leave_date, back_date, tasks_json, notes_json, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(await hashSecret(view), await hashSecret(manage), planId, c.leaveDate, c.backDate, JSON.stringify(c.tasks), JSON.stringify(c.notes), addDays(c.backDate, HOME_CARD.EXPIRES_AFTER_DAYS), now.toISOString()).run();
  if (logEvent) {
    const meta = planEventMeta('homecard_created', { tasks_bucket: tasksBucket(c.tasks.length) });
    await logEvent(env, { event_type: 'homecard_created', source: PLAN_SOURCE, meta });
  }
  const base = appUrlOf(env);
  return json(200, { ok: true, viewUrl: `${base}/card/${view}`, removeUrl: `${base}/api/home-card/remove?token=${manage}`, expiresAfter: addDays(c.backDate, HOME_CARD.EXPIRES_AFTER_DAYS) });
}

// T2.3: POST /api/home-card with a pageType. Up to 2 pages per saved plan; a page is tied to a plan only by that plan's own private link.
async function createHelperPage(body, env, { now }) {
  if (!helperPagesEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  const v = validatePage(body, now.toISOString().slice(0, 10));
  if (!v.ok) return json(400, { ok: false, error: v.error, secret: v.secret === true });
  await ensureHomeCardTable(env);
  let tripPlanId = null;
  if (typeof body.planView === 'string' && body.planView) {
    try {
      const pr = await env.DB.prepare('SELECT id, confirmed_at, stopped_at FROM trip_plans WHERE view_token_hash = ?').bind(await hashViewToken(body.planView)).first();
      if (pr && pr.confirmed_at && !pr.stopped_at) tripPlanId = pr.id;
    } catch { /* no trip_plans table yet: the page stays unlinked */ }
  }
  if (tripPlanId) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM home_cards WHERE trip_plan_id = ? AND removed_at IS NULL').bind(tripPlanId).first();
    if ((n?.n || 0) >= HELPER_PAGES.MAX_PER_PLAN) return json(400, { ok: false, error: `A plan can have up to ${HELPER_PAGES.MAX_PER_PLAN} helper pages.` });
  }
  const view = newSecret(); const manage = newSecret(); const c = v.page;
  await env.DB.prepare(
    `INSERT INTO home_cards (view_hash, manage_hash, plan_id, leave_date, back_date, tasks_json, notes_json, expires_at, created_at, page_type, sections_json, trip_plan_id)
     VALUES (?, ?, NULL, ?, ?, '[]', '[]', ?, ?, ?, ?, ?)`
  ).bind(await hashSecret(view), await hashSecret(manage), c.leaveDate, c.backDate, addDays(c.backDate, HOME_CARD.EXPIRES_AFTER_DAYS), now.toISOString(), c.pageType, JSON.stringify(c.sections), tripPlanId).run();
  const base = appUrlOf(env);
  return json(200, { ok: true, viewUrl: `${base}/card/${view}`, manageToken: manage, removeUrl: `${base}/api/home-card/remove?token=${manage}`, expiresAfter: addDays(c.backDate, HOME_CARD.EXPIRES_AFTER_DAYS) });
}

// T2.3: POST /api/home-card/update { token, sections }. The manage token belongs to one page; the helper's link shows the change at once.
export async function handleCardUpdate(request, env, { now = new Date() } = {}) {
  if (!helperPagesEnabled(env)) return json(404, { ok: false, error: 'Not found' });
  if (!env.DB) return json(503, { ok: false, error: 'Home cards are not available right now.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: 'Invalid request.' }); }
  const token = typeof body?.token === 'string' ? body.token : '';
  if (!TOKEN_SHAPE.test(token)) return json(400, { ok: false, error: 'That link is not valid.' });
  await ensureHomeCardTable(env);
  const r = await env.DB.prepare('SELECT view_hash, page_type, removed_at, expires_at FROM home_cards WHERE manage_hash = ?').bind(await hashSecret(token)).first();
  if (!r || r.removed_at || !r.page_type || r.expires_at < now.toISOString().slice(0, 10)) return json(404, { ok: false, error: 'That link is not valid, or the page is no longer active.' });
  const v = validateSections(r.page_type, body.sections);
  if (!v.ok) return json(400, { ok: false, error: v.error, secret: v.secret === true });
  await env.DB.prepare('UPDATE home_cards SET sections_json = ? WHERE view_hash = ?').bind(JSON.stringify(v.sections), r.view_hash).run();
  return json(200, { ok: true });
}

// GET shows a button (a mail scanner or a link preview must not remove a card); POST removes.
export async function handleCardRemove(request, env, { now = new Date() } = {}) {
  if (!homeCardEnabled(env) && !helperPagesEnabled(env)) return new Response('Not found', { status: 404 });
  const url = new URL(request.url);
  let token = url.searchParams.get('token') || '';
  if (request.method === 'GET') {
    const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Remove your Home card</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:2rem auto;padding:0 1rem"><h1>Remove your Home card</h1><p>The link you shared will stop working right away.</p><form method="post" action="/api/home-card/remove?token=${esc(token)}"><button type="submit" style="font-size:1rem;padding:.7rem 1.2rem">Remove the card</button></form></body></html>`;
    return new Response(page, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } });
  }
  if (!token) { try { token = String((await request.clone().json())?.token || ''); } catch { /* no body */ } }
  const wantsHtml = (request.headers.get('Accept') || '').includes('text/html');
  const done = (ok, msg, status) => wantsHtml
    ? new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Home card</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:2rem auto;padding:0 1rem"><p>${esc(msg)}</p></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } })
    : json(status, { ok, message: msg });
  if (!env.DB || !TOKEN_SHAPE.test(token)) return done(false, 'That link is not valid.', 400);
  await ensureHomeCardTable(env);
  const r = await env.DB.prepare('SELECT view_hash, removed_at FROM home_cards WHERE manage_hash = ?').bind(await hashSecret(token)).first();
  if (!r) return done(false, 'That link is not valid, or the card has already been deleted.', 404);
  if (!r.removed_at) {
    // The content is cleared, not just hidden.
    await env.DB.prepare("UPDATE home_cards SET removed_at = ?, tasks_json = '[]', notes_json = '[]', sections_json = NULL WHERE view_hash = ?").bind(now.toISOString(), r.view_hash).run();
  }
  return done(true, 'Your Home card has been removed. The link you shared no longer works.', 200);
}

// ---- the page the keeper sees ----

function dayLabel(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function renderCardHtml(card) {
  const daily = card.tasks.filter((t) => t.when === 'daily');
  const byDay = new Map();
  for (const t of card.tasks.filter((x) => x.when !== 'daily')) { if (!byDay.has(t.when)) byDay.set(t.when, []); byDay.get(t.when).push(t); }
  const days = [...byDay.keys()].sort();
  const list = (items) => `<ul>${items.map((t) => `<li>${esc(t.text)}</li>`).join('')}</ul>`;
  const parts = [];
  if (daily.length) parts.push(`<section><h2>Every day</h2>${list(daily)}</section>`);
  for (const d of days) parts.push(`<section><h2>${esc(dayLabel(d))}</h2>${list(byDay.get(d))}</section>`);
  const notes = card.notes.length
    ? `<section><h2>If something goes wrong</h2><dl>${card.notes.map((n) => `<dt>${esc(n.label)}</dt><dd>${esc(n.text)}</dd>`).join('')}</dl></section>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<title>Home card</title>
<link rel="stylesheet" href="/brand/tokens.css"><link rel="stylesheet" href="/brand/fonts.css">
<style>
/* K-C2: the keeper register (Brand v1 5.6): a plain card, 20 px text, the small mark only, no offers, printable. */
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font-body);font-size:var(--text-lg);line-height:1.5}
.card{max-width:40rem;margin:var(--space-5) auto;padding:var(--space-5) var(--space-5) var(--space-6);background:var(--card);border:1px solid var(--line);border-radius:var(--radius)}
.mark{width:28px;height:28px;display:block;margin:0 0 var(--space-3)}
h1{font-family:var(--font-display);font-weight:500;font-size:var(--text-xl);margin:0 0 var(--space-1)}
h2{font-family:var(--font-display);font-weight:500;font-size:var(--text-lg);margin:var(--space-5) 0 var(--space-1)}
ul{margin:var(--space-1) 0;padding-left:1.3rem}li{margin:var(--space-2) 0}
dt{font-weight:600;margin-top:var(--space-3)}dd{margin:var(--space-1) 0 0}
.sub{color:var(--ink-2);font-size:var(--text-md)}
.print{margin:var(--space-4) 0}button{font:inherit;min-height:44px;padding:var(--space-2) var(--space-4);background:var(--sage);color:var(--on-sage);border:0;border-radius:var(--radius);cursor:pointer}
@media print{body{background:white;color:black}.card{border:0;margin:0;padding:0;background:white}.print{display:none}.sub{color:black}}
</style></head><body>
<main class="card">
<svg class="mark" viewBox="0 0 44 44" role="img" aria-label="Sparkfare"><path d="M8,8 L8,36 L30,36 L27,29 L30,22 L27,15 L30,8 Z" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="18" cy="22" r="3.5" fill="var(--spark)"/></svg>
<h1>Home card</h1>
<p class="sub">From ${esc(dayLabel(card.leaveDate))} to ${esc(dayLabel(card.backDate))}.</p>
<p class="print"><button type="button" onclick="window.print()">Print this card</button></p>
${parts.join('\n')}
${notes}
<p class="sub">This page is private. It stops working a week after they are back.</p>
</main>
</body></html>`;
}

// T2.3: the helper's page. Plain text sections only: no links, no buttons that lead anywhere, no partner content, no offers.
export function renderPageHtml(page) {
  const title = page.pageType === 'pet' ? 'Pet care notes' : 'Home notes';
  const body = page.sections.map((x) => `<section><h2>${esc(x.label)}</h2><p>${esc(x.text)}</p></section>`).join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<title>${title}</title>
<link rel="stylesheet" href="/brand/tokens.css"><link rel="stylesheet" href="/brand/fonts.css">
<style>
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font-body);font-size:var(--text-lg);line-height:1.5}
.card{max-width:40rem;margin:var(--space-5) auto;padding:var(--space-5);background:var(--card);border:1px solid var(--line);border-radius:var(--radius)}
h1{font-family:var(--font-display);font-weight:500;font-size:var(--text-xl);margin:0 0 var(--space-1)}
h2{font-family:var(--font-display);font-weight:500;font-size:var(--text-lg);margin:var(--space-4) 0 var(--space-1)}
p{margin:var(--space-1) 0;white-space:pre-wrap}.sub{color:var(--ink-2);font-size:var(--text-md)}
@media print{body{background:white;color:black}.card{border:0;margin:0;padding:0;background:white}.sub{color:black}}
</style></head><body><main class="card">
<h1>${title}</h1>
<p class="sub">From ${esc(dayLabel(page.leaveDate))} to ${esc(dayLabel(page.backDate))}.</p>
${body}
<p class="sub">This page is private. It stops working a week after they are back.</p>
</main></body></html>`;
}

const pageHeaders = { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
export function inactivePage() {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Home card</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:2rem auto;padding:0 1rem"><p>${INACTIVE_MESSAGE}</p></body></html>`, { status: 404, headers: pageHeaders });
}

// GET /card/<token>. An unknown, expired and removed card all look the same, so a guess learns nothing.
export async function handleCardView(request, env, token, { now = new Date(), logEvent = null } = {}) {
  if (!homeCardEnabled(env) && !helperPagesEnabled(env)) return new Response('Not found', { status: 404 });
  if (!env.DB || !TOKEN_SHAPE.test(token || '')) return inactivePage();
  await ensureHomeCardTable(env);
  const r = await env.DB.prepare('SELECT * FROM home_cards WHERE view_hash = ?').bind(await hashSecret(token)).first();
  if (!r || r.removed_at || r.expires_at < now.toISOString().slice(0, 10)) return inactivePage();
  if (r.page_type) {
    if (!helperPagesEnabled(env)) return inactivePage();
    let sections = [];
    try { sections = JSON.parse(r.sections_json || '[]'); } catch { return inactivePage(); }
    return new Response(renderPageHtml({ pageType: r.page_type, leaveDate: r.leave_date, backDate: r.back_date, sections }), { status: 200, headers: pageHeaders });
  }
  if (!homeCardEnabled(env)) return inactivePage();
  if (logEvent && request.method === 'GET') {
    await logEvent(env, { event_type: 'homecard_open', source: PLAN_SOURCE, meta: planEventMeta('homecard_open', {}) });
  }
  let tasks = []; let notes = [];
  try { tasks = JSON.parse(r.tasks_json); notes = JSON.parse(r.notes_json); } catch { return inactivePage(); }
  return new Response(renderCardHtml({ leaveDate: r.leave_date, backDate: r.back_date, tasks, notes }), { status: 200, headers: pageHeaders });
}

// Daily housekeeping: delete a card the day after it expires, and any removed card straight away.
export async function purgeHomeCards(env, { now = new Date() } = {}) {
  if ((!homeCardEnabled(env) && !helperPagesEnabled(env)) || !env?.DB) return { ok: true, skipped: true };
  await ensureHomeCardTable(env);
  const cutoff = addDays(now.toISOString().slice(0, 10), -HOME_CARD.PURGE_AFTER_DAYS);
  const r = await env.DB.prepare('DELETE FROM home_cards WHERE expires_at < ? OR removed_at IS NOT NULL').bind(cutoff).run();
  return { ok: true, deleted: r?.meta?.changes ?? null };
}

// What the evening-before email (G8) says about a plan's card: a count and the expiry, never the content. A card is tied to a plan only
// when plan_id is set (by the signed link on the reminders confirm page); otherwise this returns null.
export async function homeCardSummary(env, planRow) {
  if (!homeCardEnabled(env) || !env?.DB || !planRow?.id) return null;
  await ensureHomeCardTable(env);
  const r = await env.DB.prepare('SELECT tasks_json, notes_json, expires_at FROM home_cards WHERE plan_id = ? AND removed_at IS NULL ORDER BY created_at DESC').bind(planRow.id).first();
  if (!r) return null;
  let t = 0; let n = 0;
  try { t = JSON.parse(r.tasks_json).length; n = JSON.parse(r.notes_json).length; } catch { return null; }
  return { lines: [`Your Home card has ${t} ${t === 1 ? 'task' : 'tasks'}${n ? ` and ${n} ${n === 1 ? 'note' : 'notes'}` : ''}.`, 'The link you shared is the only way to see it. You can remove it any time.'] };
}
