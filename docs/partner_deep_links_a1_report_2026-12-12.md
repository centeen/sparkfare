# Report: partner deep links (A1) and slot defaults (Part B item 1), 2026-12-12

Read-only check against the repo (branch `d192/s6-return-sheet`, same code as `main` for these files). Nothing was changed, no link was requested, production was not queried. Answers the "Report back" list in `handoff_CLAUDE_CODE_partner_deep_links_and_mobile_app_slots_2026-12-12.md`.

**Not in the repo:** `claude/record_SPARKFARE_AFFILIATES_MASTER_canonical_2026-12-12.md`, `claude/record_mobile_web_vs_app_tracking_and_wiring_rules_2026-12-12.md` and the master sheet. The A3 table (networks, support, status of each link) is taken from the handoff and was not checked.

## Where this report disagrees with the handoff

1. **A non-live partner does not redirect to `/away-mode`. `/out/:slug` returns 403.** Only slugs in `RETIRED_PARTNER_SLUGS` (D-002, today SafetyWing) redirect to `/away-mode`. No click is logged in either case. Stale comments in `migrations/0025` and `0023` say "redirects to /away-mode". A2's "a non-live partner goes to /away-mode" would be a behavior change, not "unchanged".
2. **`/out` adds nothing to the outbound URL.** There is no `clickref`, `sub_id` or source tag. The redirect target is `partners.url_template` byte for byte. `trip_id`, `partner_id`, `src`, `slot`, `rule` and `bucket` go only into the click log. A2's "only the fixed clickref or sub_id that `/out` already adds" therefore has nothing to refer to; I suggest a deep-link layer adds nothing either.
3. **The click log is not traveler-free today.** With `ENABLE_METER_TRACKING` on (set 2026-10-13 per CLAUDE.md), a click that carries a `trip_id` stores `origin`, `trip_length_bucket`, `party_size`, `trip_id` and `user_known` (src/meters.js `clickContext`). Insurance is excluded. A2's "nothing about the traveler (no dates, email, trip details, user id)" is true for dates, email and user id, not for origin, trip-length bucket and party size. The owner should decide whether the new `target` field changes that rule or whether the existing enrichment is accepted.
4. **Parking Access:** `url_template` in D1 holds `{IATA}`, but `/out` ignores it and builds the URL in code (`https://parkingaccess.com/go/<IATA>?rfid=...`, or `/airports?rfid=...` with no valid `?iata=`). The `rfid` value is hardcoded in `src/index.js`, not in the table. The weekly link-health check substitutes `JFK` for `{IATA}` to probe it.

## A1.1 The `partners` table

Columns (`migrations/0002_partners.sql`, plus `0022`):

| Column | Notes |
|---|---|
| `slug` | primary key |
| `name` | |
| `category` | display label ("eSIM", "Luggage Storage") |
| `url_template` | `NOT NULL`, **one URL per partner** |
| `commission_note` | actually the visitor-facing blurb (`/api/partners` aliases it as `blurb`) |
| `status` | `pending`, `live`, `blocked_legal`, `declined` |
| `status_reason` | |
| `updated_at` | |
| `meter`, `category_slug`, `attribution` | from `0022`; CLAUDE.md records it as applied 2026-10-13 (not re-verified today) |

Sibling tables: `partner_conversions` (monthly, entered by hand) and `partner_payouts` (0022).

**Is there a place for more than one URL per partner? No.** There is one `url_template` column and no targets table. The code also keeps a second copy of every link in `AWAY_MODE_PARTNERS` (`src/email.js`), used when D1 is unavailable and by `/out` when a slug has no D1 row. Any new target would have to be added in both places or the fallback removed.

Also relevant:
- **Registry:** `PARTNER_REGISTRY` in `src/meters.js` gives each partner `meter`, `category_slug` and `attribution`. A partner missing from it gets no meter data on its clicks (`clickContext` returns `{}`). Every new partner needs a registry entry as well as a row.
- **Public exposure:** `GET /api/partners` returns every live partner's raw `url_template` as `link`, unauthenticated. Anything stored in a new targets column and added to that SELECT becomes public the same way.
- **Statuses now (from migrations):** `safetywing` is `blocked_legal` (0023), `petcube` is `pending` (0030), `rover`, `pet-gear` and `holafly` are `pending`. Timekettle's stored link already uses the Awin `ued` form pointing at `https://timekettle.co` (the homepage).
- **Not in the table:** GigSky, Saily, GetRentacar.com and Klook. Confirmed by searching all migrations. Making any of them primary means adding rows first (pending, hidden), as the handoff says.

## A1.2 How `/out/:slug` and `/go/:slug` work (`src/index.js` ~5396 to 5502)

Both prefixes run the same code (`/go/` is a legacy alias).

1. `/out/aviasales` is separate: it takes `?url=`, accepts only Aviasales hosts (`sanitizeBookingTarget`, so it cannot be an open redirect), logs a click and 302s.
2. Retired slug → 302 to `/away-mode`, no lookup, no log.
3. Look up `SELECT * FROM partners WHERE slug = ?`. No row → fall back to `AWAY_MODE_PARTNERS`. Still none → **404**.
4. `status !== 'live'` → **403**, no log.
5. Log an `outbound_click` event off the critical path (`ctx.waitUntil`): `sub_id` = `trip_id` or `partner_id` or `'anon'`, `partner` = slug, `route` = path, `source` = `?src`, and `meta` = `{ ua_class, slot, ...meter fields, ...plan fields }`. The plan fields (`rule_id`, `bucket`) are recorded only when the plan flag is on and only for known values.
6. Redirect 302 to `url_template`. Only Parking Access is special-cased (above).

