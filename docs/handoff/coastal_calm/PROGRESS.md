# Coastal Calm progress log (D-203)

Integration branch: `coastal/redesign` (never merged to `main` by the agent).

## P0 discovery: real files behind every route

| Route | Served by | File / generator |
|---|---|---|
| `/` | Worker `src/index.js` (`homePageEnabled`): `start.html` through `renderHomePage` (`src/homePage.js`); flag off: `index.html` as deal board | `start.html`, `planner/*.js`, `planner/planner.css`; `index.html` |
| `/start` | Worker, flag `plannerStartEnabled` | `start.html` |
| `/deals` | Worker, flag `dealsPageEnabled`, `renderDealsPage` | `index.html` |
| `/data/`, `/data/<slug>` | static assets, generated | `data/*.html`; generator `Phase 17 pSEO Generator (Step 106).py` |
| `/flight/<origin>/<dest>` | Worker template | `src/index.js` |
| `/check` | Worker, `ENABLE_PRICE_CHECK` | `check.html`, `src/priceCheck.js`, `src/checkOg.js` |
| `/time-off`, `/time-off/<origin>` | Worker | `src/ptoPages.js`, `src/ptoCalendar.js` |
| `/away-mode` | static | `away-mode.html` |
| `/plan` | Worker, `ENABLE_LEAVE_BY_PLAN` | `plan.html`, `plan-entry.js`, `leave-by-rules.js` |
| `/leave` | Worker, `ENABLE_LEAVE_READY` | `leave.html`, `src/leaveReady.js`, `long-leave.js` |
| `/home-card`, `/card/<id>` | Worker, `homeCardEnabled` | `home-card.html`, `src/homeCard.js` |
| `/digest`, `/digest/*` | Worker | `src/digestArchive.js`, `src/emailTemplates/dailyDigest.js` |
| `/how-it-works` | Worker | `how-it-works.html` |
| `/pricing` | Worker, `ENABLE_PLUS_WAITLIST` | `src/plusWaitlist.js` |
| `/disclosure`, `/privacy`, `/terms`, `/about` | static | `disclosure.html`, `privacy.html`, `terms.html`, `about.html` |
| `/blog`, `/blog/<slug>` | static, generated | `blog/*.html`; generator `Phase 20 Blog Generator.py`; country guides `src/countryGuides.js` |
| `/sign-in` | static (Clerk) | `sign-in.html` |
| `/sign-up` | hosted on `accounts.sparkfare.com` (Clerk dashboard, not in this repo) | n/a |
| `/hub`, `/reward-terms` | Worker, `ENABLE_T3_REFERRALS` | `hub.html`, `reward-terms.html`, `src/rewards.js` |
| `/account`, `/watchlists`, `/trips`, `/preferences`, `/welcome`, `/passport`, `/404` | static / Worker | `account.html`, `watchlists.html`, `trips.html`, `preferences.html`, `welcome.html`, `passport.html`, `404.html` |

Shared shell: `brand/tokens.css`, `brand/fonts.css`, `brand/header.{html,css,js}` (generated from `src/siteHeader.js` by `scripts/apply-shared-header.mjs`, which rewrites ~980 pages, both generators and the Worker templates), `site-footer.js`, `ybug.js`, `src/emailTokens.js`.

## P0: tokens, fonts, hero image, header, footer, phone menu, Feedback pill: BUILT (not yet merged)

- `brand/tokens.css`: Coastal Calm `--sf-*` tokens; every older name (`--paper`, `--card`, `--sage`, `--spark`, `--tp-*` ...) now resolves to a Coastal value, so every page recolours at once. `--sage` (action colour) is Twilight Slate; `--spark` (Deal chip fill) is `#A8561E` with white text (contrast fix, section 0.4). A night block is kept (Coastal-derived dark values), because removing night mode would remove a working feature.
- Fonts self-hosted: Plus Jakarta Sans 600/700/800 (+ OFL licence), IBM Plex Mono 400/500/600.
- Hero: `brand/images/hero-family-departure.jpg` (1600 px wide, 347 KB).
- Header: one sticky 64 px bar; `My plan` (revealed only when `/api/planner/status` says the planner is on, so it never links to a 404), `Deals`, `Vacation days`, `Away Mode`, `Sign in`, `Start a plan →`; phone: logo, `Start a plan →`, 44 px menu button (aria-label, aria-expanded) with `How it works` and `Sign up` inside. `Time off`/`Leave-by plan`/`Check a price`/`Routes` left the header (footer carries them).
- Footer: full-width Twilight Slate, 4 columns, both referral lines kept verbatim, `A+ Larger text` toggle (`html.sf-large-text`, remembered in this browser). A page's own `<footer>` text is moved into the bottom bar.
- Feedback pill: own pill in `ybug.js` (opens Ybug via `Ybug.open('feedback')`, built-in launcher hidden by `hide_launcher`).

