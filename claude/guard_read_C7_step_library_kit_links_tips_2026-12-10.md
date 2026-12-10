# Guard read · C7 · planner step library, Trip kit, link map, destination tips, police block · D-187 carried item
Thu Dec 10, 2026. Repo read-only clone at `main` `40c1374`. Files read: `planner/plan-steps.js` (all 76 `PLAN_STEPS`, the `buildPlanSteps` tokens and generated strings), `plan-links.js`, `kit.js`, `plan-tips.js` (structure and 3 of 10 country entries), `plan-answers.js`, `police-checks.js`, `places.js` (`POL`, `INFO`), `questions.js` (prompt lines and the police fallback), `src/index.js` (Clerk helpers). Live web read for ETIAS and EES (see below).
Short consult: Frame, Ground, Guard, Audit. Convene, Price, Score skipped (copy and data-safety gate; no meter moves). Non-attorney guidance; have a licensed attorney review before anything binding is published.
**Ledger:** last verified Nov 13 (27 days; owner already told). This read rests on the repo.

**Frame (neutral):** Do the strings and links the planner can show today stay inside the referral-copy rules, the sourcing rule and the insurance block, so the planner can be switched on for saved plans?

## [Switching to AGENT_PRODUCT_REALITY]
- 76 steps in `PLAN_STEPS`, each with a worry, who, when, a "why", an optional link and an optional source. Advice-only steps are limited by `ADVICE_ALLOWLIST`; steps with digits in "why" need a source (the validator enforces this). [E]
- Destination tips (money, plugs, language, weather) come only from approved country guides: 10 countries (JP, GB, FR, IT, CO, GR, CR, DO, AW, BS), 30 tips, each with an official URL and an "as of" date (Nov 29). A destination with no guide shows no local facts. [E]
- `POLICE_CHECKS` is empty on purpose; the planner falls back to 9 older built-in cities in `places.js` `POL` (San Diego, Salem, Scottsdale, Takoma Park, Deer Park, Fullerton, Palm Desert, Hermosa Beach, Weare). Anything else shows "Not in our list yet". [E]
- `places.js` `INFO` holds currency, plug and weather lines for about 20 destinations from memory. `info()` is exported but **no code in `planner/*.js` calls it**, so nothing renders from it. [E, grep]
- Kit tiles link only through `KIT_LINKS`: partner links go through `/out/<slug>` and appear only when the partner is live; `safetywing` and `aviasales` are on `NEVER_LINKED`; no insurance step or tile exists. [E]
- The library names no Rover or TrustedHousesitters today; it links free Google searches. S3 in the handoff replaces those with the plain D-088 links. [E]

## [Switching to AGENT_LEGAL_COMPLIANCE]
**Result: CONDITIONAL.** No FAIL. The step library itself may stay as is; the conditions below must hold before `ENABLE_PLANNER_V11` is switched on, and K1 to K3 should be fixed with P0 because the kit shows on `/start` today.

### PASS
| Area | Check |
|---|---|
| Insurance | No insurance step, tile or link; `safetywing` on `NEVER_LINKED`. Roadmap Step 19 stays open. [E] |
| No bundles or itineraries as a service | Steps are a checklist with links out; no hotel, car or package bundle. [E] |
| No price prediction or "you saved $X" | None in the 76 steps or the kit. The generated fare line says "Lowest in our search data from <city>: <price> round trip. Price can differ on Aviasales." which is a data statement, not a prediction. [E] |
| Official links | Official sources carry an "Official" tag and a quote with an "as of" date; unofficial search links are tagged "Free link" and carry `nofollow`. [E] |
| Partner disclosure | `GROUP_DISCLOSURE` ("Sponsored links here: Sparkfare may earn a commission...") prints before the first sponsored link in a group; partner links use `rel="sponsored"`. [E] |
| Tips | Each tip is one sourced sentence from an approved guide with an official URL and date; the quotes I read (JP, GB, FR) are hedged and attributed. [E for 3 of 10 entries; I for the other 7, which go through the same approval path] |
| USPS hold-mail lines | "3 to 30 days", free, and the over-30-days advice match the USPS hold-mail page the step cites. [I; USPS page not re-read today] |
| Police fallback | "Not in our list yet" with the non-emergency line is honest and carries no claim. [E] |

