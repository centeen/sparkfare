# Handover: Antigravity → Claude Code, autonomous build from T1.7 (Dec 9, 2026)

**From:** the Sparkfare Design Council Hub, Wed Dec 9, 2026, about 08:30 Israel.
**For:** Claude Code (terminal CLI), model **Sonnet 5.5** (`claude-sonnet-5-5`), running unattended.
**Replaces as build tool:** Antigravity (Orchestrator, auto mode), which built T0.1 to T1.6.
**Plan of record (unchanged):** `docs/handoff/ADDENDUM_T.md` as amended by `docs/handoff/ADDENDUM_T_AMENDMENT_1_V13.md` (the amendment wins), rules file `.agents/rules/sparkfare-planner-v11.md`. Decisions D-181 (autonomous mode), D-182 (Q1 to Q7), D-183 (build from v13), D-184 (palette), D-185 (numbering), D-186 (Gate A passed).
**Repo read at:** `main` `8289510` (Wed Dec 9 05:52 +02:00, "T1.6: per-country passport check, sourced uk-eta, and 30-country ETIAS (#547)").

---

## 1. Build status (verified from git on Dec 9)

| Package | ROADMAP | PR | Merge commit | Status |
|---|---|---|---|---|
| T0.1 docs, flag, ROADMAP | 197 | #533 | `16d212a` | Merged |
| T0 Amendment 1 (v13), palette, numbering | — | #534, #535, #536 | `20851ee`, `077e6bf`, `482dbfb` | Merged |
| T0.2 prototype split | 198 | #537 | `01ea4eb` | BUILT - NOT DEPLOYED ON |
| T0.3 sentence corpus (175) | 199 | #539 | `a2779c2` | BUILT - NOT DEPLOYED ON |
| Gate A (D-186) | — | #540 (issue #538) | `128e94a` | **Passed** |
| T1.1 trip reader | 200 | #541 | `731a61e` | BUILT - NOT DEPLOYED ON (97.1% full / 98.9% `said` / 100% safety) |
| T1.2 places data | 201 | #542 | `b2ef716` | BUILT - NOT DEPLOYED ON |
| T1.3 unified step library | 202 | #543 | `9550548` | BUILT - NOT DEPLOYED ON |
| T1.4 topics and Next to decide | 203 | #544 | `993f26e` | BUILT - NOT DEPLOYED ON |
| T1.5 plan and getaway screens | 204 | #545, #546 | `a7a52fa`, `0bfc29b` | BUILT - NOT DEPLOYED ON |
| T1.6 passport, ETIAS, UK ETA | 205 | #547 | `8289510` | BUILT - NOT DEPLOYED ON |
| **T1.7 dates and vacation days** | **206** | — | — | **Next** |
| T1.8 flights card, deals strip | 207 | — | — | Not started |
| T1.9 `/start` and status | 208 | — | — | Not started |
| T1.10 events | 209 | — | — | Not started |
| T1.11 ask, paste, print | 210 | — | — | Not started |
| Gate B | — | — | — | Owner + Hub, after T1.11 |

Flags on `main`: `ENABLE_PLANNER_V11: "false"`, `ENABLE_PASSPORT_CHECK: "false"`. No `t/` branch for T1.x is left open (all deleted on merge). Antigravity's last session note (Dec 9) says production `/start` and `/planner/planner.css` answered 404 after T1.5.

**Findings to carry forward (not blockers):**
1. **`BUILD_STATE.md` package table is stale.** Rows T1.2 to T1.4 say PR "current"; rows T1.5 and T1.6 say "Not started" although both merged. The session notes at the end are correct. The first Claude Code PR fixes the rows.
2. **T1.5 misses two Amendment 1 §7 length targets.** Measured at 390 × 844: first screen 2.40 screens (target ≤ 2.15, i.e. 1.95 + 10%), first question 0.75 (target ≤ 0.70). Plan page 4.17 is within 4.42. Not a T1.7 task; list it in the Gate B pack as an open item.
3. **Windows baseline.** Antigravity ran on Windows and reports 2 known Windows-only failures (`blog_index`, `country_guides`) plus 2 `spawnSync('py')` failures (`newsletter_subjects`). Ubuntu CI is the judge; a local failure in those four files is not a stop.
4. **Merges are by the agent on green CI, per D-181.** Antigravity merged #537 to #547 itself.

## 2. What "no human gates" means here, and the one stop that stays

