# Addendum T: Planner v11 (rev 24d) build plan

> **Amended Dec 7, 2026:** build from prototype v13, not rev 24d. Read `docs/handoff/ADDENDUM_T_AMENDMENT_1_V13.md` first; where they disagree, the amendment wins.

**Status:** PROPOSED. Nothing in this file is approved until the owner answers the decisions in section 3 and records them in `state_DECISION_LOG.md`. The letter "T" is proposed; the Hub may renumber.
**For:** Claude Code, or Antigravity IDE (Orchestrator: Gemini 4 Carbon plans, Gemini 4 Hydrogen implements). Autonomous mode (owner decision, 2026-12-06): the agent merges its own PRs once every required check is green (section 4a). It never deploys by hand; merges to `main` deploy through Cloudflare's build.
**From:** a Claude planning session, Sun Dec 6, 2026, at the owner's request.
**Inputs:** prototype "Sparkfare prototype v11 rev 24" (banner: rev 24d), https://claude.ai/artifact/3X745kceqw2DT3nFivFp2k, saved in the repo as `docs/prototypes/sparkfare_prototype_v11_rev24d.html` (see `docs/prototypes/README.md`); gap analysis "Sparkfare v11 rev 24d: gap analysis and build plan", https://claude.ai/artifact/PtP7JveWac3o9mvoC8xHbk; "Sparkfare · AI opportunity deep dive (rev 23i)", https://claude.ai/artifact/2wccukKsh5v25dqZPaTX5x. Repo read at `main` commit `d5eb347` (2026-12-06 01:37 UTC).
**Lane:** merge train (D-035). Not green-lane: every package touches copy, data, email, privacy or the homepage.

**Where this file goes:** commit unchanged as `claude/handoff_CLAUDE_CODE_ADDENDUM_T_PLANNER_V11_2026-12-06.md` and `docs/handoff/ADDENDUM_T.md` in the T0 docs PR.

---

## 0. Read first

1. Rev 24d makes the pre-trip planner the front door and fares a section of it. It is a **front-end rebuild on an existing backend**, not a rewrite. Reuse the Addendum G (Wave 1) modules before writing anything new (section 5.1).
2. Everything is built **dark** behind one new flag, `ENABLE_PLANNER_V11` (default `"false"`; only the exact string `"true"` turns it on). The live deal board must be unchanged until Gate E.
3. The prototype's **sample data must never ship**: `faresFor()` invents fares from a hash, `POL` is 9 sample cities, `INFO` is about 20 typed-in places, `CODES` and `FOREIGN`/`DOMS` are hard-coded lists. Each is replaced by a sourced or pipeline-backed equivalent (section 8).
4. v1 uses **no language model**. The trip reader, booking reader, one-question rule and ask writer are rules and templates that run in the browser (D-096; the Nov 26 trip-box conditions). Copy must not say "AI" (section 9). A model reader (AI-01) is Wave 2.
5. Stop at every gate (section 7). Each gate is the owner's decision: the agent opens an `owner-decision` issue and waits (section 4a). Merging, testing and paperwork are the agent's.

---

## 1. Summary

| Item | Value |
|---|---|
| Phases | T0 foundation, T1 planner core, T2 keep and come back, T3 services and facts, T4 front door |
| Agent build days (Claude Code) | 32 to 42, plus research for police and destination data |
| Agent build days (Antigravity Orchestrator, auto mode) | about 15 to 25 (estimate, not measured on this repo) |
| Owner hours | 30 to 45 (decisions, Guard reads, copy, device testing, research checks) |
| Calendar | 11 to 14 weeks at about three build days a week; 7 to 10 weeks with Orchestrator. Fixed waits (gates, Guard reads, two weeks at `/start`) do not shrink |
| New flag | `ENABLE_PLANNER_V11` |
| New migration | `0048_trip_plans.sql` (next free number on `main`; re-check before writing) |
| New cron | none (jobs run inside the existing `0 8 * * *` general run) |
| New service or dependency | none |
| ROADMAP rows | steps 197 to 223 proposed (section 15) |

---

## 2. Scope

### In scope (v1)
- Homepage hero: trip box (type, talk, paste a booking), quick taps for 9 worries, example plan, How it works, fares from your airport, vacation-days finder.
- Trip reader and booking reader (browser, rules).
- Plan screen: at most one question up front (AI-02 as rules), one card per raised worry, dates (exact, month, not sure), flights card with real lowest-seen fare and a prefilled search link, passport check, UK ETA and ETIAS lines, police vacation-check finder, "Write the ask" (AI-08 as templates).
- Getaway plan: dated to-do list by phase, at-a-glance status, helper pages, trip kit, destination strip, tips and packing list, print view.
- Keep it: email the plan, saved plan link, reminder emails, add to calendar (`.ics`), per-trip fare watch, Continue with Google (Clerk setting).
- Domestic trips (D-167): passport and entry lines hide; everything else works.

### Out of scope (Wave 2, each needs its own decision)
- Model-based trip reader (AI-01) and plan composer (AI-05).
- Apple Wallet and Google Wallet passes.
- Flight-delay tracking ("Add my flight").
- Plan together / shared editing.
- "Next trip carries over" profile.
- Freeze-forecast conditional line in reminder emails (needs a weather source).
- Forward-your-booking by email (AI-03), reply-to-update (AI-10).

Until Wave 2 ships, the account perks card lists only what exists. The Wallet, delay, plan-together and carry-over perks are removed from v1 copy, not shown as locked.

---

## 3. Decisions needed before T0 (owner)

