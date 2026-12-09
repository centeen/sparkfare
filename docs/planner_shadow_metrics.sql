-- Planner /start shadow: the Section 12.1 numbers (Addendum T). Read-only.
-- Run against production D1 with the shadow's start date, for example:
--   wrangler d1 execute sparkfare-db --remote --command "<this query with :from replaced by '2026-12-09'>"
-- (replace every :from). The shadow began 2026-12-09; read it after two weeks (about 2026-12-23). There is no baseline and no pass line:
-- record the numbers, do not judge them before the owner sets one.
--
-- Rows: metric, n (a count) and per_100_plans (n per 100 finished plans, blank for the base counts).
--   starts            planner_start       opened /start (any entry source)
--   plans             planner_plan        finished a plan
--   questions         planner_question    one worry answered (a tap on a fixed answer)
--   asks              planner_ask         opened or used the "ask someone" draft (helper loop, first half)
--   prints            planner_print       printed the plan
--   partner_clicks    outbound_click, source 'planner': a partner link clicked from the plan (the "leave meter")
--   reminder_optins   reminder_optin      asked for reminders
--   starts_from_<src> planner_start by where the visitor came from
-- Limits to know (read before quoting a number)
--   * Events carry no visitor or session id, so nothing can be paired per person: every ratio is plans divided by starts in the same
--     period, not a per-visitor funnel. "Typed versus tapped" is not recorded: planner_plan has no field for it; questions per plan is
--     the closest signal of tapping.
--   * Confirmed saves, helper pages made and reminder opt-ins need ENABLE_PLANNER_V11, which is off during the start-only shadow, so
--     those rows read zero. They are shown so the gap is visible, not because zero means no interest.
--   * Events flagged as bots (ua_class = 'bot') are left out everywhere. Older rows with no class still count.
--   * Plans run in the visitor's browser and only finished plans are counted, so plans understates people who looked and left.
WITH e AS (
  SELECT event_type, source, json_extract(meta, '$.src') AS src
  FROM events
  WHERE ts >= :from
    AND COALESCE(json_extract(meta, '$.ua_class'), '') != 'bot'
    AND (event_type IN ('planner_start', 'planner_plan', 'planner_question', 'planner_ask', 'planner_print', 'reminder_optin')
         OR (event_type = 'outbound_click' AND source = 'planner'))
),
base AS (
  SELECT
    SUM(event_type = 'planner_start') AS starts,
    SUM(event_type = 'planner_plan') AS plans,
    SUM(event_type = 'planner_question') AS questions,
    SUM(event_type = 'planner_ask') AS asks,
    SUM(event_type = 'planner_print') AS prints,
    SUM(event_type = 'outbound_click') AS partner_clicks,
    SUM(event_type = 'reminder_optin') AS reminder_optins
  FROM e
),
rows AS (
  SELECT 1 AS ord, 'starts' AS metric, COALESCE(starts, 0) AS n, NULL AS per_100_plans FROM base
  UNION ALL SELECT 2, 'plans', COALESCE(plans, 0), NULL FROM base
  UNION ALL SELECT 3, 'plans_per_100_starts', CASE WHEN COALESCE(starts, 0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(plans, 0) / starts, 1) END, NULL FROM base
  UNION ALL SELECT 4, 'questions', COALESCE(questions, 0), CASE WHEN COALESCE(plans, 0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(questions, 0) / plans, 1) END FROM base
  UNION ALL SELECT 5, 'asks', COALESCE(asks, 0), CASE WHEN COALESCE(plans, 0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(asks, 0) / plans, 1) END FROM base
  UNION ALL SELECT 6, 'prints', COALESCE(prints, 0), CASE WHEN COALESCE(plans, 0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(prints, 0) / plans, 1) END FROM base
  UNION ALL SELECT 7, 'partner_clicks', COALESCE(partner_clicks, 0), CASE WHEN COALESCE(plans, 0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(partner_clicks, 0) / plans, 1) END FROM base
  UNION ALL SELECT 8, 'reminder_optins', COALESCE(reminder_optins, 0), CASE WHEN COALESCE(plans, 0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(reminder_optins, 0) / plans, 1) END FROM base
  UNION ALL SELECT 9, 'starts_from_' || COALESCE(src, 'other'), COUNT(*), NULL FROM e WHERE event_type = 'planner_start' GROUP BY src
)
SELECT metric, n, per_100_plans FROM rows ORDER BY ord, metric;
