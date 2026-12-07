# Addendum T, Amendment 1: build from prototype v13 (Dec 7, 2026)

**Status:** owner decision, Mon Dec 7, 2026, 15:15 Israel, in a Claude planning session: commit prototype v13 and "an amendment that points Addendum T at v13 (screens, topics, phone checks), keeping your Dec 6 scope". The next agent session logs this in `state_DECISION_LOG.md` with the next free D-number, quoting this line (see section 9 on numbering).
**Amends:** `docs/handoff/ADDENDUM_T.md` (and its copy `claude/handoff_CLAUDE_CODE_ADDENDUM_T_PLANNER_V11_2026-12-06.md`). Where this file and Addendum T disagree, this file wins. Everything it does not mention stays as written, including all of section 4 and 4a (autonomous mode), the Q1 to Q7 answers (D-069 in the repo log), the gates, the flag `ENABLE_PLANNER_V11`, migration `0048` and the sample-data bans.
**For:** Antigravity (Orchestrator, auto mode) or Claude Code.
**Timing:** T0.2 has not started (no `t/t0-2-*` branch on Dec 7). Start T0.2 from v13, not rev 24d.

---

## 1. New input

| | |
|---|---|
| File | `docs/prototypes/sparkfare_prototype_v13.html` (reference only; its data is sample data) |
| Source | Claude artifact "Sparkfare prototype v13 · Travel Pass", https://claude.ai/artifact/LN7hKmB3P8HwyPciZSjszS |
| Version | `1796648964-7134` (Dec 7, 2026) |
| Integrity | sha256 `77179224512f148a2676b19c6487f81cad52b3faf0020396c36f3d0fa74294ac`, 305,559 bytes, 2,087 lines; byte-for-byte the artifact's `index.html` |
| Design records (Claude project) | `claude/record_prototype_v13_travel_pass_all_topics_2026-12-06.md`, `claude/record_prototype_v13_fold_answered_measured_vs_v12_2026-12-07.md`, `claude/record_prototype_v13_option_B_said_opens_first_2026-12-07.md`, `claude/record_prototype_v13_phone_sizing_said_first_one_decision_2026-12-07.md` |

The rev 24d file stays in `docs/prototypes/` as history. v13 grew out of rev 24d (via v12), so every rev 24d function named in Addendum T section 5.2 is still in v13, usually wrapped by a later override in the same file. **When a function is defined more than once, the last definition is the behavior to port.**

## 2. What v13 changes, in one table

| Area | Addendum T (rev 24d) | Amendment 1 (v13) |
|---|---|---|
| First screen | Plan screen with at most one question up front (T1.4 one-question rule) | **Trip pass** (From → To, dates, nights, travellers, trip type, people chips, "You said" with Edit text), then **only the topics the person mentioned, plus Dates** when there are no exact dates, each with its answers open. One line names the topics that come later. Answered topics fold to one line with Change. No "doesn't apply" or "Not needed" answer anywhere |
| Topics | 9 worries | **13**: adds `visa`, `security`, `pool`, `car` (section 4) |
| Plan page | Getaway plan with at-a-glance rows and ring | Boarding-pass header; **one "Next to decide" card** ("1 of N", "Decide later"); person filters when 2+ people have steps; Up Next; ticket-style timeline; tabs To do / Helpers / Tips & Trip kit; a closed **"Anything else to sort?"** list at the end of To do; one save card; Away Pass |
| Reader | Rules (T1.1) | Same, plus: people (`readParty`), what the person said (`S.said`) recorded before defaults are added, two-stop titles, relative dates, capital-letter rule for place names that are also words |
| Phone | 375 and 1,440 px | 360, 390, 430 and 280 px (280 stands in for large system text) plus 1,440 (section 7) |

## 3. Package changes

**T0.2 Prototype split.** Split **v13** into the `planner/` modules of section 5.2, behavior unchanged. Add these modules:

| Module | From v13 | Notes |
|---|---|---|
| `planner/people.js` | `readParty()` | Pure. Counts and roles only (adults, kids with ages, "family of N", solo). Helpers ("stays with my sister") are not travellers. Names never leave the tab |
| `planner/topics.js` | `GROUPS`, `topicsAll()`, `inPlan()`, `laterTopics()`, `counts()`, `decisionsOpen()` | Which topics show where (section 5). Replaces the one-question logic in `planner/questions.js` |
| `planner/render-checklist.js` | the v13 `renderPlan()` (trip pass and mentioned topics), `tcard()`, `needsMore()` | First screen |
| `planner/render-next.js` | the "Next to decide" section and `decLater()`, `addTopic()` in the v13 `renderPass()` | Plan page decision card and "Anything else to sort?" |