| # | Question | Options | Recommendation |
|---|---|---|---|
| Q1 | Owner hours past Jan 31 (the launch-sprint exception lapses, D-052/D-064) | Renew to cover the build, or accept a slower pace | Renew to Mar 31 at about 4 to 6 h/week |
| Q2 | Homepage | (a) rev 24d replaces it, deal board moves to `/deals`; (b) planner at `/start`, deal board stays the front door | (a), switched only at Gate E |
| Q3 | Per-trip fare watch without an account | (a) no-account, signed tokens like `ptoWatch.js` (new decision against D-081's direction); (b) Clerk sign-up like alerts | (a), one email a day max, double opt-in |
| Q4 | Reminder cadence | (a) rev 24d: 1 to 3 emails by trip length; (b) built G7: per-item, up to 6; (c) both | (a) as default, keep G7 code for long trips (30+ nights) |
| Q5 | Police vacation-check scope | (a) sourced table for metros around the 22 hubs, "not listed yet" elsewhere; (b) drop until wider | (a) |
| Q6 | Brands with no affiliate relationship (Rover declined Oct 9; TrustedHousesitters not applied; kennels, house-check services) | (a) plain links after a Guard read; (b) generic wording until a program approves | (b) for v1, (a) per brand after a Guard read |
| Q7 | "AI" in copy | v1 is rules and templates, copy says so; model reader in Wave 2 after the offline accuracy test | Yes |

Log the answers as D-numbers. T0 starts only after Q2, Q3 and Q4 are answered (they change the state shape and the migration).

---

## 4. Standing rules

Unchanged from Addendum M section 2 and Addendum S section 2, plus the T-specific rules below.

**Unchanged (summary), except where 4a overrides:** one PR per package; copy PRs wait for the Hub's Guard read; new behavior behind a flag, default off, flipped by a separate one-line PR after the owner records the gate; `npm test` and `npm run check:copy` pass; the brand checks pass; disclosure beside every fare and partner link; no traveler dates, names or emails in URLs, logs, UTM tags, sub-IDs or images; never click fare or partner links on production; never send real emails while testing; the owner creates every secret; update `docs/handoff/BUILD_STATE.md` at the end of every session.

### 4a. Autonomous mode (owner decision, 2026-12-06)

The owner does not merge. The agent does, under these rules:

1. **Merge only on green.** After opening a PR, run `gh pr checks <n> --watch`. Merge with `gh pr merge <n> --squash --delete-branch` only when every check has passed. Never merge with a failing, pending or skipped required check, never use `--admin`, never push to `main` directly.
2. **After a merge, confirm the deploy.** Wait for the Cloudflare build on `main` to finish, then fetch the planner route on production and confirm it still answers 404 while `ENABLE_PLANNER_V11` is off. If anything that was dark is now visible, revert the merge commit at once with a new PR and merge that on green.
3. **What still needs the owner's word (not their hands):** answers to Q1 to Q7; passing each gate in section 7; any PR that sets a flag to `"true"`; applying a migration to production; a Guard read before copy goes live. For each, open a GitHub issue labelled `owner-decision` (create the label if missing) with the question, the options, your recommendation and links, add a "WAITING ON OWNER" line to `BUILD_STATE.md`, and work on the next package that does not depend on it. Never treat silence as a yes.
4. **Recording a decision.** When the owner answers in the issue, quote the answer in `state_DECISION_LOG.md` with the issue link, close the issue, then continue.
5. **Production migrations.** Once the owner records Gate C, apply `0048` with `npm run migrate` if `wrangler whoami` shows a logged-in account; otherwise open an `owner-decision` issue asking the owner to run it.
6. **Stop conditions.** Stop and open an issue if: two merges in a row need a revert; a test you did not touch starts failing on `main`; the hourly data workflow fails after one of your merges; or you are unsure whether a change is visible to visitors.

**New for T:**
- Branches `t/t1-3-step-library` and so on; commit messages start with the package ID (`T1.3: ...`).
- Do not change any dependency version. `satori` stays `0.32.0` (0.33+ breaks Workers). `package-lock.json` must keep matching the npm Cloudflare builds with (`tests/lockfile_npm_compat.test.js`).
- Every new test file includes at least three deliberate bugs that each fail a test; list them in the PR description (the G-series standard).
- Every page touched gets its inline scripts parsed by a test (the G7 apostrophe lesson).
- Colours from `brand/tokens.css` only. No prototype hex values.
- Nothing from the visitor's raw text, booking paste, helper names or pet names leaves the tab unless the visitor presses a save or send button, and then only the fields listed in section 5.3.
- No door, alarm, gate, garage or Wi-Fi codes are stored anywhere: reuse `looksLikeSecret()` from `src/homeCard.js` on every free-text field that is saved.
- Status labels stay honest: BUILT, BUILT - NOT DEPLOYED ON, CONFIRMED LIVE. Never claim live without the owner's check.

---

## 5. Architecture

### 5.1 Reuse map

| Existing | Path | Used for |
|---|---|---|
| Leave-by rule library, act-by dates, depth, late mode, `.ics` | `src/data/leaveByRules.js` (mirrored to `/leave-by-rules.js` by `scripts/sync-leave-by-rules.js`) | Base of the unified step library (T1.3) |
| Passport check, 34 country rules, processing times | `checkPassport()`, `PASSPORT_RULES` | Passport card (T1.6) |
| Rule watcher | `src/ruleWatcher.js` | Watches police and entry pages (T3.3) |
| Plan reminders, You're set email, done links, stop links | `src/planReminders.js`, `src/email.js` | Reminders (T2.4) |
| Home card: tokens, hashing, expiry, no-codes, noindex | `src/homeCard.js`, `/card/<token>` | Helper pages v2 (T2.3) |
| Plan events allowlist | `src/planEvents.js` | Funnel events (T1.10, T4.4) |
| PTO calendar: holidays, bridges | `src/ptoCalendar.js` | Dates and vacation-days finder (T1.7) |
| No-account watch with signed cancel | `src/ptoWatch.js` | Per-trip fare watch (T2.5) |
| Fare data | `sparkfare_ranked_deals*.json`, price history files | Flights card, deals strip (T1.8) |
| Partners, `/out/<slug>`, disclosures | `partners` table, `src/index.js` | Trip kit (T3.1) |
| Country guides | `content/country_guides/`, `/blog` | Destination strip, tips (T3.2) |
| Email guard | `sendEmailWithGuard()` | Every new email |
| Clerk | `accounts.sparkfare.com` | Continue with Google (owner setting) |

### 5.2 Browser module layout (new)

Split the prototype's single file into ES modules under `planner/` (served as static assets, listed in `scripts/public-assets.json`):

| Module | From the prototype | Notes |
|---|---|---|
| `planner/state.js` | `S`, `trip()`, `startOver()` | Plan state (5.3); the only mutable object |
| `planner/reader.js` | `readWords()`, `petHelper()`, `ANIMALS`, `EXTRA`, date regexes | Pure function: text in, state patch out |
| `planner/booking.js` | `parseBooking()` | Pure; strips 13 to 19 digit runs before anything else |
| `planner/places.js` | `UD`, `NEAR`, `FOREIGN`, `DOMS`, `STATES`, `CODES` | Replaced by data built from `DESTINATION_COUNTRY_MAP` plus a domestic list (T1.2) |
| `planner/questions.js` | `Q()`, `oneQ()`, `optByKey()`, `fits()` | Worry and answer model |
| `planner/steps.js` | `stepsOut()`, `phase()`, `dLabel()` | Thin adapter over the unified step library |
| `planner/notes.js` | `noteSecs()`, `noteCard()` | Helper page sections |
| `planner/ask.js` | `askDraft()` | Templates only |
| `planner/kit.js` | `kit()`, `awayStrip()` | Reads live partners from `/api/partners` |
| `planner/render-*.js` | `renderPlan()`, `renderPass()`, `renderPrint()` | No inline `onclick` strings; event delegation with `data-action` |
| `planner/speech.js` | `toggleMic()`, `initMic()` | Unchanged behavior and privacy line |

Pages: `start.html` (T1, dark route `/start`), later `index.html` (T4).

### 5.3 Plan state (v1 shape)

```json
{
  "v": 1,
  "trip": { "where": "Lisbon", "stops": ["Lisbon"], "country": "PT", "abroad": true,
            "leave": "2027-04-03", "nights": 8, "month": null, "mode": "plane",
            "home": "SEA", "trav": 2, "kids": false, "family": false, "occ": null },
  "worries": ["pet", "house", "mail", "papers", "getting", "flights"],
  "answers": { "pet": "known", "house": "police", "mail": "hold", "papers": "ok", "getting": "park" },
  "pet": { "kinds": ["dog"], "diet": false },
  "helpers": { "pet": { "label": "sister" }, "house": null },
  "extras": ["pkg", "rx"],
  "renter": false, "lawn": false,
  "polCity": "salem",
  "pp": { "m": 5, "y": 2029 },
  "done": ["usps-hold-mail"],
  "conf": { "pet": true }
}
```

**What leaves the tab, and when:**
- **Never stored server-side:** the raw trip text, the booking paste, pet names, helper first names, `pp` (passport expiry), `polCity`. Helper and pet names appear only on helper pages (T2.3), which the visitor writes and saves explicitly, under the Home card's no-codes rule and expiry.
- **Stored on Save or Remind me (T2.1):** `trip` (minus `stops` free text beyond the matched place), `worries`, `answers`, `extras`, `renter`, `lawn`, `done`, `conf`, and the email address. Pet kind, not name.
- **Events (T1.10):** bucket, country code, worry ids, answer ids, counts. No dates, names or text.

`answers` values are ids from section 6 T1.4's answer table. A test rejects any unknown id.

### 5.4 Unified step library (`src/data/planSteps.js`)

One table that merges `LEAVE_BY_RULES` and the prototype's `stepsOut()`. Each step:

```js
{
  id: 'pet-sitter-find',            // stable, used in done links and events
  worry: 'pet',                     // or 'entry', 'mail', 'house', ...
  when: { answers: { pet: ['paid'] }, abroad: null, minNights: null, extras: [] },
  actBy: { daysBefore: 42 },        // or { daysAfter: 1 } for post-trip, or null
  title: 'Find a sitter for {pet} and meet them',
  why: 'Good sitters fill up early. Sparkfare doesn\'t vet sitters, so read reviews.',
  who: 'you',                       // 'you' | 'helper:pet' | 'helper:house' | 'usps'
  link: { type: 'free', label: 'Find a sitter', target: 'search:pet-sitters' },
  source: null,                     // required when the why-line states a fact (see below)
  status: 'active'                  // 'active' | 'held' | 'not_yet_required'
}
```

- A why-line that states a rule, a number or a deadline must carry `source: { url, name, quote, asOf }` and is watched by the rule watcher. Examples: USPS hold limits, airline check-in opening time, passport processing, ETIAS, UK ETA, police program limits, flight compensation thresholds.
- Advice lines ("Twice a week is plenty for most homes") carry no source and must read as advice, not fact. The Guard read decides each.
- `link.type`: `official` (government or carrier page), `partner` (a `partners` slug; rendered only when `status = 'live'`), `free` (a non-affiliate search or brand page; wording per Q6).
- Steps keep their existing ids where they already exist in `LEAVE_BY_RULES` (`usps-hold-mail`, `home-water-shutoff`, ...), so G7 done links keep working.

### 5.5 Server routes (all 404 with the flag off)

| Route | Method | Purpose | Package |
|---|---|---|---|
| `/start` | GET | Planner page (dark), `noindex` until T4 | T1.9 |
| `/api/planner/status` | GET | `{ enabled, passportCheck, reminders, homeCard, fareWatch }` | T1.9 |
| `/api/plan` | POST | Save a plan (pending until confirmed) | T2.1 |
| `/api/plan/confirm` | GET/POST | GET shows a button, POST confirms (G7 pattern) | T2.1 |
| `/p/<token>` | GET | Saved plan view, `noindex`, `no-store` | T2.2 |
| `/api/plan/ics` | GET | Calendar file for a saved plan (token) | T2.6 |
| `/api/trip-fare-watch` | POST | Create a watch (pending) | T2.5 |
| `/api/trip-fare-watch/confirm`, `/cancel` | GET/POST | Confirm and cancel | T2.5 |
| `/api/home-card` | POST | Extended: page type, typed sections, plan link | T2.3 |
| `/api/home-card/update` | POST | Edit a card the visitor made (its manage token) | T2.3 |

### 5.6 Migration `0048_trip_plans.sql` (draft; the T2.1 PR finalizes it)

```sql
-- 0048: planner v11 saved plans and per-trip fare watches (Addendum T, T2.1 and T2.5).
CREATE TABLE IF NOT EXISTS trip_plans (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  state_json TEXT NOT NULL,          -- section 5.3 "stored" fields only, validated server-side
  state_version INTEGER NOT NULL,
  destination TEXT,                  -- matched place name, nullable (dates or place may be unset)
  destination_country TEXT,          -- ISO code or 'US'; nullable
  leave_date TEXT, back_date TEXT,   -- nullable until the visitor sets dates
  origin TEXT,
  view_token_hash TEXT NOT NULL,     -- SHA-256 of a 192-bit token, 'trip-plan:' prefix
  created_at TEXT NOT NULL,
  pending_until TEXT NOT NULL,       -- 7 days
  confirmed_at TEXT, stopped_at TEXT,
  delete_after TEXT NOT NULL         -- 30 days after back_date, or 180 days after creation if no dates
);
CREATE INDEX IF NOT EXISTS idx_trip_plans_email ON trip_plans(email);
CREATE INDEX IF NOT EXISTS idx_trip_plans_delete ON trip_plans(delete_after);

CREATE TABLE IF NOT EXISTS trip_fare_watches (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  plan_id TEXT,                      -- nullable: a watch can exist without a saved plan
  origin TEXT NOT NULL, destination TEXT NOT NULL,
  month INTEGER, nights INTEGER,
  last_fare INTEGER, last_checked_at TEXT, last_sent_at TEXT,
  created_at TEXT NOT NULL, pending_until TEXT NOT NULL,
  confirmed_at TEXT, cancelled_at TEXT, delete_after TEXT NOT NULL
);

-- home_cards is created inline by src/homeCard.js on first use and ENABLE_HOME_CARD has never been on,
-- so production may not have it. Create it with G9's exact schema first, then add the v2 columns.
CREATE TABLE IF NOT EXISTS home_cards (
  view_hash TEXT PRIMARY KEY, manage_hash TEXT NOT NULL, plan_id TEXT,
  leave_date TEXT NOT NULL, back_date TEXT NOT NULL,
  tasks_json TEXT NOT NULL, notes_json TEXT NOT NULL,
  expires_at TEXT NOT NULL, removed_at TEXT, created_at TEXT NOT NULL
);
ALTER TABLE home_cards ADD COLUMN page_type TEXT;        -- 'pet' | 'home' | NULL (G9 card)
ALTER TABLE home_cards ADD COLUMN sections_json TEXT;    -- typed sections, no-codes checked
ALTER TABLE home_cards ADD COLUMN trip_plan_id TEXT;
```

Before writing the migration, read production with `wrangler d1 execute sparkfare-db --remote --command "PRAGMA table_info(home_cards)"` (the owner runs it) and drop any `ALTER` for a column that already exists; D1 migrations fail on a duplicate column. Editing a helper page reuses G9's existing `manage_hash` token (today it only removes); no new token column is needed.

`away_plans` (G7) stays as is for now; `destination_country` is `NOT NULL` there, which domestic trips cannot meet. T2.4 decides whether reminders read `trip_plans` directly (recommended) and `away_plans` is retired after the flip. The migration is applied to production after Gate C (section 4a item 5); code must work, flag off, before it is applied.

### 5.7 Privacy

Every stored field above is new to the privacy page except the reminder and Home card fields G6 to G9 already describe. T2.7 drafts the additions (section 10).

---

## 6. Packages

Day estimates are Claude Code build days including tests. Each package is one PR unless noted.

### Phase T0. Foundation (2 to 3 days)

**T0.1 Docs PR.** Commit this file (both paths), add ROADMAP rows (section 15), add `ENABLE_PLANNER_V11: "false"` to `wrangler.jsonc`. No code. *0.25 day.*

**T0.2 Prototype split.** Copy the rev 24d HTML into `planner/` modules (5.2) with behavior unchanged, behind `/start` returning 404 while the flag is off. Replace every inline `onclick="..."` with `data-action` and one delegated listener. *1 to 1.5 days.*
- Acceptance: a headless run of each module's pure functions matches the prototype's output for 20 fixed inputs (snapshot test); no inline handlers remain (test greps for `onclick=`); every inline script parses.

**T0.3 Sentence corpus.** `tests/fixtures/planner/sentences.json`: 150 to 200 trip sentences with the expected state patch. Sources: the logged tester sentences, the panel seat sentences from the AI deep dive, and the prototype's own examples. Include: "or" choices ("Lisbon or Tulum"), "maybe", "not booked yet", negations ("no pets"), helper phrasings, renters, domestic trips, kids, long trips, misspellings. Owner reviews the expected answers. *1 day.*

**Gate A** (section 7).

### Phase T1. Planner core, dark (14 to 18 days)

**T1.1 Trip reader.** `planner/reader.js` as a pure function; fix the gaps the corpus exposes. *2 to 3 days.*
- Acceptance: at least 90% of corpus sentences fully correct, and 100% on safety fields (no pet invented when none was mentioned; no destination taken from a "we live in" phrase; "no pets" never sets a pet). The exact thresholds are confirmed at Gate B.
- Deliberate bugs: drop the `homeCtx` check; treat "cat" in "cat café" as a pet; read "may" as May without a preceding preposition.

**T1.2 Places data.** Replace `UD`, `NEAR`, `FOREIGN`, `DOMS`, `STATES`, `CODES` with a generated `planner/places.json` built from `DESTINATION_COUNTRY_MAP` and `COUNTRY_NAMES` in `src/data/leaveByRules.js`, the 23 origins, and a domestic list (US states, the top domestic destinations from the pipeline's routes if any, national parks, "the beach", "the lake"). Add accented aliases. *1 day.*
- Acceptance: every destination in the ranked-deals files resolves; a test fails if the lists drift (like `origin_lists_sync.test.js`).

**T1.3 Unified step library.** `src/data/planSteps.js` (5.4) plus the browser mirror and its sync script. Port every step in `stepsOut()` (about 45) and keep every `LEAVE_BY_RULES` id. Add `source` to every factual why-line or reword it as advice. Domestic trips: passport and entry steps never apply; IDs for kids line stays advice. *3 to 4 days.*
- Acceptance: a table test lists every step with its trigger; every step with a number in its why-line has a `source` or is on the advice allowlist; G3/G4 tests still pass against the merged table; late mode moves past steps exactly as G4 does.
- Deliberate bugs: a step with a factual why-line and no source; a held step still dated; a domestic trip showing a passport step.

**T1.4 Worries and the one question.** `planner/questions.js`. Answer ids per worry:

| Worry | Answer ids |
|---|---|
| pet | `known`, `usual`, `paid`, `board`, `with` |
| house | `police`, `known`, `find`, `check`, `paid`, `nobody` |
| mail | `hold`, `grab`, `scan` (only when nights > 30) |
| plants | `grab`, `self` |
| money | `wise`, `usual` (abroad); `bills`, `set` (domestic) |
| getting | `m:plane`, `m:car`, `m:bus`, `m:boat`; then by mode: `park`, `ride`, `drop`, `pick`, `ok`, `chk`, `need` |
| papers | `ok`, `renew`, `unsure` (abroad); `ok`, `kid` (domestic) |
| phone | `esim`, `carrier`, `wifi` (abroad only) |
| flights | `search`, `have` |

One-question rule: priority `pet, house, papers, dates, mail, getting, plants, money, phone, flights`; ask only the first open worry; the rest wait behind "Answer them now". *1.5 to 2 days.*
- Acceptance: for each corpus sentence, the chosen question matches the expected one; the answer table is the single source of truth (server validation in T2.1 imports it).

**T1.5 Plan and getaway screens.** Port `renderPlan()`, `renderPass()`, the tabs, the at-a-glance rows and the progress ring onto brand tokens. 375 px and 1,440 px layouts; 44 px targets; `prefers-reduced-motion`; the A+ text toggle; keyboard order; `aria-pressed` on chips. *3 to 4 days.*
- Acceptance: brand checks pass; screenshots at 375 and 1,440 for the five persona flows (section 11); axe-core run with no serious issues.

**T1.6 Passport, ETIAS, UK ETA.** Replace the prototype's flat 6-month rule with `checkPassport()` and its per-country verdicts. Add a sourced `uk-eta` rule (GOV.UK page, quote, as-of date) and route ETIAS through the existing rule. Hidden for domestic trips and the TLV origin, as today. *1 day.*

**T1.7 Dates and vacation days.** Call `ptoCalendar.js` for holidays and bridges; delete the prototype's `blocks()`, `windows()` and `HOL`. Keep the three entry modes (exact, month, not sure). *1 day.*
- Acceptance: the same windows as `/time-off` for the same PTO count and holidays.

**T1.8 Flights card and deals strip.** Real lowest-seen fare by origin, destination and month from the ranked-deals and price-history files; the existing "Search data retrieved {n} h ago" wording and "Price can differ on Aviasales" line (D-060); the existing Aviasales link builder for "Search flights". Domestic: no fare, the card says so. Delete `faresFor()` and `season()`. *1 day.*
- Acceptance: a test fails if any fare on the page is not present in the data file; no fare shown without its retrieval age.

**T1.9 Route and status.** `/start` and `/api/planner/status` (5.5); `noindex`; not in any sitemap; no nav link yet. *0.5 day.*

**T1.10 Events.** Add to `planEvents.js`: `planner_start {src}`, `planner_question {worry, answer}`, `planner_plan {bucket, country, worries_count, abroad}`, `planner_ask {worry, tone}`, `planner_print {}`. Same validation rules as G6. *0.5 day.*

**T1.11 Write the ask, paste a booking, print.** Port `askDraft()` (templates), `navigator.share` with clipboard fallback, `parseBooking()` and the print view. Copy fixes from section 9. *1 to 1.5 days.*
- Acceptance: the booking reader strips card-like numbers before any other parsing (test with 13 to 19 digit runs, spaced and dashed); the ask text never includes a door or alarm code (it never asks for one); the ask sheet's fine print says it is written from a template.

**Gate B** (section 7).

### Phase T2. Keep and come back (7 to 9 days)

**T2.1 Saved plans.** Migration `0048` (5.6), `POST /api/plan` with server-side validation of every field against the answer table and step ids, confirm by email (GET shows a button, POST confirms), identical response whether or not the address was mailed, 10-minute cooldown, at most 5 open plans per address, purge in the existing general run. *1.5 to 2 days.*
- Deliberate bugs: opening the confirm link confirms; an unknown answer id stored; a plan never purged.

**T2.2 Saved plan view.** `/p/<token>`: renders the getaway plan from stored state; `noindex`, `X-Robots-Tag`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`; the same 404 for unknown, expired or stopped. Done ticks write back through signed done links (G8 pattern). *1 day.*

**T2.3 Helper pages v2.** Extend the Home card: page type (`pet` or `home`), typed sections from `noteSecs()` (food, walks or litter or habitat, vet, little things; visits, trash or building, if something breaks, sump pump, heat and water, pool, plants and yard, mail), up to 2 pages per plan, and editing through the card's existing manage link (G9's `manage_hash`, today remove-only) so the helper's link shows the change. Keep 192-bit tokens, hash-only storage, `looksLikeSecret()` on every field, expiry 7 days after the back date, no links or partner content on the helper's page. *2 to 3 days.*
- Deliberate bugs: a code accepted in a section; one card's manage token able to edit another card; a partner link rendered on a helper page.

**T2.4 Reminder cadence.** Per Q4. If (a): 1 email (under 8 nights), 2 (8 to 29), 3 (30+) at a week before, the day before, and about 5 weeks before for long trips; each lists only open steps; You're set stays. Reuse `sendEmailWithGuard`, the stop and done links, the send budget (Q1) and the local-morning window (Q7) if on. *1 to 1.5 days.*

**T2.5 Per-trip fare watch.** Per Q3. Daily check inside the general run against the ranked-deals data for the watched origin, destination and month; email only when the lowest fare drops below the last emailed fare; at most one a day (counts toward the Q1 fare-email ceiling); signed cancel. *1.5 days.*

**T2.6 Calendar.** One `VEVENT` per dated step with stable UIDs (`<plan id>-<step id>@sparkfare.com`), via `buildLeaveByIcs()`. No helper or pet names in event text. *0.5 day.*

**T2.7 Privacy page draft.** Section 10 text into `privacy.html` behind nothing (privacy copy may describe dark features, per the Oct 21 owner answer); owner approval required. *0.5 day.*

**Gate C** (section 7).

### Phase T3. Services and facts (4 to 5 days plus research)

**T3.1 Trip kit mapping.** Map every step link and kit tile to a `partners` slug, an official page, or a free link per Q6 (section 8.1). Render partner links only when the slug is `live`; commission line before the first sponsored link in each group; `rel="sponsored nofollow"`; clicks through `/out/<slug>?src=planner&rule=<step id>&bucket=<bucket>`. *1.5 days.*

**T3.2 Destination tips and strip.** Money, plugs, language and weather from the country guides (`content/country_guides/`; the top-50 batch on the G179 branch if merged by then); a destination without a guide shows the packing list only. Guide and tour tiles link only to slugs that exist. *1 day + content.*

**T3.3 Police vacation-check table.** `src/data/policeChecks.js`: one row per city program, each with its official page, a quote of its limits (lead time, min/max days, residents only), and `asOf`; added to `ALL_WATCHED_RULES` so the watcher holds a row when its page changes. Scope per Q5. A city not listed: "Not in our list yet" and how to ask the non-emergency line. *1 day build; research below.*

**T3.4 Research (owner or delegated, owner verifies).** Police programs for the metros around the 22 hubs (estimate 40 to 80 cities); UK ETA rule; airline check-in window source; flight compensation wording (EU261 versus US) or drop the line. *6 to 10 owner hours.*

**Gate D** (section 7).

### Phase T4. Front door (5 to 7 days)

**T4.1 `/start` shadow.** Flag on in production for `/start` only (still `noindex`, no nav link). Share with friend testers in the US and Tel Aviv. Measure for two weeks (section 12). *0.5 day.*

**T4.2 Deal board move (Q2a).** Deal board to `/deals` with the same content and scripts; `index.html` canonical and OG tags updated; `/deals` added to the sitemap; every internal link to "/" that means the board updated; launch and press links checked. *1.5 to 2 days.*

**T4.3 New homepage.** Rev 24d hero, How it works (SVG), deals strip, vacation-days strip, footer. Rewrite or retarget the 61 test files that read `index.html` (most move to `/deals`). Keep the SEO tags (`tests/index_seo.test.js`) meaningful for the new page. *2.5 to 3 days.*

**T4.4 Nav and entry points.** "My plan" nav item when a plan exists in the tab; link from route pages, `/away-mode`, `/leave` and `/time-off` to the planner. *0.5 day.*

**T4.5 Flip PR.** One-line `ENABLE_PLANNER_V11` homepage switch, separate from code, owner-approved, with the rollback (section 12.3). *0.25 day.*

**Gate E** (section 7).

---

## 7. Gates

| Gate | After | Pass criteria | Who |
|---|---|---|---|
| A | T0 | Owner approves the plan state (5.3), the answer table (T1.4), the step list (titles and triggers) and the corpus answers | Owner |
| B | T1 | Reader accuracy at or above the agreed thresholds on the corpus; Hub Guard read of all plan copy (section 9 fixes applied); five persona flows screenshotted at 375 and 1,440 px | Owner + Hub |
| C | T2 | Privacy page additions approved; migration `0048` applied by the owner and recorded in `d1_migrations`; one real end-to-end run on staging: save, confirm, view, helper page, reminder, cancel (emails to the owner's own address only) | Owner |
| D | T3 | Hub Guard read of partner naming, disclosures and free links; every factual why-line has a source; police table rows each have a checked date | Owner + Hub |
| E | T4.1 to T4.4 | Two weeks at `/start` with the metrics in 12.1 recorded; no open P0 bugs; real-phone test by the owner; then the flip PR | Owner |

A failed gate cuts scope, not quality: the failing piece stays dark and the rest proceeds.

---

## 8. Data and content

### 8.1 Link mapping (verify partner status at build time with `GET /api/partners`)

| Where in rev 24d | Prototype target | v1 target |
|---|---|---|
| Pet: a new sitter | Rover | Free link per Q6; Rover declined Oct 9 (Rakuten) |
| Pet: boarding | "Kennels near you" | Free link (map search) |
| Pet: coming along, abroad | Pet entry rules | Official: USDA APHIS pet travel page |
| House: house-sitter stays | TrustedHousesitters | Free link per Q6 (not applied); HouseSitters America is approved but tracked only |
| House: check-in service, find someone | Local services | Free link (map search) |
| House: police check | City pages | Official, from T3.3 |
| Mail: hold | USPS Hold Mail | Official (existing rule `usps-hold-mail`) |
| Mail: scan (30+ nights) | Mail scanning | Partner `us-global-mail` if live |
| Getting there: parking | Airport or port parking | Partner `parking-access` if live, else free link |
| Getting there: ride on arrival | Welcome Pickups | Partner `welcome-pickups` |
| Money abroad | Wise | Partner `wise` |
| Phone abroad | Yesim | Partner `yesim` (Holafly fallback) |
| VPN | NordVPN | Partner `nordvpn` |
| Tours, city pass | Tours and tickets | Partners `tiqets`, `gocity` |
| Bags on check-out day | Luggage storage | Partner `bounce` |
| Language | Learn some Spanish | Partner `rocket-languages` |
| Translator | Pocket translator | Partner `timekettle` |
| Flight delayed | Check a flight | Partner `airhelp` |
| Passport renewal, entry rules | State Department | Official (existing rules) |
| Flights | Search flights | Existing Aviasales link builder |
| Insurance | (not in rev 24d) | Do not add; SafetyWing is `blocked_legal` |

### 8.2 Destination tips
From the country guides. Each tip shows the guide it came from. Places with no guide get no tips (no typed-in values).

### 8.3 Police programs
Method: find the city's own page (police department or city site), quote the limits, record `asOf`, add the URL to the watcher. No secondary sources. Cities whose pages block automated fetches are "cannot check" (the Oct 17 watcher rule), not failures.

---

## 9. Copy changes from the prototype (Guard decides final strings)

| Prototype string | Problem | v1 |
|---|---|---|
| "Written with AI from your plan. Check it before you send." | v1 uses templates | "Written from your plan. Check it before you send." |
| "Prototype: the wording comes from a template, not a model." | Prototype note | Remove |
| Fare watch: "No account needed." | Depends on Q3 | Keep only if Q3 = (a) |
| Perks: "Each step pops up on your phone on the right day." (Wallet) | Not built | Remove until Wave 2 |
| Perks: "Flight delay check", "Plan it together", "Your next trip, already started" | Not built | Remove until Wave 2 |
| "A delay of 3 hours or more can mean compensation." | Unsourced; rules differ by region | Source it (T3.4) or "You may be able to claim compensation. Takes a minute to check." |
| "Most airlines open check-in 24 hours before." | Unsourced | Source it or "Check in online when your airline opens it." |
| Rover, TrustedHousesitters by name | No relationship | Per Q6 |
| "PROTOTYPE v11 rev 24d · sample data" banner | Prototype | Remove |
| Example plan "Christmas in Lapland … flying from Chicago" | Illustrative | Keep, labelled "Example plan" (already) |
| Any pet name in examples | Owner rule | Never use "Miso" |

Standing banned words still apply (no "book", "secured", "instantly", countdowns, savings claims).

---

## 10. Privacy page additions (PROPOSED; owner approves)

> **The trip planner.** What you type, say or paste into the trip box is read on your device and is not sent to Sparkfare. If you use the microphone, your browser's speech service turns it into text; Sparkfare never gets the audio. If you paste a booking, we keep only the dates, airport codes and number of travelers it contains, on your device; card-like numbers are removed first.
>
> **Saved plans.** If you ask us to email your plan or remind you, we store your email address, where and when you're going, your home airport, the answers you picked and the steps you ticked. We don't store pet names or the names of people helping you. We email a confirmation first; an unconfirmed plan is deleted after 7 days. A confirmed plan is deleted 30 days after you're back, or 180 days after you made it if it has no dates. The link in your email is private; anyone with it can see the plan.
>
> **Helper pages.** If you make a page for someone helping you, it holds what you type into it. We refuse door, alarm, gate and Wi-Fi codes. The page has a private link, is hidden from search engines and is deleted 7 days after you're back.
>
> **Fare watch for a trip.** If you watch fares for a trip, we store your email address, the route and the month, and email you at most once a day when the lowest fare we've seen drops. You can stop it from any email.

---

## 11. Testing and QA

- **Unit and integration:** node `--test` on real in-memory SQLite (`tests/helpers/sqliteD1.js`), Resend stubbed at the network, mocked clock for every date rule. Three deliberate bugs per new test file.
- **Corpus:** T0.3 sentences run in CI; accuracy printed per field.
- **Persona flows** (screenshots at 375 and 1,440 px, light and dark):
  1. Renter in Seattle with a cat, Lisbon in April, already booked (paste).
  2. Family in Chicago with a dog and kids, Christmas abroad, no dates yet (vacation days).
  3. Retired couple in Phoenix, 40 nights in Spain, house empty, mail over 30 days.
  4. Domestic road trip from Atlanta to Asheville with a dog, neighbor checks the house.
  5. Tel Aviv origin (passport and police hidden, no US-only claims).
- **Accessibility:** axe-core with no serious issues; keyboard-only run of each persona; screen-reader labels on chips and rings.
- **Brand:** `brand-checks.yml` passes.
- **Real devices:** owner on iPhone Safari and Android Chrome before Gate E.
- **Never** click partner or fare links on production; never send real emails while testing.

---

## 12. Rollout

### 12.1 Metrics during the `/start` shadow (from events, bots excluded)
- Plan completion: `planner_plan` per `planner_start`, typed versus tapped.
- Leave meter: partner clicks with `src=planner` per completed plan.
- Return: confirmed saves and reminder opt-ins per completed plan.
- Helper loop: helper pages made and asks written per completed plan.
There is no baseline; record the two-week numbers, do not set a pass threshold before seeing them unless the owner sets one.

### 12.2 Flip order
1. `/start` on (T4.1). 2. Two weeks. 3. Deal board at `/deals` (T4.2, live, homepage unchanged). 4. Homepage flip (T4.5). Each a separate owner-approved PR; no flips on a Friday or before a trip of the owner's.

### 12.3 Rollback
Revert the T4.5 one-liner; `/deals` stays. Saved plans, helper pages and watches keep working because their routes depend on `ENABLE_PLANNER_V11`, not on the homepage switch. If the whole planner must go dark, turning the flag off makes every planner route 404; stored rows are purged by the existing jobs on schedule.

---

## 13. Building with Antigravity (Orchestrator, auto mode)

Optional. Claude Code can do the whole build; this section applies when Antigravity is used.

**Model:** "Orchestrator (Carbon)". Carbon plans and reviews; Hydrogen implements. Check the plan: Google's model page lists Orchestrator (Carbon) on AI Ultra.

**Deny list (Antigravity settings, not only the rules file):**

| Command | Why |
|---|---|
| `npm run deploy` | Applies migrations to production D1, then deploys |
| `wrangler deploy` | Deploys the live Worker |
| `wrangler d1 * --remote` | Production data |
| `wrangler secret *` | Production secrets |
| `git push origin main`, `git push --force`, `gh pr merge --admin` | Skips the PR checks |
| `npm install <pkg>@*`, `npm update` | Breaks the build (section 4) |

**Workspace rule:** paste sections 0, 4 and 5.3 of this file as an Antigravity workspace rule. Hydrogen runs one package per session and ends with a PR merged on green (section 4a) and a `BUILD_STATE.md` entry. The rule file lives in the repo at `.agents/rules/sparkfare-planner-v11.md`.

**Split:** Carbon: T0.2 plan, T1.3, T1.4, T2.1, T2.3 (state, library, storage, tokens). Hydrogen: ports, screens, tests, T4.3 test rewrites. Owner: research checks, Guard reads, gates, merges, migrations, flips.

---

## 14. Effort and timeline

| Phase | Agent build days | Owner hours | Ends with |
|---|---|---|---|
| T0 Foundation | 2 to 3 | 3 to 5 (Q1 to Q7, corpus review) | Gate A |
| T1 Planner core | 14 to 18 | 6 to 10 (Gate B, Guard read) | Gate B |
| T2 Keep and come back | 7 to 9 | 4 to 6 (privacy, staging run, migration) | Gate C |
| T3 Services and facts | 4 to 5 | 10 to 14 (research checks, Guard read) | Gate D |
| T4 Front door | 5 to 7 | 7 to 10 (testers, devices, flips) | Gate E |
| **Total** | **32 to 42** | **30 to 45** | |

At about three build days a week: 11 to 14 weeks (late February to mid-March 2027 if T0 starts the week of Dec 7). With Orchestrator in auto mode: about 7 to 10 weeks; the two-week shadow and the Guard reads are fixed.

---

## 15. Proposed ROADMAP rows (from step 197)

| Step | Package | Flag | Depends on |
|---|---|---|---|
| 197 | T0.1 docs, flag, ROADMAP | `ENABLE_PLANNER_V11` | Q1 to Q7 |
| 198 | T0.2 prototype split | same | 197 |
| 199 | T0.3 sentence corpus | none | 197 |
| 200 | T1.1 trip reader | same | Gate A |
| 201 | T1.2 places data | same | Gate A |
| 202 | T1.3 unified step library | same | Gate A |
| 203 | T1.4 worries and one question | same | 202 |
| 204 | T1.5 plan and getaway screens | same | 203 |
| 205 | T1.6 passport, ETIAS, UK ETA | same, `ENABLE_PASSPORT_CHECK` | 202 |
| 206 | T1.7 dates and vacation days | same | 204 |
| 207 | T1.8 flights card, deals strip | same | 204 |
| 208 | T1.9 `/start` and status | same | 204 |
| 209 | T1.10 events | same | 208 |
| 210 | T1.11 ask, paste, print | same | 204 |
| 211 | T2.1 saved plans, migration 0048 | same | Gate B |
| 212 | T2.2 saved plan view | same | 211 |
| 213 | T2.3 helper pages v2 | same, `ENABLE_HOME_CARD` | 211 |
| 214 | T2.4 reminder cadence | same, `ENABLE_PLAN_REMINDERS` | 211 |
| 215 | T2.5 per-trip fare watch | same | 211, Q3 |
| 216 | T2.6 calendar | same | 211 |
| 217 | T2.7 privacy page draft | none | 211 to 216 |
| 218 | T3.1 trip kit mapping | same | Gate C |
| 219 | T3.2 destination tips | same | Gate C |
| 220 | T3.3 police table | same, `ENABLE_RULE_WATCHER` | Gate C, T3.4 |
| 221 | T4.1 `/start` shadow | same | Gate D |
| 222 | T4.2 to T4.4 deal board move, homepage, nav | same | 221 |
| 223 | T4.5 homepage flip | same | Gate E |

---

## 16. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Owner hours cap lapses Jan 31 | Build stalls mid-T2 | Q1 before T0 |
| Homepage switch hurts search and launch links | Traffic dip | Deal board kept at `/deals` with redirects; flip last; rollback one line |
| Sample data slips into production | False fares or facts | Tests fail on any fare not in the data file and any factual why-line without a source |
| Naming brands with no relationship | Legal and trust | Q6; Guard read at Gate D |
| Police data goes stale | Wrong advice | Watcher holds changed rows; "checked on" date shown |
| travel.state.gov and city pages block the watcher | Rules look stale | "Cannot check" status (Oct 17 rule), owner confirms by hand |
| Reader misreads trips | Wrong plan | Corpus gate; the visitor always sees and can edit "We picked up" |
| Auto-mode agent drift | Rework | Deny list; one package per session; tested PR per package |
| Migration applied late | Code fails closed | Code must run flag-off and table-absent without errors |
| `away_plans` cannot store domestic trips | Reminders break for domestic | Reminders read `trip_plans` (T2.4) |
