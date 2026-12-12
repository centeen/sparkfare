# Coastal Calm full-site redesign: Claude Code handoff (D-203, rev 2)

**For:** Claude Code (terminal), model `claude-sonnet-5-5`, effort `medium`, running unattended.
**Replaces:** the Antigravity handoff and the first Claude Code handoff of Dec 12, 2026. **Date:** Sat Dec 12, 2026.
**Repo read at:** `main` `86029be`; `coastal/redesign` `d2e4b75`.

```
MERGE_TO_MAIN: no
```
Owner switch. `no`: stop with one open PR from `coastal/redesign` to `main`. `yes`: merge it yourself and check the live site (0.4). Only the owner changes this line.

## 0. Read first

### 0.1 Where things stand
- `coastal/redesign` exists on GitHub. Its one commit of its own adds `docs/handoff/coastal_calm/`. No redesign code and no package branch had been pushed. Open PRs were **not checked**: run `gh pr list --state open` first.
- That folder holds the mockup (`Sparkfare_Coastal_Calm_mockup_v2.html`), `coastal-calm-tokens.css`, `clerk-coastal-calm-theme.json` and `assets/hero-family-departure.jpg`.
- If you find local or pushed Antigravity work anyway, keep it, review it against this file and continue from it. Do not reset or overwrite it.
- D-199 PR 1, D-200 PR 1, D-201 (dark) and D-202 are merged on `main`, including the D-202 wording fixes. Keep them.

### 0.2 How this run works
Do not ask for approval between steps. One package at a time.
1. `git fetch`, check out `coastal/redesign`, merge `origin/main` into it.
2. For each package: branch `coastal/<id>-<slug>` from `coastal/redesign`, build, test, open a PR **with base `coastal/redesign`**, run `gh pr checks <n> --watch`, and when every check passed `gh pr merge <n> --squash --delete-branch`.
3. Before each new package, merge `origin/main` into `coastal/redesign` (data jobs commit to `main` often).
4. Never `git push` to `main`, force-push, use `--admin`, or merge with a failing, pending or skipped required check.
5. After each package, update `docs/handoff/coastal_calm/PROGRESS.md`: package, PR, commit, checks, what is not verified. A new session resumes from it.

### 0.3 Packages
| ID | Scope | Screens |
|---|---|---|
| P0 | This file into the folder as `HANDOFF.md` (delete `ANTIGRAVITY_SETTINGS.md` and `KICKOFF_PROMPT.md`), then tokens, fonts, hero image, shared header, footer, phone menu, Feedback pill | shell |
| P1 | Planner: home, confirm, plan, modals | 1 to 3 |
| P2 | Deals, routes, price checker | 4 to 6 |
| P3 | Vacation days, Away Mode, plan, leave, home card | 7 to 9 |
| P4 | Digest, trust pages, blog, sign-in, sign-up, referral hub | 10 to 12 |
| P5 | Full check, screenshots at 360, 390, 430 and 1280 px, final PR | all |

Starting map (verify each in P0, then record it in `PROGRESS.md`):
| What | Where |
|---|---|
| Planner at `/` and `/start` | `start.html`, `src/homePage.js`, `planner/*.js`, `planner/planner.css` |
| Planner colors | `planner/planner.css` reads the `--tp-*` tokens in `brand/tokens.css` |
| Deals at `/deals` | `index.html` |
| Shared header and footer | `brand/header.html`, `brand/header.css`, `brand/header.js`, `site-footer.js` |
| Generated route and blog pages | `Phase 17 pSEO Generator (Step 106).py`, `Phase 20 Blog Generator.py` |
| Worker-rendered pages | `src/` (`index.js`, `ptoPages.js`, `countryGuides.js`, `digestArchive.js`, `homeCard.js`, `tripPlans.js` and others) |

Change generators and templates, not only their output.

