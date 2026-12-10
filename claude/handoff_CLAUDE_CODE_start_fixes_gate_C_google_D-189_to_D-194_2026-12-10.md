# Handoff to Claude Code · /start fixes, Gate C finish, Google sign-in · 2026-12-10 (rev 2)

**From:** Hub (Sparkfare Design Council). **Owner approval:** D-189 to D-194 (`claude/decision_staged_D-189_to_D-194_start_fixes_google_shadow_2026-12-10.md`), D-187 and D-188 already in the repo log. **Guard reads (the owner copies all Hub files into repo `claude/`):**
- `claude/guard_read_gate_C_privacy_paragraph_0048_google_2026-12-10.md` (P1 to P6)
- `claude/guard_read_C7_step_library_kit_links_tips_2026-12-10.md` (K1 to K11)
- `claude/guard_read_google_skip_confirmation_email_D-194_2026-12-10.md` (S1 to S10)

**Basis:** Hub read-only clone at `main` `40c1374` (Dec 10 04:34 UTC) and live `sparkfare.com/start` and `accounts.sparkfare.com/sign-in` on Dec 10. Re-pull first; line numbers below may have moved. **Rev 2 changes:** P0 gains the kit and legacy-data fixes (K1 to K4, K9); G1, G2 and G3 now carry the owner's "skip the confirmation email for Google users" decision; G6 checklist updated.

