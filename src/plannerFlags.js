// Planner flags that more than one module needs (Addendum T). Only the exact string "true" turns anything on.
// ENABLE_PLANNER_START (T4.1): /start, /planner/* and the planner's own events. ENABLE_PLANNER_V11 implies it.
export function plannerStartEnabled(env) {
  return env?.ENABLE_PLANNER_START === 'true' || env?.ENABLE_PLANNER_V11 === 'true';
}
// ENABLE_PLANNER_PLAIN_LINKS (S3, D-088): plain unpaid Rover / TrustedHousesitters links in the planner kit.
export function plannerPlainLinksEnabled(env) { return plannerStartEnabled(env) && env?.ENABLE_PLANNER_PLAIN_LINKS === 'true'; }
// ENABLE_PLAN_RESUME_BAR (S5, D-190) and ENABLE_PLAN_RETURN_SHEET (S6, D-190): the planner's own resume bar and the sheet offered on return from a link.
export function planResumeBarEnabled(env) { return plannerStartEnabled(env) && env?.ENABLE_PLAN_RESUME_BAR === 'true'; }
export function planReturnSheetEnabled(env) { return plannerStartEnabled(env) && env?.ENABLE_PLAN_RETURN_SHEET === 'true'; }
// ENABLE_DEALS_PAGE (T4.2): the deal board at /deals.
export function dealsPageEnabled(env) { return env?.ENABLE_DEALS_PAGE === 'true'; }
