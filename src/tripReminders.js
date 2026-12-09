// Planner v11 reminder cadence (Addendum T, T2.4; ROADMAP step 214; Q4a). Dark: needs ENABLE_PLANNER_V11 and ENABLE_PLAN_REMINDERS both exactly "true".
//
// Reads the saved plans in trip_plans (T2.1), so domestic trips work (the older away_plans table cannot hold them). A visitor who confirmed a
// saved plan AND ticked "Remind me" (state.remind) gets 1 to 3 emails by trip length: under 8 nights one, a week before; 8 to 29 nights two, a
// week before and the day before; 30 nights or more three, about five weeks before, a week before and the day before. Each email lists only the
// steps still open (not ticked done, not on hold), with the same signed "Mark done" links as the saved plan page. A slot already behind us when
// the plan was confirmed is not sent late. The older per-item reminders (G7, src/planReminders.js) stay as they are for the leave-by plan.
// Reuses sendPlanReminderEmail (send budget, suppression, List-Unsubscribe) and the saved plan's own stop link.
import { addDaysIso, daysBetweenIso } from './data/leaveByRules.js';
import { PLAN_STEPS } from './data/planSteps.js';
import { getRuleOverrides, ruleWatcherEnabled } from './ruleWatcher.js';
import { ensureTripPlanTables, tripPlansEnabled, stepsForPlan } from './tripPlans.js';
import { signPlanToken } from './planReminders.js';
import { sendPlanReminderEmail } from './email.js';

export const TRIP_REMINDERS = {
  LONG_NIGHTS: 30,
  SHORT_NIGHTS: 8,
  CATCH_UP_DAYS: 2,
  MAX_ATTEMPTS: 3,
};

export function tripRemindersEnabled(env) {
  return tripPlansEnabled(env) && env?.ENABLE_PLAN_REMINDERS === 'true';
}

// Days before leaving for each email, earliest first. No nights (or dates) means no emails.
export function reminderOffsets(nights) {
  if (!Number.isInteger(nights) || nights < 1) return [];
  if (nights >= TRIP_REMINDERS.LONG_NIGHTS) return [35, 7, 1];
  if (nights >= TRIP_REMINDERS.SHORT_NIGHTS) return [7, 1];
  return [7];
}

const STEP_IDS = new Set(PLAN_STEPS.map((s) => s.id));

async function ensureTripReminderTable(env) {
  await ensureTripPlanTables(env);
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS trip_plan_reminders (
       plan_id TEXT NOT NULL, slot INTEGER NOT NULL, send_on TEXT NOT NULL,
       status TEXT NOT NULL DEFAULT 'scheduled', attempts INTEGER NOT NULL DEFAULT 0, sent_at TEXT,
       PRIMARY KEY (plan_id, slot))`
  ).run();
}

export async function runTripReminders(env, { now = new Date() } = {}) {
  if (!tripRemindersEnabled(env) || !env?.DB || !env.UNSUBSCRIBE_SECRET) return { ok: true, skipped: true };
  await ensureTripReminderTable(env);
  const todayIso = now.toISOString().slice(0, 10);
  const out = { ok: true, sent: 0, skipped: 0, failed: 0, deferred: 0 };

  const rows = (await env.DB.prepare(
    `SELECT * FROM trip_plans
      WHERE confirmed_at IS NOT NULL AND stopped_at IS NULL AND leave_date IS NOT NULL AND leave_date > ? AND delete_after >= ?`
  ).bind(todayIso, todayIso).all()).results || [];
  const overrides = ruleWatcherEnabled(env) ? await getRuleOverrides(env) : null;
  const appUrl = env.APP_URL || 'https://sparkfare.com';

  for (const row of rows) {
    let state;
    try { state = JSON.parse(row.state_json); } catch { continue; }
    if (state.remind !== true) continue;
    const offsets = reminderOffsets(state.trip?.nights);
    const confirmedOn = String(row.confirmed_at).slice(0, 10);
    for (let slot = 0; slot < offsets.length; slot++) {
      const sendOn = addDaysIso(row.leave_date, -offsets[slot]);
      if (sendOn > todayIso) continue; // not yet
      if (sendOn < confirmedOn) continue; // behind us when the plan was confirmed: never sent late
      const prior = await env.DB.prepare('SELECT status, attempts FROM trip_plan_reminders WHERE plan_id = ? AND slot = ?').bind(row.id, slot).first();
      if (prior && prior.status !== 'scheduled') continue;
      const setStatus = (status, attempts = prior?.attempts || 0) => env.DB.prepare(
        `INSERT INTO trip_plan_reminders (plan_id, slot, send_on, status, attempts) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(plan_id, slot) DO UPDATE SET status = excluded.status, attempts = excluded.attempts`
      ).bind(row.id, slot, sendOn, status, attempts).run();
      if (daysBetweenIso(sendOn, todayIso) > TRIP_REMINDERS.CATCH_UP_DAYS) { await setStatus('missed'); out.skipped += 1; continue; }

      const doneIds = new Set(state.done || []);
      const built = stepsForPlan(state, { todayIso, overrides });
      const open = built.steps.filter((s) => s.status === 'active' && !doneIds.has(s.id) && STEP_IDS.has(s.id));
      if (!open.length) { await setStatus('skipped'); out.skipped += 1; continue; }

      try {
        const items = [];
        for (const s of open) {
          items.push({
            id: s.id, title: s.title, why: s.why, officialUrl: s.officialUrl,
            doneUrl: `${appUrl}/api/plan/done?step=${encodeURIComponent(s.id)}&token=${encodeURIComponent(await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripdone-' + s.id, row.id))}`,
          });
        }
        const stopUrl = `${appUrl}/api/plan/stop?token=${await signPlanToken(env.UNSUBSCRIBE_SECRET, 'tripstop', row.id)}`;
        const result = await sendPlanReminderEmail({ email: row.email, items, stopUrl, bucket: null, now }, env);
        if (result?.deferred) { out.deferred += 1; continue; } // send budget: stays scheduled; the catch-up window decides when it is too late
        if (result?.ok === false) throw new Error(result.error?.message || 'send failed');
        await env.DB.prepare(
          `INSERT INTO trip_plan_reminders (plan_id, slot, send_on, status, attempts, sent_at) VALUES (?, ?, ?, 'sent', ?, ?)
           ON CONFLICT(plan_id, slot) DO UPDATE SET status = 'sent', sent_at = excluded.sent_at`
        ).bind(row.id, slot, sendOn, prior?.attempts || 0, now.toISOString()).run();
        out.sent += 1;
      } catch (error) {
        console.error('Trip plan reminder failed:', error);
        const attempts = (prior?.attempts || 0) + 1;
        await setStatus(attempts >= TRIP_REMINDERS.MAX_ATTEMPTS ? 'failed' : 'scheduled', attempts);
        out.failed += 1;
      }
    }
  }
  return out;
}

// True when a confirmed saved plan with reminders on already covers this trip, so the fixed 14/7/1-day emails are not sent as well.
export async function tripPlanCoversTrip(env, email, country, departureIso) {
  if (!tripRemindersEnabled(env) || !env?.DB || !email || !country || !departureIso) return false;
  try {
    await ensureTripPlanTables(env);
    const rows = (await env.DB.prepare(
      'SELECT state_json FROM trip_plans WHERE email = ? AND destination_country = ? AND leave_date = ? AND confirmed_at IS NOT NULL AND stopped_at IS NULL'
    ).bind(String(email).toLowerCase(), country, departureIso).all()).results || [];
    return rows.some((r) => { try { return JSON.parse(r.state_json).remind === true; } catch { return false; } });
  } catch { return false; }
}