Dialogs: see section 9.3 before porting the sheets. Do **not** port these v13 leftovers; they are dead or removed by Dec 7 decisions: `setNA()`, `unNA()`, `naLine()`, `openRow()`, `NAL` and the `.nab`, `.nac`, `.rwo`, `.rwl .tk.rw` styles ("Not needed" was removed); the `#plan`/`#getaway-plan`/`#print` hash routing (use the real routes in T1.9); the prototype banner and "Give feedback" link; the A+ toggle stays.
- Acceptance (adds to Addendum T's): the 20 fixed inputs for the snapshot test include the three Dec 7 test sentences in section 6, and the snapshots are taken from the v13 file.

**T0.3 Sentence corpus.** Add cases for: people ("with my wife and our 2 kids", "family of 4", "solo", "we" alone → 2 with a check flag, "stays with my sister Ana" → helper, not traveller); place names that are also words ("Nice", "Split", "Turkey" vs "turkey" at Thanksgiving, "Jordan"); two stops ("Florence and Venice"); relative dates ("next month", "in 3 weeks", "spring break"); and, for every sentence, the expected **said** list (section 5.3). Include "flying from Chicago" with `flights` and `getting` expected in `said`: the prototype misses this today, so it is a T1.1 fix.

**T1.1 Trip reader.** Add to the acceptance: the `said` list matches the corpus for at least 95% of sentences, and 100% on the safety rule that a default (House, Passports, Getting there added for every trip abroad) is never reported as something the person said.

**T1.4 Worries and the one question → topics and "Next to decide".** Replace the one-question rule with section 5. Answer ids for the new topics are in section 4.

**T1.5 Plan and getaway screens.** Build the v13 layouts (sections 2 and 5) on brand tokens. Acceptance adds section 7's phone checks and lengths.

**T1.6 Passport, ETIAS, UK ETA.** The `visa` topic is link-only: the answer adds a step pointing to the official government page for the destination; no visa or entry rule is stated in Sparkfare's words. ETIAS and UK ETA lines stay as Addendum T specifies.

**T1.10 Events.** Add `planner_topic_added {worry}` (from "Anything else to sort?") and `planner_decide_later {worry}`. Same validation rules; no dates, names or text.

**T1.11 Print.** The print view follows the v13 plan page order.

**T2 Keep and come back.** Unchanged in scope (Q3a fare watch, Q4a reminders, saved plans). The v13 save card still shows a reminders sample with the reminder box ticked; the Q4a reminder opt-in must be **unticked** by default until the Guard reads it (open item 266 in the Claude project). The v13 Away Pass has Wallet and Print buttons: drop Wallet (Wave 2 per Addendum T section 2), keep Print. Also drop the save card's "Unlocks Apple and Google Wallet and your calendar" line; say only what v1 gives (the link and the calendar file).

**T3 Services and facts.** The four new topics need entries in the section 8.1 link mapping. Home security: "Smart plugs" and any alarm brand stay generic wording under Q6b until a live partner and a Guard read exist. Pool and car: advice steps only, no partner links.

**Effort.** About +2 to 3 agent build days over Addendum T's 32 to 42 (new topics and steps, people reader, two new render modules, wider phone matrix). Estimate, not measured.

## 4. New topics: answer ids (add to the T1.4 table)

| Worry | Group | Answer ids | Abroad only |
|---|---|---|---|
| visa | Papers, money and phone | `need`, `checked`, `applied` | yes |
| security | At home | `alarm`, `lights`, `basic` | no |
| pool | At home | `service`, `someone`, `self` | no |
| car | At home | `drive`, `garage`, `airport` | no |

Groups and order (from v13 `GROUPS`): Getting there: `flights`, `getting`. Papers, money and phone: `papers`, `visa`, `money`, `phone`. At home: `pet`, `house`, `security`, `mail`, `plants`, `pool`, `car`. `papers`, `phone` and `visa` are hidden for domestic trips; `flights` only when the trip needs a flight. Each answer feeds dated steps through the unified step library (T1.3); add the new steps with `source` on any factual why-line, or reword them as advice.

## 5. Which topics show where (replaces the one-question rule)

1. **First screen:** show the topics in `said` (the person mentioned them) as full cards with their answers, plus Dates when there are no exact dates. Show nothing else, apart from one line naming the other topics: "{first three topic names} and {n} more come later, on your plan. Add only what fits your trip." An answered topic folds to one line (name, status, Change). A topic that needs a follow-up detail (a helper's name) stays open until it has one. The count reads "{done} of {applicable} sorted", over the topics on this screen only.
2. **Plan page, "Next to decide":** one card at a time with the open question in place. Order: Dates first if open; then the topic the person just added; then the rest in group order; topics moved by "Decide later" go to the back. The header's "To decide" counts only these.
3. **Plan page, "Anything else to sort?":** a closed list at the end of the To do tab with every topic not yet in the plan. Tapping one adds it to `added` and makes it the next decision; its answer creates its dated steps.
4. **No "doesn't apply" answer.** A topic that does not fit a trip is simply never added.

### 5.3 Plan state additions (amends Addendum T section 5.3)

```json
{
  "said":  ["pet", "mail"],
  "added": ["pool"],
  "decLater": ["dates"],
  "party": { "adults": 2, "kids": [9, 6], "check": false }
}
```

- `said` and `added` are worry ids; `decLater` is worry ids or `"dates"`. They may be stored on Save with the rest of the plan.
- `party` holds counts and ages only, never names. It may be stored on Save; it never goes into events.
- Remove the v12/v13 prototype fields `na`, `open2` and `ampOpen` (UI-only or removed).

## 6. Test sentences that must behave as the prototype does

| Sentence | First screen shows | Not shown on the first screen |
|---|---|---|
| "Lisbon in April for 8 nights. The dog stays with my sister." | Dates; pet (answered "known", folded, helper "Sister") | all other topics; Passports and The house never tagged "From what you said" |
| "2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail." | Dates, pet, mail; people chips: 2 adults, 2 kids | all other topics |
| "Long weekend in Mexico City, flying from Chicago." | Dates; after the T1.1 fix also Flights and Getting there | all other topics |

## 7. Phone checks (add to Addendum T section 11)

Test widths: 360 × 780, 390 × 844, 430 × 932 and 280 × 606 (large system text stand-in; the owner's Android renders about 30% larger), plus 1,440 desktop. At every width:
- No sideways scroll and no element past the screen edge (the header's save button included).
- The undo bar ("New plan started… Undo") spans the screen, at most two lines; it is never one word per line.
- On phones (600 px and under) each timeline step shows its date in a strip above the step, not in a side column; the strip hides when there are no dates; nothing overlaps the check circle.
- Pass fields wrap rather than clip with large text; no fake airport codes ("JAP", "HOME"): a place without a real code shows its name.
- 44 px targets, visible focus, AA contrast, `prefers-reduced-motion`.

Lengths at 390 × 844, averaged over the three section 6 sentences, no worse than the prototype by more than 10%: first screen 1.95 screens, first question at 0.64 screens, plan page 4.02 screens.

## 8. Copy for the Guard read (adds to Addendum T section 9)

New strings: the four new topic questions, answers and steps (visa, security, pool, car); "From what you told us"; "{…} come later, on your plan. Add only what fits your trip."; "Next to decide"; "1 of {n}" / "Last one"; "Decide later"; "Anything else to sort?"; "Add only what fits this trip. Each one adds its own dated steps."; "{topic} sorted · {done} of {total}". Rules as before: no "book", no "AI", no "you saved", the visa card official-links only.

## 9. Owner decisions this amendment raises

Open each as an `owner-decision` issue (section 4a) and keep building what does not depend on it.

1. **Palette.** v13 uses a navy, gold and accent-blue "Travel Pass" palette (navy `#0F2F57`, deep navy `#0A2342`, blue `#1B4F8A`, gold `#FFC93C`). Addendum T's rule stands: colours come from `brand/tokens.css` only, never the prototype's. Build the v13 **layout** on current tokens. **Decided 2026-12-07 (owner): add the Travel Pass palette.** It is now in `brand/tokens.css` as `--tp-navy`, `--tp-navy-deep`, `--tp-blue`, `--tp-gold`, `--tp-gold-ink`, `--tp-page`, `--tp-card`, `--tp-line`, `--tp-muted` and `--tp-alert`; existing tokens are unchanged, so no live page changes. Use these names in the planner, never the prototype's hex values. Text on `--tp-gold` is `--tp-navy-deep` (10.3:1); every pair the prototype uses passes WCAG AA (lowest 5.2:1, muted on page). Still open before any public surface uses them: night-theme values (the prototype has none) and the Archivo font (not in `brand/fonts.css`; adding it means a new `@fontsource` package, so test the lockfile with `npx npm@10 ci`). Until then the planner keeps Space Grotesk and Inter.
2. **Decision numbering.** The repo's `state_DECISION_LOG.md` used D-068 and D-069 on Dec 6 for autonomous mode and Q1 to Q7; the Claude project's decision log already uses D-068 and D-069 for other decisions and is at D-180. Ask the owner which log is the master before logging this amendment. Until then, log it in the repo with the next repo number and note the project's D-179 and D-180 (Dec 7 design decisions) as the source.
3. **Dialogs vs the M7 no-pop-up test.** v13 opens its sheets (paste a booking, write the ask, sign-up) and the "Start over" confirmation with `<dialog>.showModal()`, always from a tap, never on load, scroll or exit. `tests/m7_conversion.test.js` bans the string `.showModal()` in every served `.html` and `.js` file, so a straight port fails it (the prototype file itself is excluded because `docs/prototypes/` is never served). Options: (a) port the sheets with `show()` plus the existing focus-trap code, no `.showModal()`; (b) narrow the test to ban only unprompted modals (on load, timer, scroll or exit), which is its stated intent. Recommendation: (a) for T0.2, so no test changes; ask the owner only if (a) breaks keyboard or screen-reader behavior.
