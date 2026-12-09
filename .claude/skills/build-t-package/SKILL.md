---
name: build-t-package
description: Build one Addendum T planner package (e.g. T1.7) end to end - branch, build, test, PR, merge on green, confirm production stays dark, update BUILD_STATE. Use when the prompt is "/build-t-package <id>".
---

# Build one Addendum T package, unattended

Argument: the package id, e.g. `T1.7`. You are running with no human watching. Never ask a question; if you would need to, follow "Stop" below.

## 0. Sync and read (every run)
1. `git checkout main && git pull --ff-only`. If the working tree is dirty, stop (exit report "dirty tree").
2. Read, in order: `.agents/rules/sparkfare-planner-v11.md` (it is the rules file for you too), `docs/handoff/ADDENDUM_T_AMENDMENT_1_V13.md`, `docs/handoff/ADDENDUM_T.md` sections 0, 4, 4a, 5 and the package's own entry in section 6, `docs/handoff/CLAUDE_CODE_AUTOBUILD.md`, and the last five entries at the end of `docs/handoff/BUILD_STATE.md`. Do not read all of `CLAUDE.md` (4,500 lines); search it for what you need.
3. Confirm the package is the next one: the packages it depends on (ROADMAP "Depends on" column) are merged, and no open `owner-decision` issue blocks it. If git already shows a merged `<id>:` commit on `main`, end at once with `STATUS: MERGED <id> already`. If the package is past Gate B, stop.

## 1. Build
- Branch `t/<id-with-dashes>-<slug>` (e.g. `t/t1-7-dates-vacation-days`). Commits start with the id (`T1.7: ...`).
- Discover before editing: list the real files and functions you will touch.
- Everything new stays dark behind `ENABLE_PLANNER_V11`. No flag is set to `"true"`.
- After editing a mirrored file, run its sync script and the `--check` of every sync script: `node scripts/sync-leave-by-rules.js`, `node scripts/sync-plan-steps.js --check`, `node scripts/sync-plan-answers.js --check`, `node scripts/build-planner-places.mjs --check`, and any new one this package adds.
- New test file: real in-memory SQLite (`tests/helpers/sqliteD1.js`), stubbed network, mocked clock. Plant at least three deliberate bugs, confirm each fails a test, revert them, and list them in the PR body.

## 2. Verify locally
`npm ci` (only if `node_modules` is missing or stale), then `npm run check:copy`, `node scripts/brand-lint.mjs`, the package's targeted tests plus every `tests/t0_*` and `tests/t1_*` file, then the CI-equivalent suite:
`ls tests/*.test.js | grep -v t7b_push | xargs node --test --import ./tests/helpers/test-env.js`.
Known baseline failures that are not a stop on Windows only: `blog_index`, `country_guides`, `newsletter_subjects`. Anything else failing: fix it; after two failed fix attempts on the same failure, stop.

## 3. PR and merge on green
1. `git push -u origin <branch>`; `gh pr create --base main --title "<id>: <summary>" --body-file <file>`. Body: what changed, the acceptance checks and their results, the three deliberate bugs, what is not verified, "Tool: Claude Code (Sonnet 5.5), unattended".
2. `gh pr checks <n> --watch --interval 30`. Required: **Tests**, **Brand checks** (about 15 minutes) and the Cloudflare **Workers Builds** check. If a check fails, read its log (`gh run view <run-id> --log-failed`), fix on the same branch, push, watch again. At most two fix rounds; then stop.
3. Merge only when every check has passed (none pending, skipped or failing): `gh pr merge <n> --squash --delete-branch`. Never `--admin`.

## 4. Confirm production stays dark
1. `git checkout main && git pull --ff-only`; note the merge commit.
2. Wait for Cloudflare's build of that commit: poll `gh api repos/centeen/sparkfare/commits/<sha>/check-runs` every 60 s, up to 20 minutes, until the Workers Builds run is completed with conclusion `success`. Timeout or failure: stop.
3. Smoke check (expect these exact codes): `https://sparkfare.com/` 200, `https://sparkfare.com/time-off` 200, `https://sparkfare.com/start` 404, `https://sparkfare.com/planner/planner.css` 404, plus any route this package added (404 while the flag is off). Use `curl -s -o /dev/null -w "%{http_code}"`. Never open fare or partner links.
4. If something that should be dark answers 200, or a public page broke: `git revert <sha>` (a squash merge has one parent) on a new branch `t/revert-<id>`, PR, merge on green, re-run the smoke check, then stop.

## 5. Record
On a branch `t/<id>-build-state`, add one row update and one dated session note at the end of `docs/handoff/BUILD_STATE.md` ("Tool: Claude Code (Sonnet 5.5), unattended"; what changed, what was verified, what was not, status BUILT - NOT DEPLOYED ON, next package). PR, merge on green. (Or include the BUILD_STATE change in the package PR itself before merging; either is fine, one is required.)

## Stop
Open a GitHub issue labelled `owner-decision` (create the label if missing) with what happened, the options and your recommendation; add a "WAITING ON OWNER" line to BUILD_STATE if you can merge that; then end the run with the last line of your final message exactly `STATUS: STOPPED <reason>`. Stop when: a package is past Gate B; a check fails after two fix rounds; two reverts in a row; a test you did not touch fails on `main`; the hourly data workflow fails after your merge; the deploy is not confirmed within 20 minutes; you are unsure whether a change is visible to visitors; the package needs a secret, a migration, a dependency change, a flag flip or a change outside its scope.

On success, the last line of your final message is exactly `STATUS: MERGED <id> <merge-sha>`.