What it validates: slug existence and `live` status; for Parking Access, `iata` reduced to three letters; for the planner, rule id and bucket against known lists. It does not validate `?src`, `?slot` or `?trip_id` beyond storing them.

**Device class:** not recorded. `ua_class` is only `bot`, `human` or `none` (`src/botClass.js`). Part B item 4 (clicks by mobile or desktop) does not exist yet.

## A1.3 Every surface that renders a partner link

| Surface | How it links | Knows the step? | Knows the destination? |
|---|---|---|---|
| `/away-mode` (`away-mode.html`) | fetches `/api/partners`, builds `/out/<slug>` in JS | **Yes**, through its checklist `KEY_MAP` (activities→tiqets, city_pass→gocity, car_rental→qeeq, transfer→welcome-pickups, data_arrival→yesim, ...) | No |
| `/flight/:origin/:destination` (Worker) | `/out/<slug>?src=route_page` for every allowed live partner | No (shows all) | **Yes** |
| `/plan` (`plan.html`, `src/data/planLinks.js`) | `/out/<slug>?src=away-plan&rule=<id>&bucket=<b>`, only for live slugs, fixed tile-to-slug map (esim→yesim, ride→welcome-pickups, tickets→tiqets, citypass→gocity, storage→bounce, mailbox→us-global-mail, delay→airhelp, ...) | **Yes** (rule id) | Country, not a deep page |
| `/leave` and long-leave lead (`leaveReady.js`, `longLeave.js`) | mail partner only, `/out/us-global-mail?src=leave` | Yes, mail only | No |
| Away Mode emails (`src/email.js`, five follow-up emails plus the v2 lifecycle email) | `buildAwayModeLink()` → `/out/<slug>?trip_id&partner_id&src` | No | Only through the `trip_id` |
| Daily digest, post-click email, PTO pages, country guides | contain `/out/` or `/go/` references; **not read in detail** | not checked | not checked |
| Blog (40 posts, 320 links) | static `/go/<slug>`, regenerated by `Phase 20 Blog Generator.py` | No | Yes (the post is about one city) |
| `/disclosure` | names partners in text, no links | n/a | n/a |
| `AWAY_MODE_PARTNERS` fallback | raw `link` per partner; used by `/out`, the link-health check and `interstitial.js` blurbs | n/a | n/a |

Two other consumers of `url_template` to remember: the weekly link-health check (`checkAffiliateLinkHealth`, which would need to probe each target) and the Awin and CJ links that `/api/partners` publishes.

## Part B item 1: which partner is primary in each slot, and how that is decided

**There is no per-slot "primary" mechanism.** Each overlapping category has exactly one live partner today, so the "primary" is whoever is the only one there:

| Slot | Live partner | Other candidates |
|---|---|---|
| eSIM | Yesim | Holafly pending, GigSky and Saily not in the table |
| Car rental | QEEQ | GetRentacar.com not in the table |
| Transfer | Welcome Pickups | none |
| Tours / tickets | Tiqets (`activities`) and Go City (`city_pass`) | Klook not in the table |

Ordering, by surface:
- **`/away-mode`, route pages, `/api/partners`:** D1 returns `WHERE status = 'live'` with **no `ORDER BY`**, so order is table insertion order (the order of the seed migrations: the 0002 partners first, then Tiqets, GoCity, QEEQ, Welcome Pickups from 0009, and so on). `/away-mode` then moves partners that match the visitor's "yes" answers to the front (`reorderPartners()`); otherwise the API order stands. Route pages do not reorder.
- **Emails:** `leadSlugFor()` in `src/lifecycleV2.js` is hardcoded: ≤2 days out → Bounce; ≤9 days out → Yesim (Bounce for a weekend trip); party of 3 or more → AirHelp; weekend → Bounce; long trip → US Global Mail. So **Yesim is the hardcoded lead in the last week before departure**, and car rental, transfer and tours never lead an email. This applies only when `ENABLE_LIFECYCLE_V2` is on; otherwise `prioritizePartners` leads only with Bounce or US Global Mail. Full-list emails keep the order from the table.
- **`/plan`:** `PLANNER_PARTNERS` and the tile map in `planLinks.js` are fixed slugs. Swapping a primary means editing a slug there (I did not read the lines between `storage` and `mailbox`, so whether a car-rental tile exists is unchecked).

**Consequences for making a "Mobile web & app" partner primary:** the schema has no field for "web only / web & app", so that attribute lives only on the sheet. Making GigSky, Saily, GetRentacar or Klook primary needs (a) a row and a registry entry for each, (b) a decision about how "primary" is expressed (a new sort column, or a hardcoded slug in `planLinks.js` and `leadSlugFor`), and (c) the Guard read the handoff names for car rental.

## Questions for the owner before any code

1. A non-live partner: keep the 403 (no change), or change to a redirect to `/away-mode` as A2 says?
2. Click log: accept the existing origin, trip-length and party-size fields on a deep-link click, or drop them for the `target` work?
3. First test link: AirHelp or Tiqets? Tiqets sits in one slot with Go City and is reached from `/away-mode`, `/plan` and the blog, so it exercises the most surfaces.
4. Part B 4 (device class): record the UA-derived class (mobile or desktop) on each click, or wait?
5. Where should the master-sheet record files and the sheet export live in the repo so the A3 table can be checked?

No code was written. This file is not committed.
