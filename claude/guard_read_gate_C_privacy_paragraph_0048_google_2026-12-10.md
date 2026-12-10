# Guard read · Gate C · privacy paragraph "Saved trip plans and fare watches", migration 0048, Google sign-in · D-188 continued
Thu Dec 10, 2026, about 07:30 Israel. Repo read-only clone at `main` `40c1374` (Dec 10 04:34 UTC). Files read: `privacy.html`, `migrations/0048_trip_plans.sql`, `docs/handoff/GATE_C_PRIVACY_DRAFT.md`, `src/planEvents.js`, `src/index.js` (`/api/events`), `planner/*.js`, `wrangler.jsonc`, `state_DECISION_LOG.md`, `docs/handoff/BUILD_STATE.md`. Live: `accounts.sparkfare.com/sign-in` and `/start`.
Short consult: Frame, Ground, Guard, Audit. Convene, Price, Score skipped (data-safety gate; no meter moves). Non-attorney guidance; have a licensed attorney review before anything binding is published.
**Ledger:** last verified Nov 13 (27 days, over the 14-day limit). The owner asked for action on Dec 10 and was told; this read rests on the repo, not on ledger rows.

**Frame (neutral):** Does the privacy paragraph merged in #567 describe what the code stores, so migration 0048 may reach production now and saved plans may be switched on later?

