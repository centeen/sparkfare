---
trigger: always_on
description: "Sparkfare planner v11 (Addendum T) build rules for every agent session"
---

# Sparkfare planner v11: build rules

You are building the planner from `docs/handoff/ADDENDUM_T.md` as amended by `docs/handoff/ADDENDUM_T_AMENDMENT_1_V13.md` (Dec 7, 2026; the amendment wins where they disagree). Start every session with `git checkout main && git pull`, then read the amendment, then the addendum (section 4a is how you work), then the latest entries at the end of `docs/handoff/BUILD_STATE.md`. The prototype is `docs/prototypes/sparkfare_prototype_v13.html` (reference only; its data is fake). The older `docs/prototypes/sparkfare_prototype_v11_rev24d.html` is history; do not build from it.

## How to work
- One package per conversation (for example T1.3). Work on a branch named `t/<package>-<slug>`; commit messages start with the package id (`T1.3: ...`).
- Discover first: list the real files, tables and functions you will touch before editing. Never invent paths or names.
- Reuse before writing: `src/data/leaveByRules.js`, `checkPassport()`, `src/planReminders.js`, `src/homeCard.js`, `src/ruleWatcher.js`, `src/planEvents.js`, `src/ptoCalendar.js`, `src/ptoWatch.js`, `sendEmailWithGuard()`.
- Do not start a package whose gate (Addendum T section 7) the owner has not recorded as passed in `state_DECISION_LOG.md`.
- End every session with: tests run and results, a PR merged only after `gh pr checks <n> --watch` shows every check passed (`gh pr merge <n> --squash --delete-branch`), the production deploy confirmed with the planner still dark, and a new entry at the end of `docs/handoff/BUILD_STATE.md` saying what changed, what was verified and what is not verified.
- The owner does not merge or run commands. When you need the owner's decision (Q1 to Q7, a gate, a flag set to "true", a production migration, a Guard read), open a GitHub issue labelled `owner-decision` with the question, options, your recommendation and links, note it in `BUILD_STATE.md` as WAITING ON OWNER, and move to work that does not depend on it. Never treat silence as a yes.

## Never
- Push to `main` directly, force-push, merge with `--admin`, or merge a PR with a failing, pending or skipped check.
- Run `npm run deploy`, `wrangler deploy`, `wrangler secret` or any `wrangler d1 ... --remote` command. Merges deploy through Cloudflare's build. The one exception: `npm run migrate` for migration `0048`, only after the owner records Gate C.
- Set any flag to `"true"` before the owner records the matching gate.
- Change a dependency version (`npm install <pkg>`, `npm update`). `satori` stays `0.32.0`; `package-lock.json` must keep matching CI's npm (`tests/lockfile_npm_compat.test.js`). Use `npm ci` only.
- Build anything outside the flag. New work goes behind `ENABLE_PLANNER_V11` (default `"false"`; only the exact string `"true"` turns it on).
- Put dates, names, pet names, emails or free text in a URL, query string, event or log.
- Store door, alarm, gate, garage or Wi-Fi codes. Reuse `looksLikeSecret()` from `src/homeCard.js`.
- Ship prototype sample data: `faresFor()`, `season()`, the `POL` city list, `INFO` tips, hard-coded place lists. Fares come from the ranked-deals and price-history files with the existing "Search data retrieved" wording.
- Call a language model or say "AI" in copy. v1 is rules and templates.
- Name a partner that the `partners` table does not list as `live`; leave a TODO for the owner's Guard read.
- Click fare or partner links on production, or send real emails while testing.

## Always
- Write tests on real in-memory SQLite (`tests/helpers/sqliteD1.js`), with Resend stubbed at the network and a mocked clock for date rules. For each new test file, plant at least three deliberate bugs, confirm each fails a test, and list them in the PR.
- Parse every inline script of every page you touch.
- Before opening a PR: `npm test`, `npm run check:copy` and the brand checks pass, or each failure is named as a known baseline failure.
- Use colours from `brand/tokens.css`, never the prototype's.
- After editing browser-mirrored files in `src/data/`, run the matching sync script (`node scripts/sync-leave-by-rules.js` and its planner equivalent).
- If a merge makes anything visible that should be dark, revert it at once with a new PR merged on green. Stop and open an `owner-decision` issue after two reverts in a row, if a test you did not touch fails on `main`, or if the hourly data workflow fails after your merge.
- Label status honestly: BUILT, BUILT - NOT DEPLOYED ON, CONFIRMED LIVE. Never claim live without the owner's check.

## What leaves the browser (Addendum T section 5.3)
- Never stored server-side: the raw trip text, the booking paste, pet names, helper names (except on helper pages the visitor saves), passport expiry, the police-check city.
- Stored only when the visitor presses Save or Remind me: trip (matched place, dates, origin, travelers), worries, answer ids, extras, done steps, confirmations, email address.
- Events: bucket, country code, worry and answer ids, counts. Nothing else.
