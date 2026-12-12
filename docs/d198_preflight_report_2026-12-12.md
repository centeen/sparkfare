# D-198 pre-flight report, 2026-12-12 (read-only; nothing changed, nothing flipped)

Checked against `origin/main` at `0ab42acdf`. **Result: two hard stops apply, so no flip PR yet. Stop 1 is unconfirmed and stop 3 is real.** See "Hard stops" at the end.

## 1. The four flags (all `"false"` in `wrangler.jsonc` on main)

| Flag | What it turns on |
|---|---|
| `ENABLE_PLANNER_V11` | Saved plans: `POST /api/plan`, `/api/plan/confirm`, `/stop`, `/ics`, `/done`, `/p/<token>` view (`src/tripPlans.js:39`); helper pages v2 (`homeCard.js:31`); trip reminders and fare-watch routes (each also needs its own flag); the planner's event logging (`index.js:5574`); `/api/planner/status` reports the full set. Other planner flags already `"true"`: `ENABLE_PLANNER_START`, `ENABLE_PLANNER_HOME`, `ENABLE_DEALS_PAGE`. |
| `ENABLE_PLAN_REMINDERS` | Planner reminder emails (`tripReminders.js:24`, needs V11 too): 1 to 3 emails by trip length from saved plans. Also the older per-item G7 reminders (`planReminders.js:56`), which **also need `ENABLE_LEAVE_BY_PLAN`**. |
| `ENABLE_HOME_CARD` | The older Home card: `/api/home-card`, `/card/<token>`, remove link (`homeCard.js:42`). **Also needs `ENABLE_LEAVE_BY_PLAN`.** |
| `ENABLE_PASSPORT_CHECK` | `/passport` page, `/api/passport-check/status`, passport fields in `/plan` (`index.js:5118`, `6667`). Needs nothing else. |

## 2. Dependencies

- **`ENABLE_LEAVE_BY_PLAN` is `"false"` and is needed for `ENABLE_HOME_CARD` and for the older `ENABLE_PLAN_REMINDERS` path.** With only the four flipped: `homeCardEnabled()` and `planRemindersEnabled()` stay false, `/api/planner/status` reports `homeCard: false` and `reminders: false` for the legacy paths, and `/api/home-card` and `/api/plan-reminders/*` keep answering 404. Per the handoff I did **not** assume that flag; the owner decides. It also switches on `/plan`, `/api/leave-by-plan` and the entry blocks, a bigger change than the four.
- **What does work with just V11 + `ENABLE_PLAN_REMINDERS`:** the saved-plan routes, the planner reminder cadence (`runTripReminders`, in the daily run) and the helper pages v2 (V11 only).
- **Secrets:** `UNSUBSCRIBE_SECRET` (set in production per CLAUDE.md; `runTripReminders` skips without it) and the Resend key. Not re-verified today.
- **Migration 0048 (`trip_plans`):** I could not read production `d1_migrations`; the read-only remote query was blocked in this session. The owner can run:
  `node node_modules/wrangler/bin/wrangler.js d1 execute sparkfare-db --remote --command "SELECT name FROM d1_migrations WHERE name >= '0048' ORDER BY name"`
  Note: `ensureTripPlanTables` creates `trip_plans` and `trip_plan_reminders` itself (`CREATE TABLE IF NOT EXISTS`, `tripPlans.js:41`), so a missing 0048 would not make saves fail, only leave the bookkeeping out of step. 0049 (`home_cards_v2`) and 0050 (`trip_plan_reminders`) are in the repo; I cannot tell if they are applied.

## 3. Save wiring

**G2 is not merged.** G1 (Google sign-in), P0 (copy while saving is off), G2 (save wiring) and G3 (privacy edits) are on branches `d192/g1-google-signin`, `d192/g2-save-wiring`, `d192/g3-privacy-edits` (and S5, S6 on top), not on main. On main, `planner/` has no call to `/api/plan` at all, and the pass page's save box (`planner/render-pass.js:24`) reads "Keep this plan. Your plan stays in this browser." with no email field. So with V11 on and G2 unmerged, **a visitor sees no Save to press, nothing fails and nothing claims a save**; the saved-plan routes are live but nothing in the UI reaches them. Flipping V11 alone therefore gives no visible saving.

## 4. Privacy text