### 0.4 After P5
Open one PR from `coastal/redesign` to `main` with screenshots, the list of changed visitor-facing strings, baseline changes and "not verified" items.
- **`MERGE_TO_MAIN: no`:** leave it open and stop. The owner approves it after the Hub's Guard read.
- **`MERGE_TO_MAIN: yes`:** first restore the live wording for every new or changed string that has had no Guard read, keeping only menu and footer labels that name existing pages, and list the held strings in `PROGRESS.md`. Then, when every check passed, `gh pr merge <n> --squash`. Wait for the Cloudflare deploy to finish, and check `/`, `/deals`, `/check`, `/time-off`, `/away-mode`, one route page and `/sign-in` load with the new styles and no console errors. Do not click fare or partner links. If a page is broken, open a revert PR, merge it on green, confirm the site is back, and stop.

### 0.5 Repo rules
- Read `.agents/rules/sparkfare-planner-v11.md`. Its safety rules apply: no deploy, secret or remote D1 commands; no flag set or changed; no migrations; no dependency changes (`npm ci` only); no private data in URLs or logs; no clicks on fare or partner links on production; no real emails.
- **Overridden for this task only:** its package list and reading list (Addendum T), "behind `ENABLE_PLANNER_V11`", and, while `MERGE_TO_MAIN` is `no`, "confirm the production deploy".
- Do not edit `.claude/settings.json`, CI workflows or branch settings.
- `CLAUDE.md` is very large. Search it; do not load it whole.

### 0.6 Brand system and checks
- Colors are defined only in `brand/tokens.css` (`scripts/brand-lint.mjs` enforces this). Put the Coastal Calm values there and use variables. No hex literals in pages, no Tailwind CDN or other new CDN.
- Never raise a number in `scripts/brand-baseline.json`. You may move the lint's gold rule to the new accent and re-measure the browser brand-check and contrast baselines; list every such change in the final PR.
- `src/emailTokens.js` stays tied to `brand/tokens.css` (there is a test).
- Self-host fonts in `brand/fonts/` with their OFL licence files. If Plus Jakarta Sans or a missing IBM Plex Mono weight cannot be downloaded, keep the fallback and say so.
- Tests that pin the old look or the old menu may be updated, with the reason in the PR. Never weaken a copy, safety, privacy or asset test.
- CI also prints a text-node diff against the base branch. Read it on every PR: every line in it must be explained.
- **Contrast fix:** white on `#D97736` is 3.16:1 and fails WCAG AA. Use `#D97736` for dots, borders and decoration only. For button fills with white text, `Deal` badges and small accent text use `--sf-accent-strong: #A8561E` (hover `#8C4717`). For small green text on `#EAF3EC` use `#3F6B4C`.

### 0.7 Look and copy
- D-203 approves the **look only**. No changes to behavior, flow, ranking or data. Where a screen section below asks for something the site does not do today (for example a new `Plan this trip` link that pre-fills the planner), do not build it: list it in `PROGRESS.md` as a follow-up.
- Where the mockup and this file differ, this file wins. Copy the mockup's look, not its code, data, Unsplash links or script. Keep the site's existing photos; the hero is the included asset (copy to `brand/images/`, serve compressed).
- Never "book", "pre-book" or "secured" in referral copy; no "vetted" or "trusted" about partners; no "Save N%" or "you saved"; nothing "fully handled". "Booking confirmation" and "We don't sell or book travel" are fine.
- Change copy only where this file says to. Keep disclosures beside every fare and partner link. No Google search or Maps link.
- Never hardcode mockup data (days off, route counts, prices). Keep the current calculation and report the value.
- Do not build design notes ("Fixed: ...", "Syncs with Main Planner", "Internal ID (D-021) removed").
- Away Mode, Routes and Trust/Blog are only partly drawn. Restyle what is there and keep all of it.

### 0.8 Stop and report only if
A test you did not touch fails on `main`; the same package fails its checks three times; finishing would need something 0.5 forbids; or a requirement here would remove a working feature. Write the question in `PROGRESS.md`, carry on with independent work, and end with it. Sign-up on `accounts.sparkfare.com` is themed in the Clerk dashboard: report it, do not attempt it.

### 0.9 Done means
`npm test`, `npm run check:copy` and the brand checks pass (name any known baseline failure); no sideways scroll at 360 px and up; 44 px tap targets; 0 console errors; the final PR is open (or merged and checked live).

---