The owner asked for a Turbo-style run: auto-approve every tool call, auto PR, auto merge, auto deploy, no human in the loop between packages. That is what this handover sets up for **T1.7, T1.8, T1.9, T1.10 and T1.11**. All five are dark behind `ENABLE_PLANNER_V11: "false"`, so merging them changes nothing a visitor sees, and D-181 already lets the agent merge them on green.

**The chain stops after T1.11 at Gate B.** Gate B (reader thresholds, the Hub's Guard read of all plan copy, persona screenshots) is an owner decision under D-181 and Addendum T §4a item 3, and everything after it (T2.1's migration `0048`, saved plans, emails) touches production data. The agent opens the Gate B `owner-decision` issue and the runner exits. If the owner wants the agent to go past Gate B without him, that is a new decision (it would be D-187) and should be logged first; this handover does not assume it.

Unchanged from D-181, and enforced by the deny list in §4: no flag set to `"true"`, no production migration, no `wrangler deploy`, no secrets, no push to `main`, no `--admin` merges.

## 3. Why bypass mode, not auto mode

Claude Code's **auto mode** classifier blocks "merging a pull request no human approved" and production deploys by default. That is exactly what stopped `gh pr merge 380` on Oct 24 (BUILD_STATE note). For a no-human-merge loop the session must run in **`bypassPermissions`** mode, with safety coming from:
- **deny rules** in the repo's `.claude/settings.json` (deny rules still block in bypass mode);
- the merge-on-green rule (every required check passed);
- the post-merge production smoke check and automatic revert;
- the runner's stop conditions.

Notes from Claude Code's docs:
- `bypassPermissions` set in a project `.claude/settings.json` does **not** take effect; pass it on the command line (`--permission-mode bypassPermissions`).
- Bypass refuses to run as root or under sudo on Linux and macOS: run it as your normal user.
- Recursive `rm` on critical paths still prompts or is denied in bypass mode; the build never needs that.
- Run it from a normal terminal (PowerShell, Git Bash or WSL), not the desktop app's chat panel, so the unattended run isn't held by prompts.

## 4. Files Claude Code commits first (package `T1-CC0`, docs and config only)

The first Claude Code session (§6 step 1) creates these four files in one PR (`t/t1-cc0-claude-code-handover`), fixes the stale BUILD_STATE rows, merges on green and stops. Nothing under `src/`, `planner/` or `wrangler.jsonc` changes in T1-CC0.

### 4.1 `.claude/settings.json` (deny list; keep the existing `.claude/launch.json` untouched)

```json
{
  "model": "claude-sonnet-5-5",
  "permissions": {
    "deny": [
      "Bash(npm run deploy*)",
      "Bash(npm run migrate*)",
      "Bash(npx wrangler deploy*)",
      "Bash(wrangler deploy*)",
      "Bash(npx wrangler secret*)",
      "Bash(wrangler secret*)",
      "Bash(npx wrangler d1 * --remote*)",
      "Bash(wrangler d1 * --remote*)",
      "Bash(git push origin main*)",
      "Bash(git push * main)",
      "Bash(git push --force*)",
      "Bash(git push -f*)",
      "Bash(git push * --force*)",
      "Bash(gh pr merge * --admin*)",
      "Bash(npm install *)",
      "Bash(npm i *)",
      "Bash(npm update*)",
      "Bash(git reset --hard origin*)"
    ]
  }
}
```
`npm run migrate` is denied for the whole T1 run; T2.1's one allowed migration comes after Gate C and will need this line removed by a later, owner-logged decision. `npm ci` stays allowed.

### 4.2 `.claude/skills/build-t-package/SKILL.md`

```markdown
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
```