**G3's P1 to P3 are not on main** (commit `d2df7adff` is on `d192/g3-privacy-edits`). The Guard-read source file `claude/guard_read_gate_C_privacy_paragraph_0048_google_2026-12-10.md` is **not in the repo**, so I cannot show the exact P1 to P3 text. Live today (`privacy.html`):
- Planner events: "If you use the trip planner (`/start`), we log only coarse tokens: which pre-trip worries you chose, which answer you picked, a country code, a trip-length range and counts. We never log dates, names, places, your typed sentence, a pasted confirmation or a message you write, and these entries are not tied to your account."
- Saved plans (Gate C paragraph, #567): "If you save a trip plan, Sparkfare keeps your email address and the details of the plan ... It does not keep the text you typed to describe your trip, pet or helper names, or any passport detail. We email you first to confirm, and nothing is kept as a plan until you do ... If you ask for reminders, we send one to three emails ... You can also delete a plan at any time ... If you make a page for someone helping you, ... we refuse door, alarm, gate and Wi-Fi codes, it is hidden from search engines, and it is deleted a day after it expires."
- The leave-by plan, reminders, Home card and passport paragraph (G6 to G9) is also live and matches the code I read.

So PR A is needed per the handoff, but only the owner can supply the Guard-approved P1 to P3 text.

## 5. Reminders

- **Opt-in:** the older opt-in box in `plan.html` is hidden until the plan's status route allows it, and sends nothing until confirmed; the confirm link's button POSTs (a scanner that opens it changes nothing). The planner's own `remind` state defaults to unset (`planner/state.js`), but the planner has no reminder UI wired on main. Whether the checkbox is unticked by default in the shipping UI could not be shown.
- **Confirmation email first:** yes for both the older plans (`planReminders.js`) and saved plans (`sendTripPlanConfirmEmail`, nothing kept until confirmed).
- **Unsubscribe and postal line:** reminder sends go through `sendPlanReminderEmail` and the email guard (suppression, `List-Unsubscribe`), with a stop link. The postal-address rule applies to non-transactional mail (`emailCompliance.js`); **I did not verify that each reminder email carries the postal line**, so treat that as open.
- **Cron:** `runPlanReminders` and `runTripReminders` run inside the daily scheduled run, cron `0 8 * * *` (`index.js:6217`, `6223`, under the same `recipients` guard as the digest). "You're set" emails run from the `30 3 * * *` and hourly `30 * * * *` triggers.

## 6. Passport check

- 34 country rules (`PASSPORT_RULES`): 33 `active`, 1 `held` (`passport-EG`, Egypt, kind `check`). **Every rule has `sourceUrl` and `asOf`; none is missing.** All `asOf` dates are 2026-10-16 (two months old). `ENABLE_RULE_WATCHER` is `"false"`, so no change detection runs.
- Each active rule carries a State Department quote and page date; the check asks only for expiry month and year (privacy text and `checkPassport`), never a passport number, and runs in the visitor's browser (nothing stored for guests; `/api/leave-by-plan` ignores an expiry).
- **ETIAS** is `not_yet_required` ("Not required yet; the EU has not set a start date"), source `travel-europe.europa.eu/en/etias`, `asOf` 2026-10-16, no date shown.
- Other leave-by rules without a source URL (the five `home-*` suggestions, `destination-phone-data`) are advice items with no date.

## 7. Home card

- **URL:** `/card/<token>`; the token is 192 random bits and only its hash is stored. Helper pages v2 are the V11 equivalent.
- **Page shows:** the traveler's tasks and notes and the days of the trip; there is no address field and codes and passwords are refused. Dates are in the card's content (days of the trip); no names or addresses are collected.
- **Indexing:** `noindex,nofollow,noarchive` meta and `X-Robots-Tag`, `Cache-Control: no-store`, no-referrer.
- **Deleting:** the traveler can remove it any time with a second secret link; it expires 7 days after the back date and is purged the day after.
- **Partner links:** none (no links at all, no signup prompt; `homeCard.js` header and tests). Note for PR D: its "Start a plan" link would be the first link on the helper page, so the existing "no links" tests need updating deliberately.

## Hard stops (the handoff's list)

1. **Migration 0048 applied?** Unconfirmed (my read was blocked). Not a functional risk because the code creates the tables, but the handoff says report and wait.
2. **A save would fail or claim success:** No. There is no save UI on main, so nothing can fail or falsely succeed. The catch is that flipping V11 gives no visible saving until G2 merges.
3. **Privacy page would describe something different from the code:** The page matches what main's code stores. P1 to P3 are not live, and the handoff makes them a precondition (PR A). I can't write them: the Guard-read file is missing.
4. **Reminder without confirmation or unsubscribe link:** None found. Postal-line check not done.
5. **Passport rule showing a date without source and as-of:** None.
6. **Home card partner link or indexable:** No.

## Decisions needed from the owner

1. **`ENABLE_LEAVE_BY_PLAN`:** flip it too (so `ENABLE_HOME_CARD` and the older reminders work), or leave it off and accept that those two flags do nothing for now? I will not flip it without your word.
2. **Merge G1 to G3 first?** Without G2 the flip gives no saving. G1 to G3 are on branches, with S5 and S6 stacked on them.
3. **Guard-read file:** send `guard_read_gate_C_privacy_paragraph_0048_google_2026-12-10.md` (or the P1 to P3 text) for PR A.
4. **Run the migration query** above, or tell me 0048 to 0050 are applied.
