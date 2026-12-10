# D-189 to D-194 · /start feedback, Google sign-in, shadow record · 2026-12-10 (staged for `state_DECISION_LOG.md`)

**Numbering (corrects an earlier Hub error):** the repo log already used **D-188 for Gate C** (three entries, Dec 9). The Hub had staged D-188 to D-191 for the /start decisions earlier on Dec 10 without checking the repo. Those files are deleted and replaced by this one. Last repo number is D-188; these take **D-189 to D-194**; the next free number is **D-195**. An "unattended gates" decision, if ever made, takes D-195.
**Sources:** owner messages Thu Dec 10, 06:28 (7 items), 06:34 ("decisions 1-4 all yes and record handoff to claude code"), 06:42 ("accept gate b check, enable google sign in button, apply database change for saved plans, turn on gate c plan in production. approve start the shadow. Give me the claude code instructions to fix all of this") and the later "yes do the step-library Guard read now / yes skip the confirmation email for Google users".
**Consult steps:** Frame, Ground, Guard, Audit. Personas, Revenue and Synthesizer skipped (bug triage and gate records; no new idea scored). Guard files:
- `claude/guard_read_gate_C_privacy_paragraph_0048_google_2026-12-10.md` (paragraph, 0048, P1 to P6)
- `claude/guard_read_C7_step_library_kit_links_tips_2026-12-10.md` (step library, K1 to K11)
- `claude/guard_read_google_skip_confirmation_email_D-194_2026-12-10.md` (skip confirmation, S1 to S10)

## Already recorded in the repo (no new number)
- **Gate B:** D-187 continued, owner reply "Accept", Gate B complete, C1 to C7 carried (repo log line 208). The Dec 10 "accept gate b check" repeats it. C1 closed in #558.
- **Gate C terms, four choices, privacy paragraph:** D-188 (repo log lines 209 to 211). The Dec 10 "apply database change" continues D-188: the owner now applies 0048 (runbook in the handoff).

## New decisions
**D-189, ADOPTED: chip row on the understood screen.** Amends D-180. Said topics first; one row "Also need to sort any of these?" with tap-to-add chips for unsaid topics; a tap adds an open item, not a question. Collapses to one "Add something" button if it pushes "Build my plan" past the D-187 measured length.

**D-190, ADOPTED: return save sheet and resume bar, both dark.** Sheet shows when the person returns to the plan tab after a partner or fare click, never before it, once per plan per session, "Not now" always. Resume bar "Continue your {destination} plan" with a "Not you? Clear" control. Own flags `ENABLE_PLAN_RETURN_SHEET` and `ENABLE_PLAN_RESUME_BAR`, default "false". The email save inside the sheet waits for the save box wiring (G2) and Guard-read strings.

**D-191, ADOPTED: Wallet.** Owner opens Apple Developer and Google Wallet issuer accounts. Build waits for saved plans being on. Interim: client-side `.ics` button (S4). Hub to check whether Apple's pass certificate renewal is manual yearly work (passive-ops conflict, [I]).

**D-192, ADOPTED: Claude Code fixes.** Handoff: `claude/handoff_CLAUDE_CODE_start_fixes_gate_C_google_D-189_to_D-194_2026-12-10.md` (P0 truth patch and record, S1 to S7, G1 Google, G2 save wiring, G3 privacy edits, G5 0048 replay, G6 switch-on PR held).

**D-193, ADOPTED (record of an approval already given): the `/start` shadow.** Owner approved the T4.1 flip (`ENABLE_PLANNER_START` "true", #576, Dec 9 about 21:01 Israel) and the T4.2 flip (`ENABLE_DEALS_PAGE` "true", #577, deal board at `/deals`, `/` unchanged). Owner repeated approval Dec 10 06:42. Two-week shadow to about Dec 23; metrics query `docs/planner_shadow_metrics.sql` (#579). Rollback: set the flag "false" and merge. The repo recorded these as "owner-approved" in `BUILD_STATE.md` without a decision-log entry or number; this is that entry. **Guard note:** Gate B's binding "nothing public until C1 to C7 close" was not met when the shadow started: C2 to C5 strings are visible on the live `/start`. P0 in the handoff fixes them first.

**D-194, ADOPTED (amended Dec 10): real Google sign-in, code only, and no confirmation email for signed-in verified users.** Clerk production already offers "Continue with Google" (`accounts.sparkfare.com/sign-in`, Hub read Dec 10), so no provider setup is needed. Conditions (Guard):
1. Real Clerk sign-in returning to `/start`; no placeholder or fake "You're in".
2. A planner sign-in creates no digest subscription, no consent row and no `users` row; the plan is saved against the email only.
3. The plan stays in the browser until the save step; nothing in the sign-in URL.
4. **Owner Dec 10: "skip the confirmation email for Google users."** A plan is saved as already confirmed only when the server verifies the Clerk session itself and Clerk reports the primary address verified; the address is read from Clerk, never from the request. Any other address, no session, an unverified address or a Clerk error uses the normal confirmation flow. The shortcut covers any Clerk-verified address, not Google only, unless the owner asks to narrow it. One "Your plan" email carries the private link and a stop link (no click needed). Reminders and fare watch keep their own confirmation. The privacy sentence "We email you first to confirm…" is replaced (P3) and the two ship together. Details: S1 to S10 in the Guard file.
5. Terms and Privacy links on Clerk's form are an owner action in the Clerk dashboard (item 188).

## Not decided by the owner's words: Hub's reading
"Turn on gate c plan in production" is read as: apply migration 0048 to production (owner command) and prepare saved plans for switch-on. **The switch itself (`ENABLE_PLANNER_V11` "true") is prepared as a PR and held** until the Guard conditions hold (P1 to P6, K1 to K11 as the Hub marks them, S1 to S10, save box wired, real-phone test). The owner can override; the Hub has said what that exposes: saved plans storing dates under a privacy paragraph whose lists are incomplete, and a kit and step library with unsourced claims. `ENABLE_PLANNER_HOME` (homepage) stays "false"; that is Gate E.

## Owner actions
1. Run the 0048 runbook (handoff section "Owner steps").
2. Wallet accounts (D-191).
3. Clerk dashboard: add Terms and Privacy links (D-194 item 5).
4. Real-phone test of `/start` on the Galaxy S25 Edge and an iPhone, for Gate E.
5. Tell the Hub when the handoff reaches Claude Code.