### 4.3 `docs/handoff/CLAUDE_CODE_AUTOBUILD.md`
This handover file, committed unchanged (so every unattended session can read §5's package notes).

### 4.4 `scripts/claude/autobuild.ps1` and `scripts/claude/autobuild.sh`
The runners in §6, committed so the owner runs one command.

## 5. Package notes for T1.7 to T1.11 (add to Addendum T §6; do not replace it)

### T1.7 Dates and vacation days (ROADMAP 206, branch `t/t1-7-dates-vacation-days`)
**Goal:** the planner's vacation-day windows come from `src/ptoCalendar.js`, not the prototype's own date code. Keep the three entry modes (exact dates, a month, not sure).
**What exists today (read on Dec 9):**
- Prototype logic to delete: `HOL` (a hard-coded 9-date map) in `planner/places.js`; `getPto`/`setPto` may stay; `isOff()`, `blocks()`, `ov()`, `windows()`, `windowsIn()` and `wname()` in `planner/questions.js`; `crossesHol()` in `planner/state.js` and `crossesHolOf()` in `planner/questions.js` read `HOL`. Callers: `planner/main.js` `renderWins()` (lines ~100 to 115, the day strip uses `HOL` and `isOff`) and `planner/questions.js` ~line 464 (`windowsIn` for "find me a window" in the dates question).
- Source of truth: `src/ptoCalendar.js` exports `federalHolidays`, `holidaysInRange`, `COMMON_HOLIDAY_SET`, `HOLIDAY_NAMES`, `bridgeOpportunities`, `optimize`, `buildPlan`, `holidayOptions`, `describeBlock`, `isWeekend`, `addDays`, `parseDay` and more. It is pure, UTC, string dates. **But it imports `../content/pto_destination_fit.json` with an import attribute**, so the file cannot be mirrored to the browser byte-for-byte the way `planSteps.js` is.
**Suggested approach (discover first; change it if the code says otherwise):**
1. Move the date-only pure functions (no JSON import) into a new zero-import module, e.g. `src/data/ptoCore.js`; make `src/ptoCalendar.js` import and re-export them so every existing import keeps working. Add `scripts/sync-pto-core.js` (same pattern and `--check` as `sync-plan-answers.js`) mirroring it to `planner/pto-core.js`, served only under `/planner/*` (already `run_worker_first` and dark). Add the new mirror to `scripts/public-assets.json` only if that test requires it.
2. Rebuild the planner's window list on `buildPlan()`/`optimize()` (or `holidayOptions()` for the month mode) with the same defaults `/time-off` uses (`COMMON_HOLIDAY_SET`, `minDaysOff = 4`, budget from the planner's PTO control), so the same PTO count gives the same windows. Day-strip colouring reads holidays from `holidaysInRange`. `crossesHol` uses `holidaysInRange` over the trip's dates.
3. Do not change `/time-off`'s output: `tests/p1_time_off_accuracy.test.js`, `tests/p2_plan_first.test.js`, `tests/p2b_national_ics_share.test.js` and every existing PTO test must pass unchanged.
**Acceptance:**
- Parity test: for PTO budgets 3, 5, 10 and 15 and two fixed "today" dates (mocked clock, e.g. 2026-12-07 and 2027-06-01), the planner's windows equal `buildPlan()`'s blocks for the same inputs (same start, end, days off, PTO used, holiday names).
- `HOL`, `blocks`, `windows`, `windowsIn` (the prototype versions) no longer exist in `planner/`; a test greps for the old `HOL = {` map.
- Exact, month and not-sure modes still work on the three Amendment 1 §6 sentences and in the T1.5 Chrome audit; month mode only offers windows starting in that month.
- No date leaves the tab: no date in a URL, event or log (existing T1.5/T1.6 checks still pass).
- Copy on the window cards passes `check:copy`; any changed string is listed in the PR for the Gate B Guard read.
- Deliberate bugs, for example: drop `day_after_thanksgiving` from the planner's holiday set; use local-time `getDay()` instead of UTC; let month mode return a window from another month.

### T1.8 Flights card and deals strip (207, `t/t1-8-flights-deals`)
As Addendum T §6 T1.8: real lowest-seen fare from `sparkfare_ranked_deals*.json` and the price-history files; existing "Search data retrieved {n} h ago" and "Price can differ on Aviasales" wording (D-060, the R1 strings); existing Aviasales link builder through `/out/aviasales?...&src=planner`; delete `faresFor()`, `season()`, `badge()`/`fareArt()` sample logic in `planner/places.js` and the six-airport sample pool in `renderDeals()`. Domestic and no-data destinations: no fare, the card says so. Acceptance test fails if any fare on the page is not in the data file or lacks its retrieval age. No fare link is clicked in testing.

### T1.9 `/start` and status (208, `t/t1-9-start-route`)
`/start` is already gated (T0.2). Add `GET /api/planner/status` (Addendum T §5.5: `{ enabled, passportCheck, reminders, homeCard, fareWatch }`), 404 while the flag is off; `noindex` on `/start` (`X-Robots-Tag` and meta); not in `sitemap.xml`; no nav link. Smoke check adds `/api/planner/status` → 404. Remove the T0.2 hash routing only if not already done; real paths `/start`, `/start/plan`, `/start/print` served by the same page, Back and reload keep the view.