### ETIAS and EES recheck (the one dated, fast-moving claim)
- The ETIAS step's source quote, as of 2026-10-16, says ETIAS is not in operation and no applications are taken. **Still accurate on Dec 10.** The EU's own pages say it is not in operation and that the EU will announce the date several months ahead; the Commission's home-affairs page still shows "last quarter of 2026" in its notice, while press reports (Connexion) say a 2026 start now looks unlikely. [E, web, Dec 10; the travel-europe.europa.eu ETIAS page returned an error when fetched, so I read the home-affairs page and the EU search snippets, not the live ETIAS page]
- EES: fully operational at all external borders since Apr 10, 2026, per press (Kayak, The Points Guy, Georgetown). **The library has no EES step.** [E for the step list; press for the date]
- **Condition K6:** keep the ETIAS wording as "not in operation yet; check the official page" and never state a start date. Re-read the official page when the owner is told ETIAS has a date. Consider an EES awareness step (fingerprints and photo at first entry, may add time at the border) only with an official source; Hub does not add it from press.

### CONDITIONAL: edits and checks
| # | Where | Problem | Condition |
|---|---|---|---|
| K1 | Kit tile "A house-sitter": "Free sitters who stay over while you're away." | "Free" is misleading: the sitters do not charge, but house-sitter platforms charge the homeowner or the sitter a membership. Once S3 links TrustedHousesitters, the claim sits next to a paid product | Replace with "Sitters who stay at your home while you're away. Check what the site charges and meet them first." Pair with the D-088 vetting line and D-088c lane disclosure line beside the first sitter link |
| K2 | Kit tile "Spend like a local": "A card with no foreign fees and the real exchange rate." (Wise) | Absolute product claim about a partner; not sourced | "A card built for spending abroad. Check the fees and exchange rate before you pick." The partner's own page makes any fee claim |
| K3 | Kit tile "Parking at <airport>": "Lining it up ahead is usually cheaper than driving up." | Unsourced price claim | "Compare options ahead of time." Drop "usually cheaper" unless the owner supplies a source |
| K4 | Kit tiles: "Meets you at arrivals with your name on a sign" (Welcome Pickups), "keep your number, skip the roaming bill" (eSIM) | Partner service claims, unsourced; "keep your number" is not true of every eSIM plan | Soften to what the partner page says, or hedge: "Some plans let you keep your number. Check before you buy." |
| K5 | Buttons "Get the card", "Get an eSIM", "Get a VPN", "Get a mailbox" | I checked only the banned phrases named in the project instructions ("book", "secured"); none appear. The full banned list in the referral-copy rules file was not re-read in this pass [U] | Quality gate on the final strings against the full list before V11 |
| K7 | Step links for sitters, house-check services, kennels (S3) | Today these are free Google searches. D-182 Q6 requires a Hub read of the rendered strings before plain brand links go live | Claude Code sends the rendered S3 strings (link text, vetting line, disclosure line); Hub reads them. Plain unpaid links only; no affiliate tag; `utm_source=sparkfare`; no "recommended" or "trusted" wording |
| K8 | Steps with an "ask" or "share" text (messages the person sends to a sitter, neighbor, landlord) | I read all 76; they contain no claim about a third party's products. Wording like "please check the stove" is advice to a person, not a product claim | PASS as read. Any new ask text goes through the usual gate |
| K9 | Legacy police list `POL` (9 cities) | The rows are from memory with no source, quote or date, unlike the table rows (which must carry them). The page shows them as facts ("Not for vacant homes...", "Ask 48 to 72 hours ahead") | Before V11: show each legacy row with its official page and "checked <date>", or hide the row until T3.4 research replaces it. Do not show an unsourced limit as fact |
| K10 | `INFO` in `places.js` (currency, plugs, weather from memory) | Not rendered today (no caller). Would break the "no made-up local fact" rule if wired | Delete it, or leave it unused. Any wiring comes back to the Hub |
| K11 | Police block, "Sparkfare never stores your address or dates" | Already P4 in the Gate C read. Listed here so it is not lost | P4 |

### Not read (stated, not guessed)
- 7 of 10 country-tip entries and the live rendering of every step on a phone. [U]
- D-180 and v13 copy beyond what the code shows. [U]
- Photo licences for destination cards (S1). Owed separately.

## [Switching to AGENT_QUALITY_AUDITOR]
1. Status grounded: PASS (commit and files named; ETIAS web read dated). 2. Scope: PASS. 3. Statistics: N/A. 4. Legal-adjacent labeled non-attorney: PASS. 5. No fabrication: PASS; the fetch error on the ETIAS page and the 3-of-10 tip sample are stated. 6. Assumptions named: PASS (K5 [U], USPS [I]). 7. Conflicts surfaced: PASS (Commission notice vs press on the ETIAS date; "Free" sitters vs paid membership). 8. Attribution intact: PASS. 9. Ledger respected: PASS, no persona reacted. 10 and 11: N/A.
STATUS: PASSED

## Result for the switch-on list
C7 is **read**: CONDITIONAL on K1 to K7, K9, K11 (P4). Fix K1 to K3 and K9 with P0 (they are visible on `/start` now). K5 and K7 close when Claude Code sends the rendered strings.