## 1. Objective & Architecture Summary
Unify **all Sparkfare screens** across the entire site map under the **Coastal Calm** design system, eliminating the current split between the navy/yellow planner (`/`) and the legacy cream/green pages (`/deals`, `/data/*`, `/check`, `/time-off`, `/away-mode`, `/plan`, `/home-card`, `/leave`, `/digest`, `/how-it-works`, `/pricing`, `/disclosure`, `/blog`, `/sign-in`, `/sign-up`, `/hub`).

Keep the **existing user flow intact** (three-step planner on `/`: describe trip → confirm what Sparkfare understood → dated getaway plan with To do / Helpers / Tips & Trip kit tabs), while elevating visual calm, trust, and funnel continuity across every secondary page.

---

## 2. Coastal Calm Design System (60-30-10 Rule)
Fold the values of `coastal-calm-tokens.css` into `brand/tokens.css` (see 0.6). Never hardcode legacy navy (`#0B1D3A`), legacy bright yellow (`#FACC15` / `#FFCC00`), legacy forest green (`#2D6A4F`), or Clerk default purple (`#6C47FF`).

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **60% Canvas** | `--sf-canvas` | `#F6F4EF` | Soft Sand — global page background |
| **Surface** | `--sf-surface` | `#FFFFFF` | Cards, inputs, modals, prompt bar |
| **Surface Alt** | `--sf-surface-alt` | `#EBE7DE` | Warm Stone — chips, secondary pills, table strips |
| **Hairline** | `--sf-border` | `#DDD7CB` | Card borders, dashed ticket perforations |
| **30% Primary** | `--sf-primary` | `#1B365D` | Twilight Slate — ticket passes, nav CTAs, headings, footer |
| **Primary Hover** | `--sf-primary-hover` | `#132847` | Deep Slate hover state |
| **10% Accent** | `--sf-accent` | `#D97736` | Muted Terracotta — primary conversion CTAs (`Build my plan`, `Check this price`, `Create alert`), `Deal` badges |
| **Accent Soft** | `--sf-accent-soft` | `#FBEDE3` | Warm Apricot tint — `Up Next` banner, soft partner tags |
| **Accent Hero** | `--sf-accent-hero` | `#F4A261` | Sunlit Terracotta — headline highlight on dark hero scrim |
| **Done / Relief** | `--sf-done` / `--sf-done-soft` | `#4A7C59` / `#EAF3EC` | Calm Sage — completed checklist rows, checkmarks, confirmations |
| **Stale / Alert** | `--sf-stale` / `--sf-stale-soft` | `#9E4747` / `#F9EBEB` | Muted Clay — `Last seen` stale fare badges |
| **Body Ink** | `--sf-ink` / `--sf-ink-muted` | `#1C2533` / `#5B6470` | Primary body text & secondary metadata |

### Typography
- **Display / Headings:** `Plus Jakarta Sans` (600, 700, 800), `-0.02em` letter-spacing.
- **Body / UI:** `Inter` (400, 500, 600).
- **Numbers / Data / Routes / Dates:** `IBM Plex Mono` (400, 500, 600) with `font-variant-numeric: tabular-nums` — strictly used for prices (`$244`), routes (`JFK → LIS`), percentages (`35% below median`), countdowns (`T-14d`, `119 days`), and step badges (`01`, `02`, `03`).

---

## 3. Unified Global Shell (Header, Footer, Feedback Tab)

### 3.1 Single Sticky Navigation Bar (All Pages)
Replace both the navy/yellow nav and the legacy cream/green nav with **one consistent header** (`h-16`, `bg-[#F6F4EF]/95 backdrop-blur-md border-b border-[#DDD7CB]`):
- **Left:** Ticket Stub SVG mark (`#1B365D` outline + `#D97736` terracotta spark dot) + `Sparkfare` (`Plus Jakarta Sans` 800, `#1B365D`). Remove the legacy yellow highlight box on "fare".
- **Center Nav (4 consistent labels — retire "Time off" and "Leave-by plan" from top nav):**
  1. `My plan` (`/start` or active plan on `/`)
  2. `Deals` (`/deals`)
  3. `Vacation days` (`/time-off`)
  4. `Away Mode` (`/away-mode`)
