# Questions for the Hub: country guides pilot (G179, D-170)

Companion to `docs/guard_read_country_guides_pilot_2026-11-29.md` (the verbatim copy of all five guides and the rule results). Five guides are built and dark behind `ENABLE_COUNTRY_GUIDES` (`"false"`): Japan, United Kingdom, France, Italy, Colombia. Whatever you decide here is applied to the other 45, so each answer is cheaper to give now than to redo later. Each question has my recommendation; overrule any of them.

## A. The five pages as written

**A1. Verdict per page.** Pass, conditional or fail for each of: Japan, United Kingdom, France, Italy, Colombia. If conditional, name the line.

**A2. Light framing in the prose lines.** Each section opens with one short sentence of framing that the cited fact does not carry. Examples: "Japan still leans on cash, and its trains run to the minute." (intro), "English is what you'll mostly hear." (UK), "Italy leans on regional trains, and tipping there is loose and optional." (intro), "Prepaid SIM cards are easy to find after you land." (France).
- Option 1: keep them, since they read like a person wrote them.
- Option 2: trim each to only what its cited fact says.
- **Recommendation:** option 2 for any line that makes a claim (the four above); keep the purely instructional ones ("Read each device's label before plugging in").

**A3. Health lines name specific vaccines** (for example hepatitis B for travelers under 60 on Japan and Italy, hepatitis A on Colombia and France). Each is one line and links the CDC page.
- Keep as written, or reduce to "check the CDC page for your trip" with no vaccine named?
- **Recommendation:** reduce on the pages where the vaccine is a judgment call (France: "consider" hepatitis A), keep where the CDC page states a recommendation (Colombia).

**A4. Passport line.** Japan, Italy and Colombia show a line taken from the leave-by plan's passport records (checked 2026-10-16). The UK and France show only a pointer. Is a page with a passport line on three countries and none on two acceptable, or should the line be omitted everywhere until all 53 have one?
- **Recommendation:** acceptable, because the line comes from the same records the rule watcher guards.

## B. Sources

**B1. State Department.** No State Department page was read (travel.state.gov refuses automated clients), so every State line is a pointer ("the page lists entry requirements"), not a claim about content. Japan, Italy and Colombia use addresses verified 2026-10-16; the owner confirmed the UK address and France's general international-travel page load. Is a pointer-only State line acceptable for entry and safety?
- **Recommendation:** yes, since the pointer makes no claim that could go stale.

**B2. Tourism-board sources.** Most non-CDC facts come from national tourism sites, some old (France.fr money and electricity pages date from 2012 to 2019; the "checked" date is when Sparkfare read them). Several France.fr pages are written for UK readers.
- Is a tourism board an acceptable "cited source" for money, tipping, plugs and transport?
- Should facts show the source's own date where one exists, in addition to our checked date?
- **Recommendation:** yes to tourism boards; yes to showing the source date when the page has one.

**B3. Gaps.** The owner approved publishing with gaps. Italy shows 8 of 11 sections and Colombia 8 of 11 (power plugs, tipping, phone and data and similar were left out because no approved source was found). The page does not say a section is missing.
- Is silence acceptable, or should the page say which topics it does not cover?
- **Recommendation:** add one line ("This guide does not cover power plugs or language yet.") so a reader does not assume the topic does not matter.

## C. Rules and wording

**C1. Hook rule.** The first sentence of each intro avoids digits, currency, comparisons, price and timing words. Do the five intros meet the Nov 1 reading of that rule? Please check specifically: "Japan still leans on cash" ("still" is a timing word in some readings).
- **Recommendation:** treat "still" as acceptable; change it if you read it as timing.

**C2. Entry, safety and health sections are templated by design** (one plain line, one official link). The near-duplicate check exempts them. Is that acceptable for Google's scaled-content policy, given the substantive sections (money, tipping, power, transport, when to go) are checked for sameness?
- **Recommendation:** yes, but the country name should appear in the line, which it does.

**C3. Partners.** No partner or commission line appears on any of the five pages. The model allows one disclosed partner per section, after the answer, never insurance. Should any partner (for example a travel eSIM on Phone and data) appear on country guides at all, or stay off guides entirely?
- **Recommendation:** stay off for the pilot and Stage 3. Revisit after traffic exists.

**C4. Rewording the commission line is not needed today, but if a partner is added**, which of the existing disclosures should the guides reuse?

## D. Release

**D1. Flag.** Can `ENABLE_COUNTRY_GUIDES` be switched on for the five pilot guides alone, or should nothing go live until more guides exist?
- **Recommendation:** switch on for the five after A1 to A3 are resolved, so real pages exist to watch.

**D2. Sitemap and indexing.** Guides are not yet in the sitemap. Should they be indexable from day one, or noindex until a set number of guides exist?
- **Recommendation:** indexable, but only the pages that passed this read.

**D3. Stage 3.** The other 45 guides come in two batches (20, then 25), with a read after each. Which countries should batch 1 contain? Default: ranks 4 to 23 of the SIAT list, skipping the pilot five, with Mexico and Canada as a later batch.

**D4. Pace.** Because many of those guides will have the same source gaps as Italy and Colombia, should Stage 3 wait until the source question (B2, B3) is settled, or proceed and accept more omitted sections?
- **Recommendation:** proceed with omitted sections rather than wait.

## E. Not built yet (for awareness, not decisions)

The monthly stale-fact email, sitemap entries, partner wiring, and the plan screen's "Our [city] guide" fallback to the country guide.
