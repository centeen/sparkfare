# T1.5 Persona Screenshots & Viewport / Accessibility Audit

**Package:** T1.5 (Plan and getaway screens, ROADMAP step 204)  
**Branch:** `t/t1-5-plan-screens`  
**Status:** BUILT - NOT DEPLOYED ON (gated dark behind `ENABLE_PLANNER_V11: "false"`)

## 1. Five Addendum T §11 Persona Flows (40 PNGs)

Each persona is captured on Screen 1 (`checklist`) and Screen 2 (`pass`) at `375 × 812` and `1,440 × 900` in both `light` and `dark` (`prefers-color-scheme`) modes (all 40 runs passed `axe-core` with **0 violations**):

| Persona | Flow | Files |
|---|---|---|
| 1 | Renter in Seattle with cat, Lisbon in April, booking paste (`Confirmed, from your paste`, `Home notes`, `SEA -> LIS`) | `p1_renter_seattle_lisbon_paste_{checklist,pass}_{375,1440}_{light,dark}.png` |
| 2 | Family in Chicago with dog and 2 kids, Christmas abroad, open dates | `p2_family_chicago_christmas_abroad_{checklist,pass}_{375,1440}_{light,dark}.png` |
| 3 | Retired couple in Phoenix, 40 nights in Spain, empty house, mail > 30 days | `p3_retired_phoenix_40n_spain_{checklist,pass}_{375,1440}_{light,dark}.png` |
| 4 | Domestic road trip from Atlanta to Asheville with dog, neighbor checks house | `p4_domestic_atlanta_asheville_{checklist,pass}_{375,1440}_{light,dark}.png` |
| 5 | Tel Aviv origin (`TLV -> ATH`; passport check, police option/finder, and US-only claims hidden) | `p5_tlv_origin_athens_{checklist,pass}_{375,1440}_{light,dark}.png` |

## 2. Viewport, Accessibility & Brand Audit Summary

- **36 viewport × view checks (`280×606`, `360×780`, `375×812`, `390×844`, `430×932`, `1440×900` × `home`, `checklist`, `pass`, `helpers`, `kit`, `print`)**: **36/36 clean** (`0` contrast failures, `0` gold-outside-chip, `0` targets `< 24px`, `0` targets `< 44px`, `0` text `< 13px`, `0` horizontal scroll overflow, `0` elements past screen edge, `0` timeline overlaps, `0` `axe-core` violations).
- **24 dialog & `A+` large-text checks (`280×606`, `375×812`, `1440×900` × `paste`, `paste-read`, `ask`, `away-pass`, `sign`, `start-over`, `big-checklist`, `big-pass`)**: **24/24 clean** (`0` contrast failures, `0` `targets24`, `0` `smallText`, `0` `axe-core` violations, `0` scroll overflow).
- **Undo bar (`280×606`)**: `264px` wide (`right: 272`), `2` lines, `0` overflow.

## 3. Screen Lengths at `390 × 844` (Amendment 1 §6 & §7)

| Sentence | Prototype v13 (Chrome) | T1.5 `/start` (Chrome) | Notes |
|---|---|---|---|
| 1. Lisbon in April for 8 nights. The dog stays with my sister. | `1.87` first / `3.98` plan | `1.78` first / `4.41` plan | `firstQ` = `0.73` |
| 2. 2 weeks in Japan in May with my wife and our 2 kids... | `2.82` first / `4.10` plan | `2.74` first / `4.28` plan | `firstQ` = `0.78` |
| 3. Long weekend in Mexico City, flying from Chicago. | `1.66` first / `4.04` plan | `2.67` first / `3.83` plan | Prototype missed `flights` + `getting` in `said` (fixed in T1.1) |
| **Average** | **`2.12` first / `0.82` firstQ / `4.04` plan** | **`2.40` first / `0.75` firstQ / `4.17` plan** | First screen on S1/S2 is shorter than prototype; `firstQ` is 8.5% shorter; `planPage` is +3.2% vs `4.04` (+3.7% vs `4.02`) |


## Re-captured 2026-12-09 (Gate B)

All 40 PNGs were re-captured from `/start.html` after T1.11 and the Gate B copy cleanup (PR #556), in a real browser (Chromium, served locally, flag-independent static load). Persona 1 was typed as a sentence (`Renting in Seattle. Lisbon in April for 8 nights...`), not pasted, so it no longer shows the `Confirmed, from your paste` line. No "(prototype)" or "Countdown" text on any page (checked in the page text). The audit tables above (axe, viewport) date from T1.5 and were not re-run here. Screen lengths at 390 x 844 are now `2.43` first / `0.75` firstQ / `4.17` plan (average).