### Not verified (P0)
- No browser run yet: screenshots at 360/390/430/1280, console errors, sideways scroll.
- Ybug `hide_launcher` and `Ybug.open('feedback')` are from Ybug's public docs, not tested against the live widget (the widget only loads on sparkfare.com).
- `A+` scales rem and token-sized text only; text with hard-coded px does not grow.
- Footer link `All routes` has no hard-coded route count; `Home card` links to a route that is 404 while its flag is off.
- Full `npm test` and `npm run check:copy` for P0: see the entry below when run.

### P0 review by Claude Code (rev 2 handoff), Dec 12
- Kept the Antigravity P0 work and reviewed it against `HANDOFF.md` (rev 2). `HANDOFF.md` is now the rev 2 file; `ANTIGRAVITY_SETTINGS.md` and `KICKOFF_PROMPT.md` are deleted.
- Fixed: the header carried `/start` as markup, which `tests/t1_9_start_route.test.js` forbids; `My plan` is added by `brand/header.js` (before `Deals`) only when the planner status route is on and the browser has a saved plan. The footer's mission line said the planning "handles pets, home, parking": replaced with the site's tagline (handoff 3.2). A syntax error in `tests/price_check.test.js` (from the earlier edit) fixed.
- Tests updated because they pinned the old menu: `tests/k_b1_shared_header.test.js` (no `/start` in the header markup), `tests/price_check.test.js` (`/check` now lives in the footer, not the header).
- Browser check (static server, 360 px): no sideways scroll, menu button 44 px with `aria-label` and `aria-expanded`, menu entries 44 px, no tap target under 44 px in header or footer.
- Footer column 2 has no `My plan` link: the guard test forbids any `/start` link in markup. Header `Save plan` (unsaved plan on `/`) is not built: it changes planner behavior; follow-up.
- Follow-ups for the owner: Clerk sign-up on `accounts.sparkfare.com` is themed in the Clerk dashboard (`clerk-coastal-calm-theme.json`), not attempted.

