# G6: switch-on for saved plans (NOT APPLIED)

This file is the switch-on change, written out but **not made**. `ENABLE_PLANNER_V11` is `"false"` on this branch on purpose: if the branch merged
with the flag flipped, saved plans would go live without the Hub's "cleared". Make this change in its own PR, opened only after the checklist below is
true, and merged by the owner only after the Hub writes "cleared" under that PR.

## The change (one line in `wrangler.jsonc`)
```diff
-    "ENABLE_PLANNER_V11": "false",
+    "ENABLE_PLANNER_V11": "true",
```
Rollback: set it back to `"false"` and merge (auto-deploys in about a minute). Plans already saved stay in D1 until their delete date; every route answers 404 again.

## What turns on
Saved plans (`POST /api/plan`, confirm, stop, delete, ICS), the private page `/p/<token>`, helper pages v2, planner events under the master flag, the save box
on `/start` (the status route then returns `saving: true`), the verified signed-in save without a confirmation click (D-194), the sign-in sheet's real
"Continue with Google / email" links.

## What stays off (their own flags, all `"false"`)
`ENABLE_PLANNER_HOME`, `ENABLE_TRIP_FARE_WATCH`, `ENABLE_PLAN_REMINDERS`, `ENABLE_PLANNER_PLAIN_LINKS` (S3), `ENABLE_PLAN_RESUME_BAR` (S5), `ENABLE_PLAN_RETURN_SHEET` (S6).
Note: the save box does not offer reminders or fare watch at all yet; wiring them to their routes is separate work, to be done when their flags are considered.

## Checklist (tick each in the PR)
- [ ] Migration 0048 applied to production (owner command) and recorded in `d1_migrations`; `SELECT COUNT(*) FROM trip_plans` returns 0.
- [ ] `scripts/replay-0048.mjs prod_schema.sql` run on the owner's export: clean apply, rollback, re-apply.
- [ ] P0 merged (the `/start` copy is true while saving is off).
- [ ] G2 merged: both save paths tested (`tests/g2_verified_save.test.js`).
- [ ] G3 merged and the Hub has read the exact privacy text. Never ahead of G2.
- [ ] Hub conditions K1 to K11 closed (K5 and K7 on rendered strings).
- [ ] Hub read of the G1 and G2 strings (listed in `docs/handoff/BUILD_STATE.md`, 2026-12-10 entry).
- [ ] Gate E real-phone test by the owner.
- [ ] `/api/planner/status` in production reads as expected after the flip (saving true, the rest false).
- [ ] Rollback tested on a copy.
- [ ] Owner confirms in the Clerk dashboard that email verification is required for sign-up (the verified path trusts Clerk's `verification.status`).
