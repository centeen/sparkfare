# Gate C packet: privacy text for the Hub's Guard read, rollback note, staging run (D-188)

Status (updated after the owner's answers, see section 8): **draft for the Guard read. Nothing here is live.** `privacy.html` is not changed by this packet; the text below goes in only after the Guard read, in its own PR, before or with the migration reaching production. `ENABLE_PLANNER_V11` is `"false"`. Non-attorney text; an attorney should review before anything binding is published.

Owner decision (Dec 9, 2026, Hub recommendation CONDITIONAL GO): accept Gate C on the Hub's terms, and Claude Code drafts the final privacy text. Terms: (1) privacy text Guard-read first; (2) a staging run; (3) approve migration **0048 only**; later T2 migrations come back with their schema and a one-line Guard read; (4) the owner applies migrations, one command, after staging passes; (5) 0048 is additive with a rollback note, privacy text merged before or with the code.

## 1. What the code stores (read from the merged T2.1 to T2.6 code, 2026-12-09)

| Where | What is stored | Kept until |
|---|---|---|
| `trip_plans` (0048) | email; the plan: matched place, country, abroad or not, leave date, nights, month, mode, home airport, number of travelers, kids and family flags, worries, answers, pet **kinds** (never names) and a diet flag, extras, renter, lawn, steps ticked done, confirmations, and whether "Remind me" was ticked; the back date; a one-way hash of the private link; created, confirmed and stopped times | Unconfirmed: 7 days. Confirmed: 30 days after the back date (180 days after saving if no dates). Deleted at once with the delete button or the stop link |
| `trip_plan_reminders` (0050, later) | plan id, which of the 1 to 3 reminders, the day it was due, status, when sent | Deleted with the plan, in the same step (fixed, see section 8) |
| `trip_fare_watches` (0048) | email, home airport, destination, month, trip length, last fare emailed, last check and send times | Unconfirmed: 7 days. Confirmed: 180 days after it was set. Cancel link: deleted at once |
| `home_cards` helper pages (0049, later) | the typed sections and notes, the days of the trip, a one-way hash of the helper link and of the edit link, which saved plan it belongs to (up to 2 per plan) | A day after it expires, which is 7 days after the back date; removal clears the text at once |
| `events` (planner) | `planner_start` (entry page), `planner_question` (worry id, answer id), `planner_plan` (trip-length range, country code, abroad, count of worries), `planner_ask` (worry id, tone), `planner_print`, plus `reminder_optin` (range) and `homecard_created` (size range), and a bot/human flag | Existing event retention. Verified in code: planner events carry **no user id, anonymous id, email, IP address, date, name or typed text**: `logEvent` is called with only the event type, the source and that fixed meta (`src/index.js` ~5556, `src/planEvents.js`) |

Never stored: the trip text the visitor typed, a booking paste, pet or helper names, a passport expiry, the police-check city, door/alarm/gate/garage/Wi-Fi codes (every typed field is refused if it looks like one).

## 2. Draft text (replaces nothing; adds one paragraph after "The leave-by plan and the passport check", and one sentence is removed if it still exists)

> **Saved trip plans and fare watches.** If you save a trip plan, Sparkfare keeps your email address and the details of the plan so it can show it to you again: the place you chose, your trip dates, how many are travelling, your home airport, your answers to its questions, and which steps you have ticked off. It does not keep the text you typed to describe your trip, pet or helper names, or any passport detail. We email you first to confirm, and nothing is kept as a plan until you do; a plan you do not confirm is deleted after a week. Your plan has a private link that works for anyone who has it, is hidden from search engines, and never carries your dates, name or email address. If you ask for reminders, we send one to three emails about the steps still open, and every email has a link that stops them and deletes the plan. You can also delete a plan at any time with the button on its page, which removes the plan, its reminders and any helper pages made for it straight away. We delete a plan 30 days after your trip ends, or 180 days after you save it if it has no dates. If you ask us to watch fares for a trip, we keep your email address, your home airport, the destination, the month and trip length, and the last fare we emailed you, check the search data each day, and email you at most once a day. The fare watch has its own stop link, which deletes it straight away, and we delete it 180 days after you set it. If you make a page for someone helping you, it holds what you type into it, we refuse door, alarm, gate and Wi-Fi codes, it is hidden from search engines, and it is deleted a day after it expires, which is a week after you are back, or sooner if you delete the plan it belongs to. When you use the trip planner (`/start`), the activity we log is only an entry page, the worry and answer you chose, a country code, a trip-length range, and counts. These entries have no dates, names or text you typed, and they are not tied to your account, email address or IP address.

Notes for the Guard read:
- "keeps your trip dates" is stated plainly. The old line "never stores your address or dates" is false once plans save; the existing paragraph already says dates are stored when reminders are asked for. This paragraph supersedes it for saved plans.
- "and they are not tied to your account, email address or IP address" is true of the events we write. Cloudflare, our host, still handles IP addresses at its edge; the page's existing Cloudflare paragraph covers that. Guard: decide whether the sentence needs "we do not store".
- No "only" is used about stored fields, because the list above is meant to be complete; if the owner adds a field, the sentence changes with it.
- C6 (entry page, abroad, ask tone, ask and print) is in the last two sentences. `abroad` is "abroad or not" in the log; the draft says "a country code" and omits the abroad flag: say so if the Guard wants it listed.

## 3. Open owner choices (not decided by this draft)
1. **Retention N.** The code uses **30 days after the back date**, the same as the leave-by plan. Confirm 30, or change the code and the text together.
2. **Delete route.** The text promises a link in every email. The saved plan page itself has **no delete button** today. Add one (small T2 follow-up), or keep email-only and keep the text as written.
3. **Fare watch**: 180 days from creation, not from a trip date. Confirm.
4. **`trip_plan_reminders` rows** are not removed when their plan is deleted (a plan's id and due dates would outlive it). Recommend a small fix (delete them in the daily purge) before 0050 is approved; it comes back with its own Guard line.

## 4. Later migrations: one-line Guard reads to return with (not approved by D-188)
- **0049** `home_cards`: three nullable columns (`page_type`, `sections_json`, `trip_plan_id`); adds typed helper-page text and the plan it belongs to. Same retention as G9 cards.
- **0050** `trip_plan_reminders`: plan id, slot, due day, status, sent time; see open choice 4.

## 5. Rollback note for 0048 (additive: two `CREATE TABLE IF NOT EXISTS` and two indexes, no DROP or rewrite of any existing table)
Rollback is safe only while the planner flags are off or the tables hold no wanted data:
```
DROP TABLE IF EXISTS trip_fare_watches;
DROP TABLE IF EXISTS trip_plans;
DELETE FROM d1_migrations WHERE name = '0048_trip_plans.sql';
```
Nothing else references these tables. The Worker also creates them inline on first use, so with the flag on and the migration rolled back they reappear empty; turn the flag off first.

## 6. Staging run
- **Local substitute, done 2026-12-09 by Claude Code:** a fresh local D1 (`wrangler d1 migrations apply sparkfare-db --local`) applied 0001 to 0050 cleanly; the 0048 rollback above dropped both tables; re-applying `migrations/0048_trip_plans.sql` recreated them. Not production, not a real staging.
- **A real staging environment does not exist** (`wrangler.jsonc` has no staging environment or second D1). The Hub's pass criteria need one, or the owner accepts the local run plus the 2,411-test suite as the staging evidence. **Owner choice.**
- If staging is created: apply 0048, set `ENABLE_PLANNER_V11` on in staging only, save a plan and delete it, confirm no date in any URL, event row or log line, and that planner event rows have no `user_id`, `anon_id` or IP. The tests already assert the event shape and the URL rules on in-memory SQLite.

## 7. The owner's one command, after the Guard read and staging (the agent's deny list blocks it)
Apply 0048 only: `npx wrangler d1 execute sparkfare-db --remote --file=migrations/0048_trip_plans.sql`, then record it in `d1_migrations`, **then** merge the privacy PR, then any code that needs the table (flags stay off).

## 8. Owner answers (Dec 9, 2026; D-188) and what was built
1. **Retention:** 30 days after the back date confirmed. A plan with no back date: **180 days after saving** (already the code; the text now says it). A test pins all three shapes (30 days, 180 days, 7 days unconfirmed).
2. **Delete control:** accepted. The saved plan page has a "Delete this plan" button (a POST; opening the link changes nothing). The stop link in every email now also deletes the plan at once (it used to mark it stopped and delete the next day).
3. **Fare watch:** 180 days after it was set, kept in 0048's text; the wording above says exactly that.
4. **Reminder rows:** deleted with their plan, in the same step (`deleteTripPlan`), and by the daily purge, which also removes any orphan reminder row. Helper pages made for a plan are deleted with it too, because they carry its dates. A test pins that a deleted plan leaves zero reminder rows and zero helper pages.
5. **Staging:** the owner accepts the local run plus the test suite for 0048 only, on the Hub's condition: the local DB is built from production's schema export (read-only, the owner runs it), not from replaying migrations, because some live tables were created inline. A real staging D1 is created before 0050, the first migration that deletes across tables. **Still owed from the owner: the read-only schema export.**
6. Still owed: the Hub's Guard read of the exact text above, then the owner applies 0048 (section 7).