- **Right Actions:**
  - Signed out: `Sign in` (text link `/sign-in`) + `Start a plan →` (Twilight Slate pill `#1B365D`).
  - Active unsaved plan (Steps 2 & 3 on `/`): `Sign in` + `Save plan` (Twilight Slate pill).
  - Signed in: `Watchlists` / Account avatar menu.
- **Phone widths (below `md`):** show the logo, `Start a plan →` and a ☰ menu button (44 px, `aria-label="Menu"`, `aria-expanded`). The menu lists `My plan`, `Deals`, `Vacation days`, `Away Mode`, `How it works`, `Sign in`, `Sign up`, and closes on navigation. Signed-in and unsaved-plan actions must also stay reachable.
- **Keep the `Sign up` link** (signed-out only, D-079) at every width, with its current URL handling.
- **Move `A+` (text size toggle)** out of the top nav and into the footer utility bar (toggles `html.sf-large-text`).

### 3.2 Unified Footer (All Pages, including `/home-card`)
Full-width Twilight Slate (`#1B365D`) footer with white/85 text:
- **Col 1 (Brand):** White Ticket Stub mark + the site's existing tagline. Do not add the mockup's mission line: it says the planning "handles" pets, home and parking, which Sparkfare does not do.
- **Col 2 (Planner):** `Start a plan` (`/`), `My plan` (`/start`), `Vacation days` (`/time-off`), `Away Mode` (`/away-mode`), `Home card` (`/home-card`).
- **Col 3 (Fares):** `Deals board` (`/deals`), `Check a price` (`/check`), `All 880 routes` (`/data/`), `Daily digest` (`/digest`).
- **Col 4 (Trust & Info):** `How it works` (`/how-it-works`), `Sparkfare Plus` (`/pricing`), `Affiliate disclosure` (`/disclosure`), `Blog` (`/blog`), `Referral hub` (`/hub`), `Privacy` (`/privacy`), `Terms` (existing terms page; report if there is none).
- **Bottom Bar:** Copyright, `A+ Larger text` toggle, and the two sitewide lines from `site-footer.js` **word for word** (a test ties them to `src/referralCopy.js`). Keep its `About` link too.

### 3.3 Feedback Tab (Global)
Replace the bright yellow pinned Feedback tab with a refined Coastal Calm pill pinned bottom-right: `bg-[#1B365D] text-white border border-white/15 shadow-lg` with a `#D97736` dot.

---

## 4. Screen-by-Screen Implementation Blueprint

