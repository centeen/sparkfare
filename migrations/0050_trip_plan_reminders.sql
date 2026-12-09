-- 0050: planner v11 reminder cadence (Addendum T, T2.4). Which of a saved plan's 1 to 3 reminder emails have gone out.
-- NOT applied to production: the Worker also creates this table inline on first use (flag off until Gate C), so code works before this runs.
CREATE TABLE IF NOT EXISTS trip_plan_reminders (
  plan_id TEXT NOT NULL,
  slot INTEGER NOT NULL,
  send_on TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT,
  PRIMARY KEY (plan_id, slot)
);
