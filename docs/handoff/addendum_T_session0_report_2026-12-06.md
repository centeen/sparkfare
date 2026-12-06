# Addendum T, Session 0: Read-Only Readiness Report

Written Sun Dec 6, 2026 (Antigravity IDE) against `main` at commit `f182a33691f08c61c6723f1860e798c0b6cba629`. Read-only audit: no product code, flags, migrations, `ROADMAP.md`, `package.json`, or `package-lock.json` changed, no emails sent, no partner or fare links clicked, and no remote D1 writes performed.

- **Pre-T0 workspace cleanup:** Local workspace started on `ccr-b99ce4e4-msq4e2` (`ahead 4, behind 8`) with untracked local files (`docs/guard_update_C1_C3_nav_sign_up_PR502_2026-11-07.md`, `docs/hub_read_pack_blog_guard_AB_2026-11-01.md`, `docs/hub_read_pack_hooks_2026-11-01.md`, `docs/metrics/baseline_2026-10-31.md`, and `scratch/*`). All were stashed via `git stash push -u -m "pre-T0 local changes"` (`stash@{0}`) before checking out `main` and pulling `origin/main`.
- **Prototype verified:** `docs/prototypes/sparkfare_prototype_v11_rev24d.html` git blob matches `docs/prototypes/README.md` (`sha256 759adbb3316526035e9eee7551d96918fc8f736105a9e8d1b04b8e418b0d0db7`, 205,107 bytes, 1,445 lines).
- **Decision issue opened:** [#530 — Addendum T: answer Q1 to Q7 before T0](https://github.com/centeen/sparkfare/issues/530) (`owner-decision` label).
- **Overall readiness:** **Ready for T0 once Q1–Q7 are answered** (no T0 blocker found, so no second blocker issue was opened; 14 addendum-vs-code mismatches and guard requirements documented in Section 2 for T0–T4).

---

## 1. Inventory of Files, Routes, Functions & Tables Named in Sections 5 and 6

### 1a. Existing repository files, directories, flags & routes

| Item in Addendum T (Sections 5 & 6) | Status on `main` | Details observed |
|---|---|---|
| `src/data/leaveByRules.js` | **Exists as described** | Exports `LEAVE_BY_RULES` (18 rules), `PASSPORT_RULES` (34 rules), `PASSPORT_PROCESSING`, `ALL_WATCHED_RULES`, `DESTINATION_COUNTRY_MAP`, `COUNTRY_NAMES`, `COUNTRY_SLUGS`, `LEAVE_BY_DESTINATIONS` (40 routes), `checkPassport()`, `buildLeaveByPlan()`, `buildLeaveByIcs()`, `bucketForDays()`, `depthForDays()`. Covers 34 destination countries only (see Section 2 #4). |
| `leave-by-rules.js` (`/leave-by-rules.js`) & `scripts/sync-leave-by-rules.js` | **Exist as described** | Browser mirror copied from `src/data/leaveByRules.js` by `node scripts/sync-leave-by-rules.js`; verified by `tests/leave_by_plan_page.test.js`. |
| `src/ruleWatcher.js` | **Exists with differences** | Exports `runRuleWatcher`, `collectWatchUrls`, `getRuleOverrides`, `listRulesForAdmin`, `keepRuleHeld`, `ruleWatcherEnabled`. Reads top-level `rule.officialUrl`, `rule.sourceUrl`, `rule.asOf` (not nested `rule.source.url` / `rule.link.target`; see Section 2 #6). |
| `src/planReminders.js` | **Exists with differences** | Exports `handlePlanOptin`, `handlePlanConfirm`, `handlePlanStop`, `handlePlanDone`, `runPlanReminders`, `runYoureSetEmails`, `planRemindersEnabled`, `ORIGIN_TIME_ZONES`, `verifyPlanToken`. `planRemindersEnabled(env)` requires **both** `ENABLE_PLAN_REMINDERS === 'true'` and `ENABLE_LEAVE_BY_PLAN === 'true'` (Section 2 #5). |
| `src/email.js` | **Exists with differences** | Exports `sendPlanConfirmEmail`, `sendPlanReminderEmail`, `sendYoureSetEmail`, `sendPtoWindowEmail`, `sendRuleWatcherSummaryEmail`, etc. `sendEmailWithGuard()` exists inside `src/email.js` **but is module-private (not exported)** (Section 2 #8). |
| `src/homeCard.js`, `/card/<token>`, `POST /api/home-card`, `/api/home-card/remove` | **Exist with differences** | Exports `looksLikeSecret`, `validateCard`, `handleCardCreate`, `handleCardView`, `handleCardRemove`, `purgeHomeCards`, `homeCardSummary`, `homeCardEnabled`. Enforces 192-bit tokens, SHA-256 hash-only storage, 7-day post-back expiry, `noindex`/`no-store`. `homeCardEnabled(env)` requires **both** `ENABLE_HOME_CARD === 'true'` and `ENABLE_LEAVE_BY_PLAN === 'true'`; `/api/home-card/remove` is remove-only today (Section 2 #5). |
| `src/planEvents.js` | **Exists with differences** | Exports `planEventMeta`, `planClickMeta`, `CLIENT_PLAN_EVENTS`, `SERVER_PLAN_EVENTS`, `TRIP_BUCKETS`. `POST /api/events` in `src/index.js` gates `CLIENT_PLAN_EVENTS` on `ENABLE_LEAVE_BY_PLAN === 'true'`, `planClickMeta` checks `src === 'away-plan'` and `LEAVE_BY_RULES` ids only, `countryOrNull` rejects `'US'`, and new events must also be registered in `src/events/registry.js` (Section 2 #5, #11). |
| `src/ptoCalendar.js` & `/time-off` (`src/ptoPages.js`) | **Exist with differences** | Exports `holidaysInRange`, `bridgeOpportunities`, `optimize`, `buildPlan`, `buildIcs`, `federalHolidays`, `DESTINATION_FIT`. Lives in `.assetsignore`d `src/` and imports `../content/pto_destination_fit.json` with `{ type: 'json' }`, so browser `planner/` modules cannot import it directly without a browser mirror/sync script. `PTO_ORIGINS` has all 22 US hubs despite an outdated `"15 marketed US origins"` comment (Section 2 #7). |
| `src/ptoWatch.js` | **Exists with differences** | Exports `signPtoWatchToken`, `verifyPtoWatchToken`, `checkPtoWindowWatches`, `collectPtoHits`, `shouldSendAlert`. `collectPtoHits()` queries `pto_window_watches JOIN users` requiring `u.verified_email = 1 AND u.is_subscribed = 1` rather than standalone `email` rows (Section 2 #9). |
| `sparkfare_ranked_deals.json`, `sparkfare_ranked_deals_other_origins.json`, `sparkfare_hourly_ranked_deals.json` | **Exist with differences** | Publicly deployed in `scripts/public-assets.json`. Hold 40 JFK + 880 other-origin records (incl. 40 TLV = 920 routes), **one** cheapest cached itinerary per `(origin, destination)` route—not per travel month (Section 2 #1). |
| Price-history files (`sparkfare_price_history.json`, `sparkfare_price_history_other_origins.json`, `sparkfare_hourly_price_history.json`) | **Exist in git; NOT deployed & no travel month** | Excluded from deployment by `.assetsignore` and banned from `scripts/public-assets.json` (Addendum N, N6). Entries store `{ date, price, found_at, expires_at }` by observation date only (Section 2 #1). |
| `src/index.js`, `GET /api/partners`, `/out/<slug>`, `/out/aviasales`, `0 8 * * *` general cron | **Exist as described** | `GET /api/partners` returns `{ ok: true, partners: [{ slug, name, category, link, blurb }] }` for `status = 'live'`. `/out/<slug>` and `/out/aviasales` log `outbound_click`. `scheduled()` calls `runGeneralJobs(env, 'all')` on `0 8 * * *` (or `HOURLY_CRON` calls `'daily'` + `'recipients'` when `ENABLE_LOCAL_MORNING_SEND === 'true'`). |
| `content/country_guides/`, `src/countryGuides.js`, `src/data/countryGuides.js`, `/blog` (`blog/index.html`) | **Exist with differences** | G179 is already merged and `ENABLE_COUNTRY_GUIDES` is `"true"` on `main`: 16 guides in `COUNTRY_GUIDES` (10 `approved` and live, 6 `pending_review`, 39 of 55 `top50.json` countries unwritten); section ids are `money`, `power`, `language`, `when_to_go`, etc., with `omitted` gaps allowed (Section 2 #13). |
| `accounts.sparkfare.com` (Clerk) | **Exists as external auth endpoint** | Used across nav Sign up links, `account.html`, `sign-in.html`, `alert-via-signup.js`. "Continue with Google" is a Clerk dashboard setting. |
| `scripts/public-assets.json` | **Exists with differences** | Enforced by `tests/asset_allowlist.test.js` for deployable `.json` files (`planner/places.json` must be added here, not `planner/*.js`; Section 2 #3). |
| `wrangler.jsonc` | **Exists as described** | `ENABLE_PASSPORT_CHECK`, `ENABLE_HOME_CARD`, `ENABLE_PLAN_REMINDERS`, `ENABLE_RULE_WATCHER`, `ENABLE_LEAVE_BY_PLAN`, and `ENABLE_LOCAL_MORNING_SEND` are all `"false"`. `ENABLE_PLANNER_V11` does not exist yet (T0.1). `assets.directory` is `"."`, so new dark routes/assets must be listed in `assets.run_worker_first` (Section 2 #3). |
| `claude/handoff_CLAUDE_CODE_ADDENDUM_T_PLANNER_V11_2026-12-06.md` & `docs/handoff/ADDENDUM_T.md` | **Already exist on `main`** | Committed in PR #527 and updated in #528/#529 (Section 2 #2). |
| `docs/prototypes/sparkfare_prototype_v11_rev24d.html` | **Exists as described** | Committed in PR #528 (Section 2 #2). |
| `ROADMAP.md` | **Exists as described** | Ends at step `196`; steps `197` to `223` (Section 15) are available. |
| `index.html`, `privacy.html`, `away-mode.html` (`/away-mode`), `leave.html` (`/leave`), `brand/tokens.css` | **All exist on `main`** | Present and in use. |
| `tests/origin_lists_sync.test.js`, `tests/index_seo.test.js`, `tests/helpers/sqliteD1.js`, `tests/lockfile_npm_compat.test.js` | **All exist on `main`** | `61` `tests/*.test.js` files mention `index.html` (matching T4.3's count). |

### 1b. Planned (not-yet-built) files & routes named in Sections 5 and 6

All of the following were verified **absent on `main`** (and `https://sparkfare.com/start` returns HTTP **404**):
- Browser modules: `planner/state.js`, `planner/reader.js`, `planner/booking.js`, `planner/places.js`, `planner/places.json`, `planner/questions.js`, `planner/steps.js`, `planner/notes.js`, `planner/ask.js`, `planner/kit.js`, `planner/render-*.js`, `planner/speech.js`
- Pages & data: `start.html`, `src/data/planSteps.js` (+ browser mirror and sync script), `src/data/policeChecks.js`, `tests/fixtures/planner/sentences.json`, `migrations/0048_trip_plans.sql`
- Routes: `GET /start`, `GET /api/planner/status`, `POST /api/plan`, `GET/POST /api/plan/confirm`, `GET /p/<token>`, `GET /api/plan/ics`, `POST /api/trip-fare-watch`, `GET/POST /api/trip-fare-watch/confirm`, `GET/POST /api/trip-fare-watch/cancel`, `POST /api/home-card/update`, `GET /deals`

### 1c. Functions, constants & prototype symbols named in Sections 5 and 6

| Symbol | Location | Status | Notes |
|---|---|---|---|
| `checkPassport()`, `PASSPORT_RULES`, `LEAVE_BY_RULES`, `DESTINATION_COUNTRY_MAP`, `COUNTRY_NAMES`, `ALL_WATCHED_RULES`, `buildLeaveByIcs()` | `src/data/leaveByRules.js` | **Exist** | `usps-hold-mail`, `home-water-shutoff`, `etias` exist; `uk-eta` not added yet (T1.6); `buildLeaveByIcs()` UID format differs from T2.6 (Section 2 #12). |
| `looksLikeSecret()` | `src/homeCard.js` | **Exists** | Checks alarm/door/gate/garage/lock/key-box/Wi-Fi secret patterns. |
| `sendEmailWithGuard()` | `src/email.js` | **Exists (unexported)** | Defined at `src/email.js:140`; module-private (Section 2 #8). |
| `src/sendBudget.js`, `src/localMorning.js` | `src/` | **Exist** | Implement Q1 send budget and Q7 local-morning windows. |
| Aviasales link builder | Python only | **No JS builder** | Only `Phase 1 Flight Fetch Script (Step 8).py:78` constructs `https://www.aviasales.com/search/{route}?marker={marker}`; JS wraps `record.booking_link` in `/out/aviasales?url=...` (Section 2 #1). |
| Prototype state & functions (`S`, `trip`, `startOver`, `readWords`, `petHelper`, `ANIMALS`, `EXTRA`, `parseBooking`, `UD`, `NEAR`, `FOREIGN`, `DOMS`, `STATES`, `CODES`, `Q`, `oneQ`, `optByKey`, `fits`, `stepsOut`, `phase`, `dLabel`, `noteSecs`, `noteCard`, `askDraft`, `kit`, `awayStrip`, `renderPlan`, `renderPass`, `renderPrint`, `toggleMic`, `initMic`, `blocks`, `windows`, `HOL`, `faresFor`, `season`, `POL`, `INFO`) | `docs/prototypes/sparkfare_prototype_v11_rev24d.html` | **All exist** | `startOver` and `toggleMic` are assigned on `window` (`window.startOver=...`, `window.toggleMic=...`). `stepsOut()` has **54** `A({...})` step pushes (Addendum T says "about 45"). |

### 1d. Database tables named in Sections 5 and 6

| Table | Status in `migrations/` (`origin/main`) | Details observed |
|---|---|---|
| `partners` | **Exists** (`0002`–`0030`) | PK is `slug`. 18 rows: 13 `live` (`airhelp`, `bounce`, `gocity`, `nordvpn`, `parking-access`, `qeeq`, `rocket-languages`, `timekettle`, `tiqets`, `us-global-mail`, `welcome-pickups`, `wise`, `yesim`), 4 `pending` (`holafly`, `pet-gear`, `petcube`, `rover`), 1 `blocked_legal` (`safetywing`). `TrustedHousesitters` and `HouseSitters America` have no rows (matches Section 8.1). |
| `home_cards` | **Exists** (`0034_reconcile_runtime_tables.sql` & `src/homeCard.js`) | Has all 10 G9 columns (`view_hash`, `manage_hash`, `plan_id`, `leave_date`, `back_date`, `tasks_json`, `notes_json`, `expires_at`, `removed_at`, `created_at`). Lacks v2 columns (`page_type`, `sections_json`, `trip_plan_id`) to be added in `0048`. |
| `away_plans` (plus `away_plan_done`, `away_plan_reminders`) | **Exist** (`0034_reconcile_runtime_tables.sql` & `src/planReminders.js`) | `destination_country TEXT NOT NULL` confirmed; cannot hold domestic trips with null country. |
| `d1_migrations` | **D1 system table** | `BUILD_STATE.md` (2026-11-02) records `0000`–`0047` applied on production. |
| `trip_plans`, `trip_fare_watches` | **Absent** | Planned for `migrations/0048_trip_plans.sql` in T2.1. |

---

## 2. Everything in Addendum T That No Longer Matches the Code (or Omits Repo Guards)

1. **Fare data by month & Aviasales link builder vs `.assetsignore` and URL-privacy rule (T1.8, T2.5, 5.1, 8.1):**
   `sparkfare_price_history*.json` is excluded from deployment by `.assetsignore` and banned from `scripts/public-assets.json` (`tests/asset_allowlist.test.js`, Addendum N N6), and contains `{ date, price, found_at, expires_at }` by observation date (no travel month). `sparkfare_ranked_deals*.json` holds only one cheapest cached itinerary per `(origin, destination)` route (not per travel month). No JS Aviasales search-URL builder exists (`Phase 1 Flight Fetch Script (Step 8).py:78` builds links at fetch time), and generating a search link from visitor-entered travel dates would violate the rule against putting traveler dates in URLs. T1.8/T2.5 should show/watch the route's cached fare from `sparkfare_ranked_deals*.json` (marking if its departure month differs, or showing no fare if absent) and link via the cached `booking_link` (`/out/aviasales?url=...`) or route page.
2. **T0.1 handoff files are already committed (T0.1):**
   `claude/handoff_CLAUDE_CODE_ADDENDUM_T_PLANNER_V11_2026-12-06.md`, `docs/handoff/ADDENDUM_T.md`, and `docs/prototypes/sparkfare_prototype_v11_rev24d.html` are already on `main` (PRs #527–#529). T0.1 only needs `ENABLE_PLANNER_V11: "false"` in `wrangler.jsonc`, `ROADMAP.md` steps 197–223, and `state_DECISION_LOG.md` entries.
3. **Dark-mode static-asset leak risk (`assets.run_worker_first` & `scripts/public-assets.json`) in T0.2 / T1.9 / T2.2 / T4.2:**
   `wrangler.jsonc` sets `assets.directory` to `"."`. Any `start.html` or `planner/*` files in the repo root would be served directly by Cloudflare Assets even while `ENABLE_PLANNER_V11` is `"false"` unless `"/start"`, `"/start.html"`, and `"/planner/*"` (plus `"/p/*"` and `"/deals"`) are added to `assets.run_worker_first` (or `start.html` is rendered from `src/`). Also, `scripts/public-assets.json` only tracks `.json` files (`planner/places.json`), not `planner/*.js`.
4. **UK (`GB`) & broader foreign destination gaps in `src/data/leaveByRules.js` (T1.2, T1.6):**
   `DESTINATION_COUNTRY_MAP`, `COUNTRY_NAMES`, `COUNTRY_SLUGS`, and `PASSPORT_RULES` cover only the 34 countries of the 40 deal routes—omitting `GB` (UK), `FR`, `DE`, `NL`, `IE`, `CA`, `FI` (used in the Lapland example), etc. `ETIAS_COUNTRIES` (`leaveByRules.js:203`) is unexported and lists only 11 of the 30 ETIAS countries. `content/country_guides/top50.json` (55 countries) exists on `main` to help T1.2, while `content/country_guides/passport_records_input.csv` lists the 30 guide countries (including `GB`) still awaiting human-verified `PASSPORT_RULES` quotes.
5. **`ENABLE_LEAVE_BY_PLAN` prerequisite in reused modules (T1.10, T2.3, T2.4):**
   `homeCardEnabled(env)`, `planRemindersEnabled(env)`, and `POST /api/events` (for `CLIENT_PLAN_EVENTS`) all currently require `env.ENABLE_LEAVE_BY_PLAN === 'true'` (`"false"` on `main`). While `ENABLE_LEAVE_BY_PLAN` stays `"false"`, those gates will need `|| env?.ENABLE_PLANNER_V11 === 'true'` (or dedicated v11 wrappers) so planner features work in `/start` shadow without enabling `/plan`.
6. **`src/ruleWatcher.js` field shape mismatch (5.4, T1.3, T3.3):**
   `collectWatchUrls()` and `listRulesForAdmin()` expect top-level `rule.officialUrl`, `rule.sourceUrl`, and `rule.asOf`, whereas Section 5.4's step shape uses nested `source: { url, name, quote, asOf }` and `link: { type, label, target }`. T1.3 / `planSteps.js` needs an adapter or matching top-level fields.
7. **`src/ptoCalendar.js` cannot be imported directly in browser `planner/` modules (T1.7):**
   `src/` is in `.assetsignore`, and `src/ptoCalendar.js` imports `../content/pto_destination_fit.json` with `{ type: 'json' }`. T1.7 needs a pure browser mirror + sync script (same pattern as `scripts/sync-leave-by-rules.js`).
8. **`sendEmailWithGuard()` is not exported from `src/email.js` (5.1, T2.4):**
   Defined at `src/email.js:140` without `export`. Either export it or keep T2 email functions inside `src/email.js`.
9. **`ptoWatch.js` joins `users` rather than being user-table-free (Q3, 5.1, T2.5):**
   `signPtoWatchToken` / `verifyPtoWatchToken` and `shouldSendAlert` are reusable, but `collectPtoHits()` joins `users` (`u.verified_email = 1 AND u.is_subscribed = 1`). T2.5 should follow `away_plans`'s standalone `email` + double opt-in on `trip_fare_watches` (Section 5.6) so watch-only visitors are not subscribed to the daily digest.
10. **`home_cards` already exists in `migrations/0034` & CI requires `schema/schema.snapshot.sql` updates (5.6, T2.1):**
    `migrations/0034_reconcile_runtime_tables.sql` already defines `home_cards` (applied to production 2026-10-24 per `BUILD_STATE.md`), so `CREATE TABLE IF NOT EXISTS home_cards` in `0048` is safe. However, `tests/schema_drift.test.js` requires updating `schema/schema.snapshot.sql` (`node scripts/data/schema-snapshot.mjs write`) with `0048`, and Section 5.6's instruction to run `wrangler d1 execute ... --remote` before writing `0048` is owner-only under `.agents/rules/sparkfare-planner-v11.md`.
11. **Event registry, `'US'` country code, and `src=planner` click attribution (T1.10, T3.1):**
    `tests/event_registry.test.js` requires every T1.10 event (`planner_start`, `planner_question`, `planner_plan`, `planner_ask`, `planner_print`) to be added to `src/events/registry.js`. Also `planEvents.js`'s `countryOrNull()` checks `COUNTRY_NAMES`, which does not contain `'US'` (domestic trips), and `planClickMeta()` only recognizes `src === 'away-plan'` and `LEAVE_BY_RULES` ids—not `src=planner` and `planSteps.js` ids.
12. **`buildLeaveByIcs()` UID format & `daysAfter` post-trip steps (5.4, T2.6):**
    `buildLeaveByIcs()` emits `UID:${item.id}-${cleanDate}@sparkfare.com`, whereas T2.6 specifies `<plan id>-<step id>@sparkfare.com`; and `computeActByDate()` only handles `daysBefore`, not Section 5.4's `{ daysAfter: 1 }` for post-trip steps.
13. **Country guides (G179) already live with partial coverage and different section keys (T3.2):**
    `ENABLE_COUNTRY_GUIDES` is already `"true"` on `main`, with 16 guides in `src/data/countryGuides.js` (10 `approved`, 6 `pending_review`, 39 of 55 countries unwritten). Section keys are `money`, `power` (not `plugs`), `language`, `when_to_go` (not `weather`), and guides can have `omitted` sections. T3.2 must filter with `isPublished(guide)` (`status === 'approved'`) so `pending_review` guides stay dark.
14. **Minor counts, copy ratchet & D-number gap:**
    - Prototype `stepsOut()` has **54** `A({...})` calls (Section 6 T1.3 says "about 45").
    - Rendering `"Aviasales"` in visible planner HTML/JS will require updating `scripts/referral-copy-allowlist.json` (`tests/referral_copy.test.js` / `npm run check:copy`).
    - `state_DECISION_LOG.md` currently ends at `D-067` (2026-11-01), while Hub handoffs and `ADDENDUM_T.md` reference `D-096`, `D-167`, `D-172` (noted on issue #530 for owner confirmation before T0.1).

---

## 3. Next Free Migration Number

- **`0048`** (`migrations/0048_trip_plans.sql`).
- Confirmed `migrations/0000_base_schema.sql` through `migrations/0047_care_sent_at.sql` exist on `main` with no gaps or duplicates (enforced by `tests/schema_drift.test.js`).

---

## 4. `npm ci`, `npm test`, `check:copy`, and `brand-lint` Results on `main` (`f182a33`)

- **`npm ci`** (`npm.cmd ci`, npm `11.17.0`, Node `v24.19.0`): **PASSED** (exit `0`, added 513 packages, `git status` clean; `package-lock.json` untouched).
- **`npm run check:copy`** (`npm.cmd run check:copy`): **PASSED** (exit `0`, `Referral-copy check passed (1049 files scanned).`).
- **`node scripts/brand-lint.mjs`**: **PASSED** (exit `0`, `Brand lint passed.`).
- **`npm test`** (`npm.cmd test`): **HUNG** after `tests/t7_email_guard.test.js` inside `tests/t7b_push.test.js` (which invokes `wrangler`'s `unstable_dev('src/index.js')` and hangs on Windows; `.github/workflows/pr-tests.yml` explicitly excludes `t7b_push`). Cancelled after 180s.
- **CI-equivalent JS suite** (`tests/*.test.js` excluding `tests/t7b_push.test.js`, 237 files): **2,241 tests total — 2,219 passed, 20 skipped** (including the 5 `gate:` subtests in `tests/workflow_schedules.test.js` skipped with `# bash not available` in PowerShell's PATH), **2 Windows-only baseline failures** (both verified passing in Ubuntu CI `pr-tests.yml` run `47637462314` on `f182a3369`):
  1. `tests/blog_index.test.js:52`: `blog/index.html` is checked out with Windows `\r\n` (`core.autocrlf`), whereas `guideIndexBlock(COUNTRY_GUIDES)` generates `\n` (`html.replace(/\r\n/g, '\n').includes(guideIndexBlock(COUNTRY_GUIDES))` returns `true`).
  2. `tests/country_guides.test.js:265`: uses `new URL('../scripts/country-guide-factdiff.mjs', import.meta.url).pathname`, which yields `/C:/...` on Windows instead of `fileURLToPath(...)`.

---

## 5. GitHub CLI (`gh`) & Wrangler Readiness

- **`gh auth status`:** Logged in to `github.com` as `centeen` (keyring, active `true`, `https`, token scopes `'gist', 'read:org', 'repo'`).
- **Repository access (`centeen/sparkfare`):** `permissions: {"admin":true,"maintain":true,"push":true,"triage":true,"pull":true}`.
- **Label & branch rules:** Label `owner-decision` exists (`#E8B930`); `branches/main/protection` returns `404` and `rules/branches/main` returns `[]` (no external review block on self-merging after all CI checks pass under Section 4a).
- **Issue creation verified:** Opened [#530](https://github.com/centeen/sparkfare/issues/530) (`Addendum T: answer Q1 to Q7 before T0`, label `owner-decision`).
- **`wrangler whoami`:** Logged in as `centeen@gmail.com` (Account `ad13089e5556c73ee5ee104940674249`), `d1 (write)` permission present (for Gate C's `npm run migrate` when authorized).