### Screen 1: Homepage — Trip Planner (`/`)
Keep all existing sections in order, upgraded to Coastal Calm:
1. **Framed Hero Banner (`rounded-3xl`):** Use the included asset `assets/hero-family-departure.jpg` (copy to your repo's static/public image folder, e.g. `/images/hero-family-departure.jpg`) showing the culturally diverse family packing luggage into their SUV outside a sunlit home with a golden retriever on the porch. Apply a Twilight Slate left-to-right gradient scrim (`linear-gradient(95deg, rgba(27,54,93,0.88) 0%, rgba(27,54,93,0.42) 44%, rgba(27,54,93,0.04) 76%)`) with `background-position: center 35%` so the headline stays crisp on the left while the family and dog remain bright on the right.
   - Eyebrow pill: `GOING AWAY? BREATHE.`
   - H1: **keep the live headline** (`Pack the bag.` / `We'll help you take care of the rest.`), with the second line in `#F4A261`. The mockup's shorter line says Sparkfare does the work itself; do not use it.
   - Subcopy: *"Tell us where you're going and what needs sorting at home. Get a dated, shareable pre-trip plan in seconds."*
2. **Overlapping Boarding-Pass Prompt Bar (`-mt-16`):** White `rounded-3xl` card with `DEPARTURE PLAN BUILDER` header + trust strip (`✓ Free`, `✓ No account to start`, `✓ Dates stay private`).
   - Input: `"Where to, and what needs sorting at home?"` + `Paste booking` button + Voice mic button + Terracotta `Build my plan →` button.
   - Perforated dashed divider (`border-dashed border-[#DDD7CB]`).
   - 3 clickable example trip pills (`Lisbon · 8 nights`, `Japan · 2 weeks`, `Mexico City · Weekend`) + quick-add category chips (`+ Pets`, `+ House & plants`, `+ Car & parking`, `+ Mail`, `+ Phone abroad`).
   - Escape link: *"Still deciding? Stretch your vacation days or see honest fares below."*
3. **How Sparkfare Works (3-Column Photo Cards):**
   - `01 Tell us where you're going` (traveler photo + floating trip summary pill).
   - `02 Hand it off, or compare help` (dog at home photo + floating UI pills: `Find a petsitter · Compare →`, `Compare airport parking · View →`, `Plant notes to neighbor ✓`).
   - `03 Leave knowing what's covered` (airport departure photo + `6/6 sorted · All set ✓` pill).
4. **Interactive Example Plan Banner (`bg-[#1B365D] rounded-[2rem]`):**
   - Left: *"See what a calm departure actually looks like."* + `Make a plan like this for my trip →`.
   - Right: White `Christmas in Lapland (ORD → RVN · 6 nights)` card with live progress bar and 6 mixed-mode items (Housesitter waters plants & mail, Petsitter confirmed, Airport parking sorted, Travel eSIM ready, Pre-trip car check, USPS Mail Hold & smart lights). Completed rows use Sage `#EAF3EC` / `#4A7C59`.
5. **Integrated Fares Section (keep the current heading):**
   - Origin airport picker + 4 photo cards (`Deal` badge in Terracotta `#D97736`, route & price in `IBM Plex Mono`, `% below 30-day median · N observations`, age).
   - Each card has **two actions:** `See flight deal →` (Aviasales) and `Plan this trip` (scrolls to hero & pre-fills prompt).
   - Unsplash credits, Aviasales disclaimer, and `See every deal on the board →` (`/deals`).
6. **Daily Alerts Bar:** Clean white card on Soft Sand: *"Get daily alerts for JFK"* + Terracotta `Create alert` button + `See a sample digest` (`/digest`).
7. **More Days Away, Fewer Days Off (PTO Teaser):**
   - Twilight Slate `rounded-3xl` card with interactive PTO stepper (`-` `I have 10 days off` `+`) + 3 white window cards (Memorial Day, Independence Day, Labor Day — `5 days away for 2 days off` + `Plan this trip →` linking directly into `/time-off` or pre-filling `/`).

---

### Screen 2: Trip Confirmation (`/` — "Here's what I understood")
- **Sub-header:** `← Home` | `Start over`.
- **Headline:** `Here's what I understood` / *"Tap anything on the pass that's wrong."*
- **Twilight Slate Trip Pass (`sf-ticket`):**
  - `SPARKFARE · TRIP PASS` eyebrow
  - `FROM Home` ── ✈ ── `TO LIS (Lisbon)`
  - 4 tappable frosted-slate tiles (`bg-white/10 hover:bg-white/15 border border-white/15`): `DATES (Apr, dates open)`, `NIGHTS (8)`, `TRAVELERS (1)`, `TRIP (Abroad)`.
  - Dashed perforation + `You · Edit` chip + `YOU SAID: "Lisbon in April for 8 nights. The dog stays with my sister." · Edit text`.
- **Progress Row:** `From what you told us` + Sage/Terracotta progress bar (`1 of 2 sorted` → `2 of 2 sorted`).
- **Question Cards:**
  - Open card (white, `border-l-4 border-[#D97736]`): `Dates — When in April 2027?` with date picker, `Show dates that save vacation days`, `Different month`.
  - Answered collapsed rows (Sage tint `#EAF3EC`, `#4A7C59` check): `The dog · Ask Sister to confirm · Change`.
- **Also Needs Sorting:** Interactive chip row (`Mail & packages`, `Plants & garden`, `Money`, `Getting there`, `Phone abroad`, `More...`). Tapping `Mail & packages` expands its card (`Hold it at the post office` | `Someone grabs it`).
- **Deferred Notice:** Soft Stone card (*"Getting there, Passports, Visa & entry and 8 more come later, on your plan."*).
- **Primary CTA + Sticky Bottom Bar:** Inline Terracotta `Build my plan →` + sticky Twilight Slate bottom bar showing `2 of 2 sorted`, Sage toast (`Dates set. Every step now has its day.`), and `Build my plan →`.

---

### Screen 3: Your Plan (`/` — Getaway Plan)
- **Sub-header:** `← Edit details` | `Print` | `Start over`.
- **Getaway Plan Ticket (`sf-ticket`):**
  - `SPARKFARE · GETAWAY PLAN` + `Away Pass ↗` pill button top-right.
  - `Home → LIS · Lisbon` + `Sat, Apr 10 to Sun, Apr 18`.
  - 4 monospace stat tiles: `DAYS TO GO (119)`, `NIGHTS (8)`, `TRAVELERS (1)`, `TO DECIDE (0)`.
  - Progress bar (`0 of 9 steps done`).
- **People Filter Chips:** `Everyone` (active `#1B365D`), `You (7)`, `Sister (1)`, `USPS (1)`.
- **Up Next Banner (Calmed Down):**
  - Replace bright yellow with Soft Apricot `#FBEDE3` card, `border-l-4 border-[#D97736]`, Twilight Slate date badge (`UP NEXT · 9 Tue`), bold title (`Check every passport's expiry date`), `Passport rules ↗ OFFICIAL` pill, and `Mark done` button.
- **Tab Bar:** `To do` | `Helpers` | `Tips & Trip kit` (underline active indicator in `#D97736`).
- **Tab 1 — To do:** Monthly groups (`FEBRUARY 2027`, `MARCH 2027`, `APRIL 2027`, `LEAVING DAY`, `WHEN YOU'RE BACK`, `GOOD TO KNOW`). Each step card has a monospace date block, Sage-capable checkbox, title, helper text, owner pill, and action button (`OFFICIAL` in `#E8EEF5/#1B365D` or `THEIR SITE` in `#FBEDE3/#C26528`). Bottom expander: `Anything else to sort? (10)`.
- **Tab 2 — Helpers:** Private care notes card (`FOR SISTER · The dog's care notes · Apr 10 to Apr 18`) with twilight slate header, clean editable fields (`Food`, `Walks`, `Vet`, `Little things`, `If you can't reach us`), security callout (*"Leave out door and alarm codes. Tell them in person."*), and `Copy private link` button.
- **Tab 3 — Tips & Trip kit:**
  - `Don't forget to pack` (interactive checkboxes).
  - `Once you're in Lisbon` (Free Lisbon guide + Tours card).
  - `Money and phone` (Wise, Yesim, NordVPN), `While you're there` (Tiqets, GoCity, Timekettle, Bounce), `At home` (TrustedHousesitters + USPS mail hold) — all with clear, honest disclosure text.
- **Overlays:**
  - **Away Pass Modal:** Twilight Slate boarding pass with route, stats, helpers, barcode, and `Print / Save PDF` primary action. Replace dead "Coming soon" Apple/Google Wallet buttons with a single subtle footnote (*"Apple & Google Wallet passes coming soon"*).
  - **Write the Ask Modal:** Tone pills (`Short`, `Warmer`, `Give them an easy out`), editable textarea, `Copy` button, and Twilight Slate `Send as a text` button.
- **Keep This Plan Card (Bottom of every tab):** Clean white card with reminder email checkbox, email input, Terracotta `Save this plan` CTA, and `Sign in` link.

---

### Screen 4: Deals Board (`/deals`)
- **Hero Split:**
  - Left: `"Look forward to it. Honestly."`, *"It only sparks when the fare's real. Tracking prices for 880 routes from 22 US hubs."*, Origin dropdown (`BOS — Boston`), Daily Alerts card (`Create alert` in Terracotta `#D97736` + sample digest link), Sort dropdown (`Best deal`, `Price low to high`, etc.), disclosure link.
  - Right: Featured Destination card (`Today's featured destination — chosen for the place, not the price`): photo + `BOS → Cappadocia, Turkey · $996`, sparkline, dates/airline, `View fare ↗`, `Get alerts`, and `Plan this trip`.
- **Sections:** `Worth a look` and `On the board` (4-column responsive grid).
  - Strict verdict badge consistency: `Deal` (`#D97736`), `Typical` (`#EBE7DE`), `Building history` (`#E8EEF5`), `Last seen [Date]` (`#F9EBEB` / `#9E4747` — no `View fare` button on stale cards).
  - Every active card includes a subtle `Plan this trip` link that bridges directly into `/`.
- **Bottom CTAs:** `Browse All 880 Routes` (`/data/`) and `Leaving the country? Start your departure plan` (`/`).

---

### Screen 5: Routes Directory (`/data/`) & Route Page (`/data/:slug`)
- **`/data/`:** Origin selector + clean white ledger card (`rounded-3xl border-[#DDD7CB]`) listing all 40 destinations with horizontal hairline dividers, verdict badge, and right-aligned `IBM Plex Mono` price.
- **`/data/jfk-to-lisbon-portugal`:**
  - Fare summary card (`JFK → Lisbon · $532 · Typical · 30-day median $502`, airline/dates, `View fare ↗`, `Get alerts`, `Plan this trip`).
  - **30-Day Price History Chart:** Twilight Slate (`#1B365D`) solid line for daily lows, dashed `#5B6470` line for 30-day median, Soft Terracotta (`#FBEDE3`) shaded deal zone (`15%+ below median`).
  - Destination photo + `Read more about Lisbon, Portugal →` (`/blog/lisbon-portugal`).
  - Inline JFK alert signup + Related routes (`Also from JFK`, `Also to Lisbon`, `Similar destinations`).

---

### Screen 6: Price Checker (`/check`)
- Centered white card (`max-w-2xl`) on Soft Sand: `"Is this a good price?"`, Flying from, Flying to, Round-trip price (USD), Terracotta `Check this price` CTA.
- **Result Card:** Verdict header (`Deal · $420` in `IBM Plex Mono` + Terracotta badge), `"$420 is 16% below the 30-day median for JFK to Lisbon, Portugal"`, 3-column stat strip (`Lowest cached: $384`, `30-day median: $502`, `Highest cached: $565`), `Get fare alerts`, `Share this result`, and `Include the price I typed` checkbox.
- FAQ accordion below.

---

### Screen 7: Vacation Days Planner (`/time-off`)
- Unified label: **Vacation Days & Long Weekends (2026–2027)**.
- Input card: PTO days stepper (`0–30`, default `10`), employer holiday chips (`7 selected`), Terracotta `Update plan` CTA.
- **Your Plan Summary:** `39 days off` (`Plus Jakarta Sans` 800, `#1B365D`) `for 10 PTO days` (`IBM Plex Mono`) + horizontal 12-month timeline bar with Twilight Slate & Terracotta window markers.
- **Expandable Holiday Windows:** Clicking a window (e.g., `Nov 20 to Nov 28 · Thanksgiving · 9 days off · 3 PTO days`) expands 3 destination photos, `See all 40 that fit this window`, `Watch this weekend`, and a prominent Coastal Calm bridge: `Plan this trip →` (pre-fills `/` with those dates).
- Action row: `Add to calendar (.ics)` + `Share this plan`.

---

### Screen 8: Away Mode (`/away-mode`)
- Top banner: *"Leaving the country? Build your dated departure plan"* → links to `/`.
- Intro + transparent affiliate disclosure.
- Two clean Coastal Calm accordions: `Customize your trip (9 quick questions)` with pill `Yes / No` toggles, and `Complete the trip`.
- **`Who can help` Directory:** All approved partners (AirHelp, Yesim, Wise, US Global Mail, NordVPN, Bounce, Rocket Languages, Timekettle, Parking Access, Tiqets, GoCity, QEEQ, Welcome Pickups) rendered as crisp white rows with Sage `Done` checkboxes, category tags, one-line value props, and Twilight Slate `View ↗` buttons.

---

### Screen 9: Legacy Leave-by Plan (`/plan`), Home Card (`/home-card`), & Leave-Ready Checklist (`/leave`)
- **Visual Upgrade:** Restyle all three in Coastal Calm using the unified header/footer. Specifically fix `/home-card`, which previously had zero CSS and no site nav.
- **Flow Consolidation (recommended):**
  - Keep `/home-card` as a standalone private shareable helper-sheet tool (and link it seamlessly from the **Helpers** tab of `/`).
  - Do **not** merge or share state between `/plan`, `/leave`, `/home-card`, `/away-mode` and `/`: that changes behavior, and D-203 is look only. List it in `PROGRESS.md` as a follow-up.

---

### Screen 10: Daily Digest Web Edition (`/digest`)
- Top Soft Stone signup bar (`Get this in your inbox every morning` + email + airport + Terracotta `Get fare alerts`).
- Branded white email-preview container (`max-w-2xl`) with Ticket Stub header (`New York (JFK) · Sat, Dec 12 · Edition 66`), lead summary, and Coastal Calm fare cards (`STILL AVAILABLE` in Sage, `35% BELOW USUAL` in Terracotta, `See JFK → San Jose fares`, `Watch this route`, `Why go`).

---

### Screen 11: Trust & Info Pages (`/how-it-works`, `/pricing`, `/disclosure`, `/blog`)
- **`/how-it-works`:** Clean editorial card layout with Twilight Slate left accent bar. **Remove internal ID `(D-021)`** from the `"15% Deal Floor"` heading. Use `IBM Plex Mono` for the mathematical formula.
- **`/pricing` (Sparkfare Plus Waitlist):** Calm white card with `"$29/year founding price (first 100 members)"`, clear `"What it would not change"` trust box, and Terracotta `Join the waitlist` button.
- **`/disclosure`:** Clean typographic layout listing founder Coby Enteen, every partner in the registry, FTC notice, and `hello@sparkfare.com`.
- **`/blog` & `/blog/:slug`:** 3-column Country Guides grid with `COUNTRY GUIDE` monospace eyebrows, plus Destination Guides with hero photo, deal-rule callout, and partner cards.

---

### Screen 12: Accounts (`/sign-in`, `/sign-up`) & Referral Hub (`/hub`)
- **Clerk Theming:** Apply `clerk-coastal-calm-theme.json` to **both** `/sign-in` and `/sign-up` (fixing the unbranded purple Clerk sign-up screen). Wrap both in a Soft Sand `#F6F4EF` page with the Ticket Stub logo above the card.
- **Referral Hub (`/hub`):** White card for referral link / sign-in prompt, plus Coastal Calm Rewards & Tiers cards (`3 Referrals: 10 Watchlist Routes`, `10 Referrals: Founding Member` with lock/unlocked Sage states).

---

## 5. Mandatory Walkthrough Bug & UX Fixes Checklist
You MUST address all 8 issues identified in the Dec 12, 2026 walkthrough:
- [ ] **1. Single Design & Single Nav:** Replace all cream/green and navy/yellow styles with Coastal Calm tokens (`coastal-calm-tokens.css`). Standardize nav labels (`My plan`, `Deals`, `Vacation days`, `Away Mode`).
- [ ] **2. Leave-planning state (report only):** note in `PROGRESS.md` where the same question is asked twice. Do not change behavior.
- [ ] **3. Style `/home-card`:** Wrap `/home-card` in the unified Coastal Calm layout with nav, footer, and clean form styling.
- [ ] **4. Brand `/sign-up`:** Apply `clerk-coastal-calm-theme.json` to both Sign In and Sign Up.
- [ ] **5. Remove Internal Decision ID:** Strip `(D-021)` from `/how-it-works` public heading.
- [ ] **6. Verdict badges (report only):** restyle the badges. If a card at 15% or more below the median shows `Typical`, or has no badge, record the example in `PROGRESS.md`. Do not change ranking or verdict logic.
- [ ] **7. Thin board:** restyle `Last seen` (stale) cards with muted clay badges (`--sf-stale-soft`). Do not change their order or links; if a stale card shows a `View fare` button, record it in `PROGRESS.md`.
- [ ] **8. Clean Up Away Pass Wallet Buttons:** Replace dead `Coming soon` Apple/Google Wallet buttons with a working `Print / Save PDF` CTA and a small muted note for future Wallet support.