### T1.10 Events (209, `t/t1-10-events`)
Add to `src/planEvents.js` and `src/events/registry.js`: `planner_start {src}`, `planner_question {worry, answer}`, `planner_plan {bucket, country, worries_count, abroad}`, `planner_ask {worry, tone}`, `planner_print {}`, plus Amendment 1's `planner_topic_added {worry}` and `planner_decide_later {worry}`. Same validation as G6; unknown worry or answer ids rejected against `src/data/planAnswers.js`; no dates, names, text or `party` in any event. `tests/event_registry.test.js` must pass. Events log only while `ENABLE_PLANNER_V11` is `"true"`.

### T1.11 Write the ask, paste a booking, print (210, `t/t1-11-ask-paste-print`)
As Addendum T §6 T1.11 plus Amendment 1: `askDraft()` templates, `navigator.share` with clipboard fallback, `parseBooking()` strips 13 to 19 digit runs (spaced and dashed) before any other parsing, print view in the v13 plan-page order. Sheets open with `show()` plus focus trap, never `.showModal()` (Amendment 1 §9.3; `tests/m7_conversion.test.js`). Fine print says the ask is written from a template; no "AI".

### Gate B (after T1.11: the chain stops here)
The T1.11 session, after merging, opens the Gate B `owner-decision` issue with: corpus accuracy per field and for `said`; the five persona flows' screenshots at 375 and 1,440 px plus Amendment 1's 360, 390, 430 and 280 px; the length measurements against Amendment 1 §7 (including finding 2 above); and **a list of every new or changed user-facing string since T0.2** for the Hub's Guard read (Amendment 1 §8 plus anything T1.7 to T1.11 added). Then `STATUS: STOPPED gate-b`.

## 6. How the owner starts it (about 5 minutes, once)