## P1: planner home, confirm, plan: BUILT (PR to `coastal/redesign`)
- `/` and `/start` (`start.html`): the planner's own header is replaced by the shared header (My plan appears by script before Deals and opens the plan in place; the `Start a plan →` pill becomes `Save plan` once a plan exists). The shared footer (with `A+ Larger text`) is added; the planner's `A+` header button is gone.
- Hero: framed photo banner (`brand/images/hero-family-departure.jpg`, slate scrim, headline unchanged, second line in `--sf-accent-hero`), eyebrow pill, handoff subcopy, overlapping `Departure plan builder` card with the trust strip, `Build my plan →` button (terracotta strong fill, white text), dashed divider, example pills `Lisbon · 8 nights`, `Japan · 2 weeks`, `Mexico City · Weekend` (they still fill the full sentence), the existing "what needs sorting" chips restyled.
- Tokens already recoloured the confirm, plan, tabs and modal screens (`--tp-*` map to Coastal values), so those screens are restyled through P0, not rebuilt; planner behavior and flow untouched.
- Tests updated (reasons): `d196_planner_signup` (shared header's Sign up link), `t1_5_plan_screens` (A+ lives in the footer; page-length budgets exclude the shared footer).
### Not built in P1 (follow-ups, not in D-203's look-only scope)
- Mockup's photo cards for How it works (needs photos the site does not have; the existing illustration is kept), the `Plan this trip` links on fare cards, the 6-item example banner restyle beyond tokens, `Away Pass` wallet-button footnote and `Save plan` pre-fill behaviors.
- Not verified: confirm/plan/modal screens were not screenshotted individually; only the home screen and the headless T1.5 audit (280 to 1440 px) were run.

## P2: deals, routes, price checker: BUILT (PR to `coastal/redesign`)
- `/deals` (`index.html`): chips per handoff (`Typical` Warm Stone, `Building history` `--sf-primary-soft`, `Last seen` `--sf-stale-soft` with clay text, `Deal` strong terracotta from `--spark`); `Create alert` terracotta. Layout was already the hero split; no data or ranking changes.
- Routes: price chart on `/data/<slug>` now slate line, dashed muted median, apricot deal zone (generator edited and the 432 chart pages patched with the same string replacements, because Python is not installed here; CI regenerates with the generator).
- `/check`: `Check this price` and `Get fare alerts` terracotta (strong value, white text).
### Not built / not verified
- `Plan this trip` links on fare cards and route pages (new behavior): follow-up. The `/data/` ledger card and `/flight/` pages are restyled by tokens only; not screenshotted.
- Verdict check (item 6): not examined for 15%+ below median cards labelled Typical; stale cards: `Last seen` cards keep their existing no-link behaviour (not verified per card).

## P4: digest, trust pages, blog, sign-in, sign-up, referral hub: BUILT (PR to `coastal/redesign`)
- Fixed walkthrough item 5: `(D-021)` removed from the public `/how-it-works` heading.
- `/sign-in`: Clerk card follows `clerk-coastal-calm-theme.json` (slate links and text, canvas inputs with a terracotta focus ring, 0.75rem radius, terracotta primary button, Plus Jakarta Sans buttons). Page was already on the Sand page with the Ticket Stub header. `tests/k_b8_signin.test.js` updated for the new radius and button font.
- Digest, `/pricing`, `/disclosure`, `/blog`, `/hub` and the Worker-rendered pages follow the P0 tokens, shared header and footer; no markup changes.
### Not done
- `/sign-up` is hosted on `accounts.sparkfare.com` and themed in the Clerk dashboard: report only. Use `docs/handoff/coastal_calm/clerk-coastal-calm-theme.json` there; its Tailwind `elements` strings do not apply in Clerk's own appearance, only `variables`.
- Mockup-only items not built: IBM Plex Mono formula on `/how-it-works`, 3-column country guide grid changes, the hub tier lock/unlock Sage states beyond tokens.
- Not verified: digest, pricing, hub and blog pages were not screenshotted in this run.
## P3: vacation days, Away Mode, plan, leave, home card: BUILT (PR to `coastal/redesign`)
- `/home-card` (maker page, `home-card.html`): had its own hex palette, no nav and no footer. Now uses the shared header and footer, token colours, 44 px controls, a white rounded card for the result, terracotta `Make the card` button. Behavior and copy unchanged. The private `/card/<id>` viewer page is a different template and is not touched.
- `/time-off`, `/away-mode`, `/plan`, `/leave`: restyled through P0 tokens and the shared header/footer; no markup changes. Away Mode's two accordions and `Who can help` list already exist.
### Not built / held
- Handoff's unified label "Vacation Days & Long Weekends (2026–2027)" for the `/time-off` heading: the live H1 is "Long weekends and PTO planner, 2026-2027" and tests pin it; changed copy needs a Guard read, so it is held.
- `Plan this trip` links into the planner, the 12-month timeline bar, and shared state between `/plan`, `/leave`, `/home-card`, `/away-mode` and `/` (behavior; follow-up).
- Item 2 (leave-planning asks the same question twice): reported only; not investigated in this run.
- Not verified: `/time-off`, `/leave`, `/plan` were not screenshotted (they need the Worker).

## P5: full check and final PR (Dec 12)
- `npm run check:copy` and `node scripts/brand-lint.mjs` pass. Brand baselines: no number raised (`site-footer.js` hex count 3 to 0). Browser brand-check baselines (`brand-checks-baseline*.json`) were not changed; CI `brand` job passes on every package PR.
- Full test run (CI command, `t7b_push` excluded): see the final PR description for the result; known local failures are the Windows-only `gate:` tests.
- Changed visitor-facing strings (all need the Hub's Guard read before the owner approves): nav `Time off` to `Vacation days`; `Check a price`, `Routes` and `Blog` left the header (footer carries them); `Start a plan →`, `Save plan`, `My plan`; footer tagline "It only sparks when the fare's real." and `A+ Larger text`; home `Build my plan` (was `Start my plan`), `Departure plan builder`, trust strip, hero subcopy, example pills `Lisbon · 8 nights`, `Japan · 2 weeks`, `Mexico City · Weekend` and `Try:`; `(D-021)` removed from `/how-it-works`.
- Screenshots: `docs/handoff/coastal_calm/screenshots/` has 1280 px captures of `/start`, the deals board and the Home card (static server, no Worker). Headless Chrome cannot render below about 500 px, so 360, 390 and 430 px were checked in the in-app browser (no sideways scroll at 360 and 390, 44 px targets, menu button 44 px) and by the T1.5 headless audit (280 to 1440 px), not as image files.
- Not verified anywhere: production after deploy (MERGE_TO_MAIN is `no`), the Ybug Feedback pill against the live widget, Worker-rendered pages (`/time-off`, `/leave`, `/plan`, `/check` results, `/pricing`, `/hub`, `/digest`) visually, signed-in header states.
- Follow-ups recorded: `Plan this trip` links and prefilled planner (new behavior), `Save plan` header action tied to planner state beyond the CTA label, leave-planning duplicated question (item 2), verdict-badge audit (item 6), stale-card link audit (item 7), Plex Mono for the `/how-it-works` formula, `/sign-up` theming in the Clerk dashboard.

## Guard read of PR #630 (Dec 12): CONDITIONAL, conditions applied
- Condition 1: hero subcopy is now the Guard's suggested wording, "Tell us where you're going and what needs sorting at home. Get a dated pre-trip plan."
- Condition 2: the "Free. No sign-up to start." note under the prompt is removed (`start.html`, `planner/main.js`); the plan screen line now reads "Free · No account to start · Dates stay private" (`planner/render-checklist.js`).
- Condition 3: `How it works` is phone-menu only (a CSS specificity bug showed it on desktop); `Sign up` stays visible at every width.
- Not copy, fixed: `brand/header.js` was loaded twice on `/how-it-works`, `/check/sale-fares`, `/reports/holiday-2026` and the country guides, so one tap toggled the phone menu twice. Second tag removed on each.
- Guard's "not in the list" items noted: the `Leave-by plan` header link was removed, planner header anchors now open pages, new Feedback pill untested against the live widget.
