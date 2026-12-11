# Hand-off for Claude Code: remove Gate E and move the planner to `/` (D-195) · Fri Dec 11, 2026

Owner decision: "remove the conditions in Gate E from the plan. We don't need to wait."

Do these in order. Each is its own PR, and the owner approves each merge. If a merge would run D1 migrations (0049, 0050), say so and stop.

## 1. Truth and chip fixes first
Finish `claude/handoff_CLAUDE_CODE_start_chips_and_truth_patch_2026-12-11.md` (PR #581 plus the "Also needs sorting" chips). This keeps untrue save-box and kit claims off the new front page.

## 2. Docs PR: remove Gate E
Edit `docs/handoff/ADDENDUM_T.md`:
- Section 2: "unchanged until Gate E" becomes "unchanged until the T4.5 flip".
- Q2 row: "(a), switched by the T4.5 flip (D-195)".
- After T4.5, delete the "**Gate E** (section 7)." line.
- Section 7 table, row E: replace the requirement with "Removed Dec 11 (D-195). The flip needs only the owner-approved PR."
- "Real devices" line: "owner on iPhone Safari and Android Chrome soon after the flip".
- 12.2: "1. `/start` on (T4.1). 2. Deal board at `/deals` (T4.2). 3. Homepage flip (T4.5). Each a separate owner-approved PR." Drop the two weeks and the Friday and trip rule.
- Other "Gate E" labels (effort and step tables): "T4.5 flip".

Keep the 12.1 metrics and the 12.3 rollback. Add D-195 to `state_DECISION_LOG.md` (check the number is free) and update `BUILD_STATE.md`.

## 3. Flip PR
Set `ENABLE_PLANNER_HOME` to "true" in `wrangler.jsonc`. Rollback: set "false" and merge. Change no other flag.

**Report before merge:**
- `/` serves the planner with no `noindex`, and with the canonical and title from `src/homePage.js`.
- `/deals` returns 200, is indexable, and its email alert form works.
- Everything the current homepage has that the planner page lacks (at least "Sign up" and the alert form), and any email, sitemap or site link that expects the deal board at `/`.
- Screenshots at 360, 390 and 800 px, with zero console errors.

**Sign-up link:** add one to the planner header only if the owner says yes. If so, use the same link the current homepage uses.