**Prerequisites on the build machine:** Claude Code CLI signed in; `gh auth status` shows the account that can merge to `centeen/sparkfare`; Node 24 and `npm ci` done in the repo; Chrome installed (T1.5's headless test needs it); a normal, non-root user.

**Step 1: one interactive session to commit §4 (T1-CC0).** In the repo folder:
```
claude --model claude-sonnet-5-5 --permission-mode bypassPermissions
```
Paste the kickoff prompt below, with this whole handover file attached or pasted after it.

```
You are taking over the Sparkfare planner build (Addendum T, amended by Amendment 1) from Antigravity.
Antigravity merged T0.1 to T1.6; main is at 8289510 or later. You run unattended from now on.
Package T1-CC0, docs and config only, branch t/t1-cc0-claude-code-handover:
1. git checkout main && git pull --ff-only. Confirm the repo state matches section 1 of the handover below;
   name any difference in the PR body.
2. Create exactly the files in section 4 of the handover: .claude/settings.json (keep .claude/launch.json),
   .claude/skills/build-t-package/SKILL.md, docs/handoff/CLAUDE_CODE_AUTOBUILD.md (this handover, unchanged),
   scripts/claude/autobuild.ps1 and scripts/claude/autobuild.sh (section 6).
3. Fix the stale rows in docs/handoff/BUILD_STATE.md (T1.2 to T1.6 merged, PR numbers and commits from
   section 1) and add a dated session note: "Build tool switched to Claude Code (Sonnet 5.5), unattended;
   D-181 rules unchanged; chain stops at Gate B."
4. Run npm run check:copy and the CI-equivalent test suite; open the PR; gh pr checks --watch; merge with
   --squash --delete-branch only when every check passed; confirm the Cloudflare build of main succeeded and
   https://sparkfare.com/start still answers 404. Do not start T1.7 in this session.
End with STATUS: MERGED T1-CC0 <sha> or STATUS: STOPPED <reason>.

[handover file follows]
```

**Step 2: start the chain.** From the repo folder, in PowerShell:
```
pwsh scripts/claude/autobuild.ps1
```
or in Git Bash, WSL or macOS: `bash scripts/claude/autobuild.sh`. It runs T1.7 → T1.11, one fresh Claude Code session per package (like Antigravity's one package per conversation), and exits at the first stop or at Gate B. Logs land in `.claude/autobuild-logs/` (git-ignored; add the line to `.gitignore` in T1-CC0).

### `scripts/claude/autobuild.ps1`
```powershell
# Unattended Addendum T build: one Claude Code session per package, stop on the first non-merge.
$ErrorActionPreference = 'Stop'
$packages = @('T1.7', 'T1.8', 'T1.9', 'T1.10', 'T1.11')
$model = 'claude-sonnet-5-5'
$logDir = '.claude/autobuild-logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
foreach ($p in $packages) {
  if (Test-Path '.claude/STOP') { Write-Host 'STOP file found; exiting.'; exit 0 }
  $stamp = Get-Date -Format 'yyyyMMdd-HHmm'
  $log = Join-Path $logDir "$($p)-$stamp.json"
  Write-Host "=== $p started $(Get-Date -Format 'HH:mm') ==="
  claude -p "/build-t-package $p" --model $model --permission-mode bypassPermissions `
    --permission-prompts none --output-format json --max-budget-usd 40 | Out-File -Encoding utf8 $log
  $result = (Get-Content $log -Raw | ConvertFrom-Json).result
  $last = ($result -split "`n" | Where-Object { $_ -match '^STATUS:' } | Select-Object -Last 1)
  Write-Host "=== $p -> $last ==="
  if ($last -notmatch "^STATUS: MERGED $([regex]::Escape($p)) ") { Write-Host 'Chain stopped. Read the log and the owner-decision issue.'; exit 1 }
}
Write-Host 'T1.7 to T1.11 merged. Gate B issue should be open; the chain ends here.'
```

### `scripts/claude/autobuild.sh`
```bash
#!/usr/bin/env bash
# Unattended Addendum T build: one Claude Code session per package, stop on the first non-merge.
set -euo pipefail
packages=(T1.7 T1.8 T1.9 T1.10 T1.11)
model=claude-sonnet-5-5
logdir=.claude/autobuild-logs
mkdir -p "$logdir"
for p in "${packages[@]}"; do
  [ -f .claude/STOP ] && { echo "STOP file found; exiting."; exit 0; }
  log="$logdir/$p-$(date +%Y%m%d-%H%M).json"
  echo "=== $p started $(date +%H:%M) ==="
  claude -p "/build-t-package $p" --model "$model" --permission-mode bypassPermissions \
    --permission-prompts none --output-format json --max-budget-usd 40 > "$log"
  last=$(jq -r '.result' "$log" | grep '^STATUS:' | tail -1 || true)
  echo "=== $p -> $last ==="
  [[ "$last" == "STATUS: MERGED $p "* ]] || { echo "Chain stopped. Read the log and the owner-decision issue."; exit 1; }
done
echo "T1.7 to T1.11 merged. Gate B issue should be open; the chain ends here."
```

**To pause the chain:** create an empty file `.claude/STOP`; the runner exits before the next package (the running package finishes). **To resume after a stop:** fix or answer the issue, then run the script again; packages already merged are skipped by the skill's step 0.3 (it ends with `STATUS: MERGED <id> already` — the runner treats that as success because it matches `STATUS: MERGED <id> `).

`--max-budget-usd 40` is a per-package ceiling and an assumption, not a measurement; it only matters on API-key billing. Raise or remove it if a package stops on budget.

## 7. Risks and what covers them

| Risk | Cover |
|---|---|
| Agent merges something that shows to visitors | Flag stays `"false"` (deny list blocks deploys; flips need the owner); post-merge 404 smoke check; automatic revert; stop after two reverts |
| A deny pattern misses a dangerous command variant | Branch protection on `main` (owner: confirm "Require status checks" and "Do not allow bypassing" are on, so even a direct push fails); bypass mode won't run as root |
| Brand checks or Cloudflare builds are slow or flaky | Watch with interval; two fix rounds then stop; deploy confirm waits 20 minutes then stops |
| Context loss between packages | One fresh session per package; BUILD_STATE and this file are the memory, as with Antigravity |
| Copy goes in without a Guard read | Allowed while dark (as T0.2 to T1.6 did); Gate B collects every string for the Hub before anything goes live |
| Sonnet 5.5 vs Antigravity quality difference | Same acceptance tests, deliberate-bug standard and corpus thresholds; Gate B reviews the result |

## 8. Not verified by the Hub today
GitHub API was not reachable from the Hub's session, so open PRs, open `owner-decision` issues, branch-protection settings and the CI result of `8289510` were not checked; git shows no open `t/` branches for T1.x. Production was not fetched. The T1.7 approach in §5 is from reading the code, not from running it. Claude Code's step 0 re-checks all of this.
