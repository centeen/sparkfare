// Monthly freshness check for the country guides (G179, D-170: "keep it passive"). It lists facts older than 180 days and official links that
// fail, and emails the owner. It never edits copy. Rides the existing weekly Tuesday trigger on the first Tuesday of the month (no new cron
// trigger, since the account is at its limit), failure-isolated; also POST /api/check-country-guides (admin) for a manual run.
import { staleFacts, STALE_DAYS, isPublished, countryGuidesEnabled, SECTIONS } from './countryGuides.js';

export const MAX_LINKS = 120;
// A site that refuses automated clients is "cannot check", never "broken" (same rule as the rule watcher).
const CANNOT_CHECK = new Set([401, 403, 406, 429, 451, 999]);

export function isFirstTuesday(date = new Date()) {
  return date.getUTCDay() === 2 && date.getUTCDate() <= 7;
}

export function guideLinks(guides) {
  const urls = new Map();
  for (const [slug, g] of Object.entries(guides || {})) {
    if (!isPublished(g)) continue;
    for (const s of SECTIONS) for (const f of g.sections?.[s.id]?.facts || []) {
      for (const u of [f.officialUrl, f.sourceUrl]) if (u && /^https:\/\//.test(u)) { if (!urls.has(u)) urls.set(u, new Set()); urls.get(u).add(slug); }
    }
  }
  return [...urls].map(([url, slugs]) => ({ url, slugs: [...slugs].sort() }));
}

export async function probeLink(url, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(url, { method: 'GET', redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SparkfareLinkCheck/1.0)' }, signal: AbortSignal.timeout(15000) });
    if (res.status >= 200 && res.status < 400) return { state: 'ok', status: res.status };
    if (CANNOT_CHECK.has(res.status)) return { state: 'cannot_check', status: res.status };
    return { state: 'broken', status: res.status };
  } catch (error) {
    return { state: 'broken', status: 0, error: String(error?.message || error).slice(0, 120) };
  }
}

export async function checkGuideFreshness(env, { guides, now = new Date(), fetchImpl = fetch, maxLinks = MAX_LINKS } = {}) {
  const published = Object.fromEntries(Object.entries(guides || {}).filter(([, g]) => isPublished(g)));
  const today = now.toISOString().slice(0, 10);
  const stale = staleFacts(published, today, STALE_DAYS);
  const links = guideLinks(published);
  const todo = links.slice(0, maxLinks);
  const broken = []; const cannotCheck = [];
  for (const l of todo) {
    const r = await probeLink(l.url, fetchImpl);
    if (r.state === 'broken') broken.push({ ...l, status: r.status, error: r.error || null });
    else if (r.state === 'cannot_check') cannotCheck.push({ ...l, status: r.status });
  }
  return { guides: Object.keys(published).length, staleCount: stale.length, stale, linksChecked: todo.length, linksSkipped: links.length - todo.length, broken, cannotCheck, month: today.slice(0, 7) };
}

export function renderGuideFreshness(r) {
  const lines = [];
  lines.push(`Country guide freshness check for ${r.month}: ${r.guides} guides, ${r.linksChecked} links probed.`);
  if (r.stale.length) {
    lines.push('', `Facts older than ${STALE_DAYS} days (${r.stale.length}):`);
    for (const s of r.stale) lines.push(`- ${s.slug} / ${s.section}: checked ${s.asOf}${s.ageDays != null ? ` (${s.ageDays} days)` : ''}  ${s.officialUrl || ''}`);
  }
  if (r.broken.length) {
    lines.push('', `Official links that failed (${r.broken.length}):`);
    for (const b of r.broken) lines.push(`- ${b.url}  status ${b.status || 'no answer'}${b.error ? ` (${b.error})` : ''}  used by: ${b.slugs.join(', ')}`);
  }
  if (r.cannotCheck.length) lines.push('', `Not checkable automatically (the site refuses automated visits, so open them by hand now and then): ${r.cannotCheck.length} links.`);
  if (r.linksSkipped) lines.push('', `${r.linksSkipped} links were not probed this run (limit ${MAX_LINKS}).`);
  lines.push('', 'Nothing was changed. Update the fact in its data file under content/country_guides/guides/ after reading the page.');
  const n = r.stale.length + r.broken.length;
  return { subject: `Sparkfare country guides: ${r.stale.length} stale fact${r.stale.length === 1 ? '' : 's'}, ${r.broken.length} broken link${r.broken.length === 1 ? '' : 's'}`, text: lines.join('\n'), needsAttention: n > 0 };
}

// Runs the check, emails the owner only when something needs attention, records one event per month. `send` is injected (email.js).
export async function runGuideFreshness(env, { guides, now = new Date(), fetchImpl = fetch, send, force = false, dryRun = false } = {}) {
  if (!force && !countryGuidesEnabled(env)) return { ok: true, ran: false, reason: 'ENABLE_COUNTRY_GUIDES is off' };
  const month = now.toISOString().slice(0, 7);
  if (!force && !dryRun && env?.DB) {
    const done = await env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE event_type = 'guide_freshness_checked' AND sub_id = ?").bind(month).first().then((r) => Number(r?.n) || 0, () => 0);
    if (done) return { ok: true, ran: false, reason: `already checked for ${month}` };
  }
  const result = await checkGuideFreshness(env, { guides, now, fetchImpl });
  const rendered = renderGuideFreshness(result);
  if (dryRun) return { ok: true, ran: true, dryRun: true, ...result, subject: rendered.subject, text: rendered.text };
  let sent = false;
  if (rendered.needsAttention && send) {
    const out = await send(env, { subject: rendered.subject, text: rendered.text, html: `<pre style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap;">${rendered.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>` });
    sent = !!(out?.ok && !out.mocked);
  }
  if (env?.DB) {
    try {
      await env.DB.prepare("INSERT INTO events (id, event_type, sub_id, meta) VALUES (?, 'guide_freshness_checked', ?, ?)")
        .bind(crypto.randomUUID(), month, JSON.stringify({ stale: result.staleCount, broken: result.broken.length, cannot_check: result.cannotCheck.length, emailed: sent })).run();
    } catch (error) { console.error('guide freshness: could not record the check', error); }
  }
  return { ok: true, ran: true, sent, ...result, subject: rendered.subject };
}