## What is true now (so you do not redo it)
- Gate B (D-187) and Gate C (D-188) are accepted and in the repo log. C1 is closed (#558). The Gate C privacy paragraph is live (#567). Deletion routes and reminder purge are merged (#566).
- Live flags: `ENABLE_PLANNER_START` "true" (#576), `ENABLE_DEALS_PAGE` "true" (#577). Off: `ENABLE_PLANNER_V11`, `ENABLE_PLANNER_HOME`, `ENABLE_TRIP_FARE_WATCH`, `ENABLE_PLAN_REMINDERS`.
- **The planner page never calls `/api/plan`.** The server side (T2.1 to T2.6) is built and dark; the save box on `/start` is client-only.
- **Live `/start` shows strings the Gate B Guard read said must not be public** (C2 to C5) and kit claims the C7 read marks (K1 to K3). Fix first (P0).
- Migration 0048 is not applied to production. 0049 and 0050 are built but **not approved** (D-188 approved 0048 only).
- Clerk already offers "Continue with Google" on `accounts.sparkfare.com/sign-in`.

## Standing rules
- Do not flip any flag except where a package says so. `ENABLE_PLANNER_V11` and `ENABLE_PLANNER_HOME` stay "false" until the owner says otherwise after the Hub clears G6.
- Your deny list blocks `wrangler d1 * --remote*`, `npm run migrate*`, deploy and secrets. Keep it. **Do not apply any migration.** The owner does (section "Owner steps").
- **Report first, before building:** how production deploys on merge to `main` (Cloudflare Git integration, a GitHub Action, or `npm run deploy`). `npm run deploy` runs `npm run migrate`, which applies every pending migration including 0049 and 0050. If any merge can trigger that, say so and stop; the owner decides before anything merges.
- Every new user-facing string goes in a "Strings for Guard read" list in the PR description; the Hub reads rendered strings before merge. Referral-copy rules apply. No price predictions. No insurance links.
- Test at 360, 390, 430, 280 and 800 px. Zero console errors. Screenshots. Do not take decision numbers; the Hub assigns them.
- Passive operations: nothing here may need recurring manual work.

## Order
**P0**, then **R0** (docs) in parallel, then **G1, S1 to S4** in parallel, then **G2, G3, S7**, then **S5, S6** dark, then **G5**, last **G6** (PR opened, not merged).

## P0 · Truth patch for the live `/start` (first, small, own PR)
Guard conditions C2 to C6, P4 to P6 and K1 to K4, K9. Until saving by email is wired and switched on, `/start` must say only what is true.
1. `planner/render-pass.js` ~28 to 31: remove "✓ Saved for <email>", "Reminders on: …", "Fare watch on from …" and "Nothing is emailed until saving is switched on". With saving off, hide the email box and the reminder and fare-watch options entirely and show "Your plan stays in this browser." Decide off or on from `/api/planner/status` (T1.9). While saving is on, G2 supplies the real states.
2. `planner/dialogs.js` ~160 to 162: remove "Free account", "Live helper pages and your calendar" and any other promise of an email, a calendar or a private helper link. (G1 puts a plain sign-in sheet back.)
3. `planner/questions.js` ~630: hide "Watching fares. We'll email <email> if they drop." and the "add a fare watch" prompt until `ENABLE_TRIP_FARE_WATCH` is on and the watch is confirmed.
4. `planner/render-checklist.js` ~21: "Confirmed, from your paste" becomes "From your confirmation".
5. Police block (find "never stores your address or dates"): "Sparkfare does not store the city you pick for this check."
6. `planner/kit.js` ~59 perks: same rule, no promise of a feature that is not built.
7. **Kit tile text (`planner/kit.js`), K1 to K4:**
   - "A house-sitter": replace "Free sitters who stay over while you're away." with "Sitters who stay at your home while you're away. Check what the site charges and meet them first."
   - "Spend like a local": replace "A card with no foreign fees and the real exchange rate." with "A card built for spending abroad. Check the fees and exchange rate before you pick."
   - "Parking at <airport>": replace "Lining it up ahead is usually cheaper than driving up." with "Compare options ahead of time."
   - Driver tile "Meets you at arrivals with your name on a sign." and eSIM "keep your number, skip the roaming bill.": use "Some drivers meet you at arrivals. Check the details before you pay." and "Some plans let you keep your number. Check before you buy." (the Hub reads the final text).
8. **Legacy police rows (K9), `planner/places.js` `POL`:** the 9 built-in cities have no source or date. Until T3.4 research replaces them, either show each with its official page and "Checked <date>" (find the pages; do not guess) or stop returning `POL` rows so those cities show "Not in our list yet". Report which you chose. Leave `INFO` and `info()` unused (K10); delete them if nothing imports them.
Tests: update `tests/gate_b_copy_cleanup.test.js` to fail if any of these strings returns while saving is off, and add a test that fails on "usually cheaper", "no foreign fees", "Free sitters" and "never stores your address". Plant three deliberate bugs, each must fail a test.

## R0 · Record (docs only; owner copies the Hub files into repo `claude/`)
Append to `state_DECISION_LOG.md` after D-188, using the Hub's decision file text, one entry each: **D-189** chip row, **D-190** return sheet and resume bar, **D-191** Wallet, **D-192** this handoff, **D-193** the `/start` shadow and `/deals` flip (owner-approved Dec 9 and again Dec 10; add the #576 and #577 commit hashes `7b16034`, `f2aeb57`), **D-194** Google sign-in with item 4 (skip confirmation for verified signed-in users). Add a line under D-188: "owner Dec 10: apply migration 0048 now (owner command); Hub Guard read of the paragraph PASS for the migration, CONDITIONAL P1 to P6 before saved plans are switched on". Update `BUILD_STATE.md` rows.

## G1 · Real Google sign-in (D-194)
Clerk already has Google on. Code only.
- Put the "Continue with Google" and "Continue with email" controls back in the planner sign-in sheet (`planner/dialogs.js`, `planner/main.js`). They open Clerk (`accounts.sparkfare.com/sign-in`, same tab) with a return to `https://sparkfare.com/start`. Use the same Clerk integration the homepage and nav "Sign up" already use; do not add a second auth path.
- Back on `/start`, if signed in, show "Signed in" with the Clerk email and offer "Save this plan to {email}". No placeholder address anywhere. No "You're in" unless a real session exists.
- **Must not** create a digest subscription, a consent row or a `users` row (do not call `ensureUserRow` from this path). The D-081 path (`ENABLE_ALERT_VIA_SIGNUP`, `alert_via_signup`) subscribes on its own button; the planner sign-in must not reuse that attribution. Test: a planner sign-in and a plan save leave no row in the subscription, consent or `users` tables.
- The plan stays in `localStorage` until the person saves. Nothing about the plan, dates or email goes in the sign-in URL.
- Report what Clerk's hosted page shows for Terms and Privacy links (still none, item 188). That is an owner setting.
- Strings for Guard read: the sheet title, button labels and "Save this plan to {email}". Proposed, not approved: "Sign in to Sparkfare" / "Continue with Google" / "Continue with email" / "Not now".

## G2 · Wire the save box to `/api/plan` (closes C2 to C4 for real; carries the skip-confirm rule)
- With saving on (status route says so) the box posts to `POST /api/plan`. Two paths, chosen **by the server**:
  - **Verified signed-in path (S1 to S9 in the Guard file).** The request carries the Clerk session token. The Worker verifies it with `getClerkSession`, asks Clerk whether the primary address is verified (`fetchClerkEmailVerified`), reads the address from Clerk (`fetchClerkEmail`) and **ignores any email in the body**. If all hold and the address matches what the person is saving to, insert the plan with `confirmed_at = now`, `delete_after` by the existing retention rule, and send one transactional "Your plan" email with the private link and the stop link. Return the real result (saved, cooldown, five-open-plans limit). No confirmation click.
  - **Everything else.** No session, unverified address, a Clerk error, or any other address typed (even while signed in): the existing flow, with the existing identical response ("If that address can receive email, we've sent a confirmation. Your plan is kept only after you confirm.") and the 7-day `pending_until`.
- A client flag like `signedIn: true` or an `email` field must never switch the path. Tests: a forged flag with no session takes the confirmation path; a session for A with body email B takes the confirmation path for B; a Clerk error falls back; the verified path leaves no subscription, consent or `users` row; the cooldown and five-plan limit still apply.
- Reminder opt-in posts to `/api/plan-reminders/optin` only when `ENABLE_PLAN_REMINDERS` is on; fare watch only when `ENABLE_TRIP_FARE_WATCH` is on. **Both keep their own confirmation email and are explicit, unticked-by-default choices** (S5). Each option is hidden otherwise.
- With saving off, G2 changes nothing visible beyond P0.
- Tests: no request leaves the page with saving off; with it on, only the fields the privacy paragraph lists are sent (no trip text, no paste, no pet or helper names, no passport expiry, no police city).
- Strings for Guard read: every state, including signed-in: "Save this plan to {email}", "Saved. We've emailed you the link to this plan.", "Delete this plan", "Stop"; not signed in: "Check your email to confirm this plan. Nothing is saved until you do."; different address while signed in: "We'll email that address first to confirm." This package ships dark behind V11 and does not flip anything.

## G3 · Privacy page edits (own PR, the Hub reads the exact text)
Per the Guard files P1 to P3:
- P1: replace the planner-events sentence with a complete list: "the Sparkfare page you came from, the worry and answer you chose, a country code, whether the trip is abroad, a trip-length range, whether you wrote an ask or printed the plan, and counts". Keep "no dates, names or text you typed".
- P2: add to the saved-plan list "who is going (a count, and whether children are coming), the kinds of pet you have, and whether you asked for reminders". No pet names.
- **P3 (changed):** replace "We email you first to confirm, and nothing is kept as a plan until you do." with: "If you are signed in to Sparkfare with a verified email address, we save the plan to that address straight away and email you its private link. If you are not signed in, or you use a different address, we email you first to confirm, and nothing is kept as a plan until you do." If the retention sentence says "7 days if unconfirmed", make clear it covers unconfirmed plans only.
Merge before or with G6, not before the Hub has read the text, and **never ahead of G2** (the paragraph must not describe a path the code does not have, and the code must not take the path without the paragraph).

## G5 · 0048 replay against production's schema (no remote commands)
After the owner runs the read-only export (below), build a local D1 from that schema, apply `migrations/0048_trip_plans.sql`, run the 0048 rollback from `GATE_C_PRIVACY_DRAFT.md` section 5, re-apply, run the full suite. Report: applies cleanly, no table or index conflict, tests green. If `trip_plans` already exists in production with different columns (the Worker creates it inline on first use), say so and stop.

## G6 · Switch-on PR for saved plans (open it, do not merge)
Set `ENABLE_PLANNER_V11` to "true" in `wrangler.jsonc`, with the rollback line (set "false" and merge). Leave `ENABLE_PLANNER_HOME`, `ENABLE_TRIP_FARE_WATCH` and `ENABLE_PLAN_REMINDERS` "false". Put in the description: what turns on (saved plans, helper pages v2, planner events under the master flag, the `/p/<token>` route), what stays off, and the checklist below with a tick per item. **The owner merges it, and only after the Hub writes "cleared" under the same PR.**
Checklist: 0048 applied and recorded · P0 merged · G2 merged (both save paths tested) · G3 merged and Hub-read · Hub C7 conditions K1 to K11 closed (K5 and K7 on rendered strings) · Hub read of G1 and G2 strings · Gate E real-phone test by the owner · `/api/planner/status` reads as expected in production · rollback tested on a copy.

## S1 to S7 (from the owner's 7 items; unchanged)
Live findings were taken at 800 and 375 px on Dec 10. Selectors are from the live DOM.

**S1 Fare cards.** SVG gradient placeholders; at 375 px the 2x2 grid has uneven heights (313 vs 332 px) and row 2 art sits about 10 px off because text wraps differently (`button.fc`, `div.in`). Equal-height cards (grid `grid-auto-rows: 1fr` or flex column with the text block `flex: 1`), fixed art height, clamped sub-lines. Real photo per destination (40 in the ledger), licence allows commercial use, no identifiable people, stored on our storage, `alt`, width and height, lazy-loaded, gradient as fallback, source and licence recorded in the repo. The select must show the airport the copy says ("New York (JFK)") instead of "Choose your airport". No change to fare wording.

**S2 Days stepper.** "One more day" and "One fewer day" (`data-action="bump"`, 44x44 px) change 10 to 11 but the three holiday cards do not change; each whole card is a button (`data-action="use-break"`). Re-rank or re-filter on change, or say plainly nothing better exists at that count. Only "Plan this trip →" starts a plan. Test at 360 and 390 px that tapping the stepper never leaves the section. The owner's device is a Samsung Galaxy S25 Edge; if you can reproduce it, say how.

**S3 Rover and TrustedHousesitters (D-088).** Planner links `search:pet-sitters`, `search:house-sitters` (`planner/plan-links.js` lines 21 to 24) go to Google search. Add plain, unpaid `/out/` rows: `/out/rover` to `https://www.rover.com/` and `/out/trustedhousesitters` to `https://www.trustedhousesitters.com/`, with the existing planner pattern for cookieless click counts and `utm_source=sparkfare`, confirmed kept after redirect. No affiliate tag, no sub_id, no traveler data in the URL; `rel="nofollow noopener noreferrer"` (not `sponsored`). Strings (from the D-088 record): "Hire a local pet sitter on Rover" / "Paid visits, overnight stays or boarding."; "Swap a free stay for pet care on TrustedHousesitters" / "A sitter lives in for free and cares for your pet. You pay a membership fee."; "Swap a free stay for a house sitter on TrustedHousesitters" / "A sitter lives in for free and looks after your home. You pay a membership fee." Beside both: "Sparkfare doesn't vet sitters. Choose someone you trust." Plain names, no logos or ratings, no "recommended" or "trusted" wording. D-088c lane line directly under the links, visible without expanding at 375 px: "Some links go to partners. Sparkfare may earn a commission, at no extra cost to you." (the Hub reads whether that fits a lane that mixes paid and unpaid links). Order never follows payment. Keep Google Maps house-check as a separate option. Rover's service area outside the US is unverified [U]: do not hide the link; report what a non-US test shows. Update the header comment in `plan-links.js` (it says these brands are never named). **The Gate B Guard note stands: Q6 allows plain brand links only after a Hub Guard read of the rendered strings (K7).**

**S4 Calendar file (interim for Wallet).** Client-side `.ics` from the dated steps only; no server write, no account. Hidden until dates are picked. Titles are step titles; no partner links, helper names, addresses or codes in the file; official links allowed. (The server `/api/plan/ics` is for saved plans and stays dark.)

**S5 Resume bar (D-190), dark.** Flag `ENABLE_PLAN_RESUME_BAR` "false". Reads the saved plan from `localStorage` (key seen live: `sparkfare_v13_plan`), "Continue your {destination} plan", with "Not you? Clear". On `/start` first; on `/` only when this flag and `ENABLE_PLANNER_HOME` are both on. Same browser only; say nothing about other devices. try/catch around storage.

**S6 Return sheet (D-190), dark.** Flag `ENABLE_PLAN_RETURN_SHEET` "false". Before opening a partner or fare link (new tab) store a timestamp and the link surface in `sessionStorage`. On `visibilitychange` back to the plan tab after at least 10 s, show a small dismissible sheet offering to save the plan by email, with "Not now". Never before the click, never blocks it, once per plan per session, not if already saved or dismissed. The email save reuses G2 (a signed-in verified person gets the one-tap "Save this plan to {email}" path) and stays hidden while saving is off. Proposed copy for the Guard read only: "Welcome back. Want a link to this plan?" / "Email me the link" / "Not now". Events through the existing path with no email or dates (the Hub reads the payload against P1).

**S7 Chip row (D-189).** For "Lisbon in April for 8 nights. The dog stays with my sister." the screen shows only dates and the dog; the rest sits behind "and 8 more come later". Add one row "Also need to sort any of these?" with chips for unsaid topics from the step library; a tap adds an open item and updates "n still open". Keep the "and N more come later" line. Fold check: measure "Build my plan" at 360x640 and 390x844 on the Lisbon, Japan and Mexico City examples before and after; if the row pushes it past the D-187 length, collapse to one "Add something" button.

## Owner steps for migration 0048 (the owner runs these; Claude Code does not)
1. **Read-only checks and export.** `npx wrangler d1 execute sparkfare-db --remote --command "SELECT name FROM sqlite_master WHERE name IN ('trip_plans','trip_fare_watches','trip_plan_reminders')"` (expect no rows; if rows appear, stop and send them to the Hub). Then `npx wrangler d1 export sparkfare-db --remote --no-data --output=prod_schema.sql` and hand `prod_schema.sql` to Claude Code for G5. [I: the export flags are from wrangler's d1 export command; confirm with `npx wrangler d1 export --help`.]
2. Wait for Claude Code's G5 result (clean apply, tests green) and its answer to the deploy question above.
3. **Apply 0048 only:** `npx wrangler d1 execute sparkfare-db --remote --file=migrations/0048_trip_plans.sql`. **Not** `npm run migrate` and **not** `npm run deploy`: both would also apply 0049 and 0050, which are not approved.
4. **Record it:** `npx wrangler d1 execute sparkfare-db --remote --command "INSERT INTO d1_migrations (name, applied_at) VALUES ('0048_trip_plans.sql', datetime('now'))"` (the form in `migrations_README.md`).
5. **Verify:** `SELECT name FROM d1_migrations WHERE name LIKE '0048%'` returns one row; `SELECT COUNT(*) FROM trip_plans` returns 0.
6. Tell Claude Code, which logs "D-188 continued: 0048 applied <time>" and sets the `BUILD_STATE.md` row. Rollback (only while no wanted data): the three lines in `GATE_C_PRIVACY_DRAFT.md` section 5, flag off first.
Later migrations: 0049 needs `PRAGMA table_info(home_cards)` on production first (ALTER fails on a duplicate column); 0050 needs a real staging D1 (D-188 item 5). Both come back to the Hub for a one-line Guard read; neither is approved.

## Report back
For each PR: number, screenshots at the five widths, console errors, the "Strings for Guard read" list, test counts with the planted-bug results. Plus: the deploy-on-merge answer, the `/out/` redirect results for S3, the S7 fold measurements, G5's result, which K9 option you took, and any place the live DOM or the repo differed from this note.

## Not in this handoff
Apple and Google Wallet passes (owner accounts and saved plans on first), 0049 and 0050, `ENABLE_PLANNER_HOME` and the homepage swap (Gate E), the D-176 connector, D-171 and D-172, an EES awareness step (needs an official source first; K6), photo licence checks beyond S1.