## [Switching to AGENT_PRODUCT_REALITY]
- Owner decisions already in the repo log: D-187 (Gate B, accepted, C1 to C7 carried) and D-188 (Gate C, three entries: terms, four choices, paragraph approved after #566). The project's session state said Gate B was open; it was stale. [E, repo log lines 207 to 211]
- C1 closed: #558 removed the fake Google sign-in. [E]
- `ENABLE_PLANNER_START` "true" since #576 (Dec 9 about 21:01 Israel). `ENABLE_PLANNER_V11`, `ENABLE_PLANNER_HOME`, `ENABLE_TRIP_FARE_WATCH`, `ENABLE_PLAN_REMINDERS` "false"; `ENABLE_DEALS_PAGE` "true" (#577). [E, `wrangler.jsonc`]
- Server routes `/api/plan*`, `/p/<token>`, `/api/plan-reminders/*` exist (T2.1 to T2.6). **The planner page does not call any of them** (`planner/*.js` has no fetch to `/api/plan`), so no plan can be saved from `/start` today. [E]
- Migration 0048 is two `CREATE TABLE IF NOT EXISTS` and two indexes, additive. 0049 (ALTER on `home_cards`) and 0050 (reminder log) are built but not approved by D-188. [E]
- Clerk production already offers "Continue with Google" at `accounts.sparkfare.com/sign-in`; that page shows no Terms or Privacy link (item 188 still true). [E, Hub read Dec 10]

## [Switching to AGENT_LEGAL_COMPLIANCE]
**Result: PASS to apply migration 0048 to production now. CONDITIONAL before saved plans are switched on (`ENABLE_PLANNER_V11` "true").** No FAIL.

Why 0048 can go now: with the flag off and the client not wired, nothing writes to the tables. The privacy paragraph is already live and describes features that are dark, which the owner allowed on Oct 21.

### PASS (checked against code)
| Statement | Check |
|---|---|
| Retention: 30 days after the back date, 180 days after saving if no dates, 7 days if unconfirmed; fare watch 180 days | Matches the Gate C packet section 8 and the columns `delete_after`, `pending_until` [E, schema]; test pins reported by Claude Code [I, not re-run] |
| Deletion: button on the saved plan, stop link deletes at once, fare watch stop link, reminders and helper pages deleted with the plan | Packet section 8 items 2 and 4 [I, #566 not re-read line by line] |
| "never carries your dates, name or email address" (link) | Token is hashed (`view_token_hash`) [E, schema] |
| "not tied to your account, email address or IP address" (planner events) | `/api/events` passes only event type, source, fixed meta and `ua_class` to `logEvent` [E, `src/index.js` near line 5560]. Closes the [U] from C6 about IP and account id. Cloudflare's edge handling stays covered by the Cloudflare paragraph |
| Old line "Sparkfare never stores your address or dates" | Absent from `privacy.html` [E]. The police block in the planner still says it (see P4) |

### CONDITIONAL: edits before V11 is switched on
| # | Where | Problem | Condition |
|---|---|---|---|
| P1 | Planner events sentence ("the activity we log is only an entry page, the worry and answer you chose, a country code, a trip-length range, and counts") | Uses "only" with an incomplete list. `src/planEvents.js` also logs whether the trip is abroad, the ask tone, that an ask was written, that the plan was printed, reminder opt-in and helper-page-created counts, and a bot flag. This is C6, still open | Replace with a complete list, e.g. "the Sparkfare page you came from, the worry and answer you chose, a country code, whether the trip is abroad, a trip-length range, whether you wrote an ask or printed the plan, and counts". Keep "no dates, names or typed text" |
| P2 | Saved-plan list ("the place you chose, your trip dates, how many are travelling, your home airport, your answers to its questions, and which steps you have ticked off") | The plan state also keeps who is going (counts, whether children are coming), the kinds of pet and whether a pet has a special diet, renter and lawn answers, and whether you asked for reminders (`state_json`; packet section 1). A colon-introduced list reads as complete | Add "who is going (a count, and whether children are coming), the kinds of pet you have, and whether you asked for reminders". Do not add pet names (not stored) |
| P3 | "We email you first to confirm, and nothing is kept as a plan until you do" | True only while every save sends the confirmation. **Superseded by the owner's Dec 10 decision to skip confirmation for signed-in verified users; the replacement sentence and conditions are in `guard_read_google_skip_confirmation_email_D-194_2026-12-10.md`** | Use the replacement sentence from that file; code and text ship together |
| P4 | Planner police block: "Sparkfare never stores your address or dates" (Gate B PASS, re-read at T2.1) | False once saved plans store dates | Reword before V11 on: "Sparkfare does not store the city you pick for this check." (the city is never stored, per the packet) |
| P5 | C2, C3, C4 strings on the live `/start` | Still in the code and **visible to anyone with the link since the shadow started**: "✓ Saved for <email>", "Reminders on", "Fare watch on", "Nothing is emailed until saving is switched on" (`render-pass.js` 28 to 31); "Free account", "Live helper pages and your calendar" (`dialogs.js` 160 to 162); "Watching fares. We'll email <email> if they drop." (`questions.js` 630) | Fix now, not at V11. Hide the save box, the account sheet promises and the fare-watch line until the feature behind each is live; say only what is true |
| P6 | C5, `render-checklist.js` 21 | "Confirmed, from your paste" | "From your confirmation" |
| C7 | Full step library | Not read at the time of this file | **Now read: see `guard_read_C7_step_library_kit_links_tips_2026-12-10.md` (CONDITIONAL, K1 to K11)** |

### Google sign-in (conditions for D-194)
1. Real sign-in only, through Clerk, returning to `/start`. No placeholder, no fake "You're in".
2. A planner sign-in creates **no digest subscription and no consent row** for the daily email. The D-081 path subscribes on its own button; the planner must not reuse it.
3. The plan stays in the browser until the save step; nothing about it travels in the sign-in URL (no dates, no email).
4. Confirmation email: amended by the owner on Dec 10; see the skip-confirmation Guard read (S1 to S10).
5. Clerk's form shows no Terms or Privacy link. Owner action in the Clerk dashboard, not code.

### Before saved plans are switched on (all must hold)
Migration 0048 applied and recorded; P1 to P6 done; C7 conditions closed; the save box wired to `/api/plan` with strings Guard-read; the skip-confirmation conditions S1 to S10; the real-phone test the owner owes for Gate E; 0049 and 0050 not needed for saved plans alone and stay unapproved (0049 needs a `PRAGMA table_info(home_cards)` check first; 0050 needs a real staging D1, per D-188 item 5).

## [Switching to AGENT_QUALITY_AUDITOR]
1. Status grounded: PASS (repo `40c1374`, live reads named). 2. Scope: PASS. 3. Statistics: N/A. 4. Legal-adjacent labeled non-attorney: PASS. 5. No fabrication: PASS (each finding cites a file; unread items marked [I]/[U]). 6. Assumptions named: PASS (retention tests not re-run). 7. Conflicts surfaced: PASS (project state vs repo log; live strings vs Gate B binding; "only" vs `planEvents.js`). 8. Attribution intact: PASS. 9. Ledger respected: PASS, no persona reacted. 10 and 11: N/A.
STATUS: PASSED

## Owner decision
None needed for 0048: apply it with the runbook in the handoff. P1 to P6 and the C7 and skip-confirmation conditions gate the switch-on, not the migration.
