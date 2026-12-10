# Guard read · skip the confirmation email for signed-in Google users · D-194 item 4 amended
Thu Dec 10, 2026. Owner instruction: "yes skip the confirmation email for Google users". Files read: `src/tripPlans.js` (save, confirm, purge), `src/planReminders.js`, `src/index.js` (`getClerkSession`, `fetchClerkEmail`, `fetchClerkEmailVerified`, `ensureUserRow`), `migrations/0048_trip_plans.sql`, `privacy.html` (paragraph "Saved trip plans and fare watches"). Repo `main` `40c1374`.
Short consult: Frame, Ground, Guard, Audit. Convene, Price, Score skipped (privacy and consent change; no meter moves). Non-attorney guidance; have a licensed attorney review before anything binding is published.

**Frame (neutral):** May a plan be saved without a click-to-confirm email when the person is signed in through Clerk and Clerk has verified the address, and what must change in the code and the privacy paragraph if so?

## [Switching to AGENT_PRODUCT_REALITY]
- Today every save (`handleTripPlanSave`) takes the email from the request body, stores the plan unconfirmed (`pending_until` 7 days), and sends a confirmation link. Only the link click sets `confirmed_at`. The response is identical whether or not the address can receive mail. [E, `src/tripPlans.js`]
- `trip_plans` is keyed by `email` with no user id. No schema change is needed to save a plan as already confirmed. [E, migration 0048]
- The Worker can already verify a Clerk session (`getClerkSession`) and ask Clerk whether the primary address is verified (`fetchClerkEmailVerified`, built for D-081). [E, `src/index.js` 2843 to 2897]
- The planner client does not call `/api/plan` yet (G2). Nothing here is live. [E]

## [Switching to AGENT_LEGAL_COMPLIANCE]
**Result: CONDITIONAL.** The shortcut is sound when the server, not the browser, proves the address. Without that it is a way to save plans to other people's email addresses without their consent. No FAIL.

Why the confirmation exists: it proves the person controls the address, so nobody can sign a stranger up. A Clerk-verified primary address proves the same thing, so the click adds nothing for that person.

### Conditions (all required)
| # | Condition |
|---|---|
| S1 | **The server decides.** The save route skips confirmation only when it verifies a Clerk session token itself and Clerk reports the primary address `verified`. The email is read from Clerk, never from the request body. A client flag such as `signedIn: true` or an email field is ignored on this path |
| S2 | **Own address only.** If the person types any other address, even while signed in, the normal flow runs: confirmation email first, nothing kept until the click |
| S3 | **Unverified or no session falls back** to the normal flow. Any Clerk error falls back too, never to "saved" |
| S4 | **Which sign-ins count.** The rule is "Clerk-verified primary address", which covers Google and Clerk's email-code sign-in alike, because both prove the address. To limit it to Google only, Claude Code can check the verification strategy on the primary address [I: the Clerk field name is not confirmed; check the SDK]. Hub default: verified Clerk session, not Google only |
| S5 | **Reminders and fare watch keep their own opt-in and email.** They are recurring emails (at most six per plan; fare drops) and are separate choices from saving. Each stays an explicit, unticked-by-default choice with its own confirmation email until the owner says otherwise. Saving a plan does not turn them on |
| S6 | **What the person gets.** Immediate on-screen "Saved" with the private plan link, and one transactional email "Your plan" with the link and a stop link, so the link is not lost (item 7: people leave and need a way back). No click needed. If the owner wants no email at all, the link is shown on screen only and is lost when the tab closes; Hub default keeps the one email |
| S7 | **Stop and delete work the same.** The stop link and the delete button delete the plan at once; the 180-day and 30-day retention rules are unchanged. The "7 days if unconfirmed" rule does not apply to these plans because they are confirmed at save |
| S8 | **No digest, no consent row, no `users` row.** Saving a plan does not call `ensureUserRow` and writes nothing to subscription or consent tables. The planner stores the plan against the email only |
| S9 | **Limits stay.** The 10-minute cooldown and five open plans per address stay. On this path the server may return real errors ("You have 5 saved plans") because the address belongs to the signed-in person, so there is nothing to enumerate |
| S10 | **Strings Guard-read before merge** (below) |

### Privacy paragraph change (P3, replaces "keep as is")
Current sentence: "We email you first to confirm, and nothing is kept as a plan until you do." Proposed, to be read again as rendered text before merge:

> "If you are signed in to Sparkfare with a verified email address, we save the plan to that address straight away and email you its private link. If you are not signed in, or you use a different address, we email you first to confirm, and nothing is kept as a plan until you do."

Also check the nearby retention sentence still reads true: "7 days if unconfirmed" applies only to the second case; add "(unconfirmed plans)" if the sentence does not say so. The reminders and fare-watch sentences stay as they are (S5).

### Proposed strings (not approved; Guard read of the rendered text is still owed)
- Signed-in save button: "Save this plan to {email}" (email from Clerk, shown so the person sees where it goes)
- After save: "Saved. We've emailed you the link to this plan." / "Delete this plan" / "Stop"
- Not signed in: unchanged "Check your email to confirm this plan. Nothing is saved until you do."
- Different address typed while signed in: "We'll email that address first to confirm."

## [Switching to AGENT_QUALITY_AUDITOR]
1. Status grounded: PASS (files and lines named). 2. Scope: PASS. 3. Statistics: N/A. 4. Legal-adjacent labeled non-attorney: PASS. 5. No fabrication: PASS; the Clerk strategy field is marked [I]. 6. Assumptions named: PASS (S4, S6 default). 7. Conflicts surfaced: PASS (existing paragraph sentence vs the shortcut). 8. Attribution intact: PASS. 9. Ledger respected: PASS. 10 and 11: N/A.
STATUS: PASSED

## Result
Owner's instruction accepted as D-194 item 4 (amended). The shortcut and the privacy sentence ship together or not at all; neither is live until G2 and the V11 switch-on. Hub decisions needed from the owner: none. Defaults the owner may change: reminders and fare watch keep their own confirmation (S5); one "Your plan" email is sent (S6); the rule covers any Clerk-verified address, not Google only (S4).
