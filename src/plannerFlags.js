// Planner flags that more than one module needs (Addendum T). Only the exact string "true" turns anything on.
// ENABLE_PLANNER_START (T4.1): /start, /planner/* and the planner's own events. ENABLE_PLANNER_V11 implies it.
export function plannerStartEnabled(env) {
  return env?.ENABLE_PLANNER_START === 'true' || env?.ENABLE_PLANNER_V11 === 'true';
}
// ENABLE_DEALS_PAGE (T4.2): the deal board at /deals.
export function dealsPageEnabled(env) { return env?.ENABLE_DEALS_PAGE === 'true'; }
