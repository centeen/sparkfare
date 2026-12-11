# Handoff to Claude Code · /start: truth patch (#581) and "Also needs sorting" chips · 2026-12-11

**From:** Hub (Sparkfare Design Council). **Owner approval:** Dec 11, "write it". Work already approved under D-189 (chips), D-192 (P0 patch) and D-088 (sitter line). No new decision number. Merging needs the owner's per-PR approval, after the Hub reads the rendered strings.

**Basis:** `main` at `556f269`; PR #581 head `241f7dc`; live `/start` on Dec 11. Re-pull first.

## Part A · Finish PR #581 (do this first, do not rebuild it)
#581 already holds the P0 truth patch (C2 to C6, P4, K1 to K4, K9, K10) but is not in `main`. A trial merge on `556f269` conflicts in two files. If #581 was closed on purpose, say why and stop.

1. **`planner/render-pass.js`, `saveBox()`:** take #581's version (no email box, no reminder or fare-watch options, "Your plan stays in this browser."). **Keep** `walletButtonsHTML()` inside that card, below the sentence: the owner asked for the "Coming soon" buttons (#602), and they claim nothing. Remove imports that become unused.
2. **`tests/t1_5_plan_screens.test.js`:** expect the new sentence, no `<input>`, and the "Coming soon" wallet buttons. Drop "Apple Wallet|Google Wallet" from #581's `doesNotMatch` lines for the save card. Keep "From your confirmation". Remove the `perks` import and assertion, as #581 does.
3. Update `tests/planner_wallet_soon.test.js` if it expects the old two-state card. The Away Pass buttons stay.
4. **House-sitter tile (`planner/kit.js`):** after #581's sentence, add "Sparkfare doesn't vet sitters. Choose someone you trust." (required by D-088; the live tile has no vetting line).
5. After merging `main` in, confirm none of these is left in `planner/`: "usually cheaper than driving", "no foreign fees and the real exchange rate", "Free sitters who stay over while you're away", "never stores your address", "Nothing is emailed", "Live helper pages". Other "free sitters" and "usually cheaper" lines in `questions.js` and `plan-steps.js` are not in the C7 list: report them, do not change them here.

## Part B · Fix the chips (separate small PR, after A)
**Seen live:** on "Here's what I understood", tapping a chip under "Also needs sorting" adds no card. On the Lisbon example, "Mail & packages" leaves "1 of 2 sorted" and "1 still open" unchanged. On a Mexico City sentence the chip disappears and the counts stay.

**Cause [I, from the code, not debugged]:** `handleAction` in `planner/main.js` runs `tap-q`, which sets `S.w[id]` but not `S.added[id]`. `inPlan()` in `planner/topics.js` reads only `said`, `added` and answered topics. The `add-topic` action already does this correctly through `addTopic()` in `planner/render-next.js`.

**Also:** the same `switch` holds two `case 'tap-q'` and two `case 'q-more'` blocks (around lines 460 and 516). Only the first of each runs. Delete the dead copies.

**Expected (D-189):** a tap on an "Also needs sorting" chip adds that topic's card, raises the total in "n of m sorted" and in "n still open", removes the chip, and drops the topic from the "come later" line. It carries into the plan after "Build my plan". The home-page chips ("Or tap what needs sorting") behave as they do now.

**Tests:** drive the click handler, not only the render: tap a chip on the understood page and assert the card, both counts and the plan page. Plant three deliberate bugs; each must fail a test.

## Both PRs
- Test at 280, 360, 390, 430 and 800 px, zero new console errors, screenshots. `/api/leave-by-plan/status` already returns 404 on load: say whether that is expected.
- List every new or changed string under "Strings for Guard read".
- Change no flag and apply no migration. Report whether merging to `main` can run a migration (item 288) before merging.
- Set the `BUILD_STATE.md` rows to merged, including the Dec 10 rows still marked "PR OPEN".

## Not in this handoff
Days stepper (S2), airport select (S1), routing sitter links through `/out/` (S3), saved plans (G1 to G3).
