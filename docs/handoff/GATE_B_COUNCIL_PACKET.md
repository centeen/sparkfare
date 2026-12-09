# Gate B packet for the Design Council (planner v11, Addendum T)

Status: nothing here is live. `ENABLE_PLANNER_V11` is `"false"`; `/start`, `/planner/*` and `/api/planner/status` return 404 in production (checked 2026-12-09 after #556). Packages T1.1 to T1.11 are merged. T2.1 (saved plans, migration 0048) waits for Gate B.

## What the owner decided (2026-12-09, issue #554)
1. Reader accuracy: **accepted**.
2. Phone-screen length: **accepted as measured** (option a).
3. Clean up leftover "(prototype)" and "Countdown": **done** (#556).
4. Fresh persona screenshots: **done** (this PR).
5. Privacy sentence for planner events: **approved**, now in `privacy.html` (this PR).
Decision-log entry: provisional D-187 in `state_DECISION_LOG.md`; **confirm or renumber against your log** (D-185).

## What the Council must still do
**A. Guard read of the planner copy.** Strings to read (all in `planner/*.js`, `start.html`, `src/data/*.js`):
- Addendum T section 9 fixes (T1.3 to T1.5, T1.11).
- Flights card and deals strip (T1.8): "Lowest in our search data from X: $N round trip"; "Search data retrieved N h ago"; "Price can differ on Aviasales. Bags may cost extra."; the sponsored-link line beside Search flights; `start.html` strip subtitle "Lowest round-trip fares in our search data. Not quotes."
- Ask and paste (T1.11): "Written from your plan. Check it before you send. Sparkfare doesn't send it: it goes from your phone. Leave out door and alarm codes."; paste sheet "Already have confirmations?", "Read my confirmation", "What you paste is read on this page and goes nowhere."; code/password warning; footer "Prices come from search data and can differ on the booking site." (links to /disclosure and /privacy).
- Cleanup (#556): "Days to go" (was Countdown); "Saved in this browser. Nothing is emailed yet."; "Saved for <email>" and "Nothing is emailed until saving is switched on."; perks toast "Not available yet."; police block "Check the city's own page for the current rules. Sparkfare never stores your address or dates."
- Known to read: the save box still offers "Email me a link to this plan: Open it on any device, plus a calendar file for your dated steps" and a reminders option. Both are built in T2.x; they are not live while the flag is off.

**B. Privacy sentence (new, `privacy.html`, now says "Last updated: December 9, 2026").** "If you use the trip planner (/start), we log only coarse tokens: which pre-trip worries you chose, which answer you picked, a country code, a trip-length range and counts. We never log dates, names, places, your typed sentence, a pasted confirmation or a message you write, and these entries are not tied to your account." Matches `src/planEvents.js` (tested in `tests/t1_10_events.test.js`). The page is still not legally reviewed.

## Evidence
- Reader (T1.1, 175-sentence corpus): 97.1% fully exact; `said` 98.9%; safety rules 100% (thresholds from D-186: 90 / 95 / 100).
- Screen length at 390 x 844 (average of 3 sentences): first screen 2.43, first question 0.75, plan page 4.17. Prototype's own: 2.12 / 0.82 / 4.04. Original targets (2.15 / 0.70) were missed; owner accepted.
- Screenshots: `docs/handoff/t1_5_personas/` (40 PNGs, re-captured 2026-12-09; persona 1 is a typed sentence, not a paste).
- Tests: full suite 2344 pass at #556; check:copy and brand-lint pass.
- Not verified: axe and viewport audits were not re-run since T1.5; no real-device check; nothing on production.

## After the Council replies
Record the Guard result (and any string edits) in `state_DECISION_LOG.md`; then Gate B is complete and T2.1 can start.
