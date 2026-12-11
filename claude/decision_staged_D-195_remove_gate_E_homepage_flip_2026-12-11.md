# Decisions staged · D-195, D-196 · Fri Dec 11, 2026

Fold into `state_DECISION_LOG.md` owed (item 212). Check the repo log before using the numbers (item 287).

**D-195** (about 08:45). Owner: "remove the conditions in Gate E from the plan. We don't need to wait. There is little to no traffic on the site and nobody cares. Once the new version is in place we will start promoting."
- Gate E (Addendum T) is removed: no two-week `/start` shadow, no open-P0 condition, no real-phone test before the flip. Supersedes "switched only at Gate E" in D-182 Q2.
- Hub reading: this also drops "no flips on a Friday or before a trip" for this flip.
- Not removed: Guard conditions on live copy. Hub advice: merge PR #581 and the chip fix first.

**D-196** (about 08:48). Owner: add the "Sign up" link and the email alert form to the new page "as a condition for moving it to sparkfare.com", with the link in the header as part of the switch.
- The one flip condition now: both exist and work on the planner page. Closes item 301 once built.
- Hub defaults: reuse today's signup path and wording; form sits after the fares section.

Handoff: `claude/handoff_CLAUDE_CODE_remove_gate_E_flip_homepage_D-195_2026-12-11.md`.
