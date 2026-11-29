# Country guides pilot: Guard read packet, final read (G179, D-170)

Revised 2026-11-29 by Claude Code after the Hub's conditional read of the same day. **This is the material for the Hub's final read, not a verdict.** Generated from the rendered pages, so the text below is exactly what a visitor would read once `ENABLE_COUNTRY_GUIDES` is switched on (it is `"false"` and stays off until this read passes). Branch `ccr-827e788f-m7xbxi`, no PR.

Guides: japan, united-kingdom, france, italy, colombia. Routes: `/blog/<slug>-travel-guide`. No guide has a partner, so none shows a commission line or a partner link (C3).

## How each Hub condition was met

| Condition | What changed | How it is checked |
|---|---|---|
| A1 all five conditional | the fixes below | final read |
| A2 framing lines say only what their fact says; humanizer may add no claim; fact-diff flags sentences with no fact | every intro and prose line is now an instruction or restates its fact; "tipping there is loose and optional" is gone; new `scripts/country-guide-factdiff.mjs` | lint rejects any sentence whose content words are under 60% carried by its section's facts (intro: by the whole guide) unless it is an instruction; the old claims were re-run and rejected; 4 tests |
| A3 name no vaccine | every health section is the single line "Check the CDC's [Country] page for vaccines and health notices before you go." plus the CDC link; no prose | lint rejects any disease or vaccine word; test asserts the exact line on all five |
| A4 passport line shows its checked date and says "recommended" where the source does | line shows "page updated August 11, 2025" and "checked 2026-10-16"; Italy and Colombia add "The page recommends 6 months of validity." | test on Italy; Japan has none |
| B1 State lines pointer-only | entry and safety facts read "See the State Department's page for [Country] for entry and passport requirements." and "See the State Department's travel advisory for [Country]."; France: "See the State Department's international travel page for France." | test rejects words that describe the page ("lists", "shows", "links to") |
| B2 tourism boards OK; show the source's own date; no UK-reader pages for facts that differ for Americans | France.fr facts and the CDC line show "source dated"; see item 3 below for the one UK-reader page still used | test on rendered France and Japan pages |
| B3 name the topics not covered | France: "This guide does not cover language yet."; Italy: "…power plugs, language and when to go yet."; Colombia: "…phone and data, power plugs and tipping yet." | test on all four wordings |
| C1 remove "still" from the Japan intro | Japan intro: "Japan is a cash-based society with punctual public transportation." | test |
| C2, C3, C4 | no change needed; no partners | n/a |

---

## Japan (`/blog/japan-travel-guide`)

Omitted sections: none

```text
# Japan travel guide for U.S. travelers

Japan is a cash-based society with punctual public transportation.

Facts checked 2026-11-29. Rules change, so each fact links to its official page.

## Entry and passport

  Valid for your whole stay. From the State Department page (page updated August 11, 2025), checked 2026-10-16.

  Look up Japan's entry rules on the State Department page before you fly.

- See the State Department's page for Japan for entry and passport requirements. Official page, checked 2026-10-16

## Money and cards

  Carry some yen, since JNTO recommends carrying cash.

- JNTO calls Japan very much a cash-based society and recommends carrying cash, even though airport exchange points are in every major arrivals hall. Official page, checked 2026-11-29

- Credit, debit and prepaid cards of international brands are generally accepted, though not always for short train and subway rides. Official page, checked 2026-11-29

## Phone and data

  You can bring your own SIM or rent a phone or prepaid SIM once you land.

- JNTO says you can bring your own SIM card to a rental phone or use your own handset, prepaid SIM cards are offered to short-stay visitors, and rental phones are available at Narita, Haneda and Kansai airports. Official page, checked 2026-11-29

## Power plugs

  Read each device's label for its voltage range before plugging in.

- Japan uses 100 volts AC throughout, with 50 Hz in eastern Japan and 60 Hz in western Japan, including Nagoya, Kyoto and Osaka. Official page, checked 2026-11-29

## Language

  Learn a few basic Japanese phrases before you go.

- JNTO lists basic Japanese greetings and questions and points to the VoiceTra translation app for travel conversations. Official page, checked 2026-11-29

## Tipping

  Tipping is not needed at hotels.

- JNTO says most Western-style hotels in Japan follow familiar practices, with the exception of tipping, which is not needed. Official page, checked 2026-11-29

## Airport to city

  Narita is about 60 kilometers east of central Tokyo, and the Narita Express reaches Tokyo Station.

- Narita Airport is about 60 kilometers east of central Tokyo, and the Narita Express reaches Tokyo Station in just under an hour. Official page, checked 2026-11-29

## Getting around and driving

  Plan to use public transportation, and arrange an International Driving Permit before you leave if you want to drive.

- JNTO describes Japan's public transportation as punctual, from shinkansen to local trains, subways, buses and taxis, and notes that some taxis do not take cards. Official page, checked 2026-11-29

- To drive in Japan you need an International Driving Permit obtained before departure, issued under the 1949 Geneva Convention, valid up to one year from the date of arrival. Official page, checked 2026-11-29

- AAA is one of two organizations the State Department authorizes to issue International Driving Permits, and says many countries require one to drive legally. Official page, checked 2026-11-29

## Safety

  See the State Department's advisory for Japan.

- See the State Department's travel advisory for Japan. Official page, checked 2026-10-16

## Health

- Check the CDC's Japan page for vaccines and health notices before you go. Official page, source dated 2026-08-25, checked 2026-11-29

## When to go

  Choose the season around what you most want to see.

- JNTO's guide describes Japan through four seasons: cherry blossoms in spring, greenery in summer, autumn leaves and winter snowscapes. Official page, checked 2026-11-29
```

Links on the page:
- Official page -> https://travel.state.gov/en/international-travel/travel-advisories/japan.html
- Official page -> https://www.japan.travel/en/plan/currency/
- Official page -> https://www.japan.travel/en/plan/credit-cards/
- Official page -> https://www.japan.travel/en/plan/telephone/
- Official page -> https://www.japan.travel/en/plan/plug-and-electricity/
- Official page -> https://www.japan.travel/en/plan/japanese-language/
- Official page -> https://www.japan.travel/en/plan/custom-manners/
- Official page -> https://www.japan.travel/en/plan/airport-access/narita-airport/
- Official page -> https://www.japan.travel/en/plan/getting-around/
- Official page -> https://www.japan.travel/en/plan/getting-around/cars/
- Official page -> https://www.aaa.com/vacation/idpf.html
- Official page -> https://wwwnc.cdc.gov/travel/destinations/traveler/none/japan
- Official page -> https://www.japan.travel/en/gc/when-to-go/

---

## United Kingdom (`/blog/united-kingdom-travel-guide`)

Omitted sections: none

```text
# United Kingdom travel guide for U.S. travelers

Britain uses pound sterling, type G plugs and its own tipping habits.

Facts checked 2026-11-29. Rules change, so each fact links to its official page.

## Entry and passport

  Read the State Department's entry rules for the United Kingdom before you go.

- See the State Department's page for United Kingdom for entry and passport requirements. Official page, checked 2026-11-29

## Money and cards

  Cards and contactless are widely used, though some small shops, markets and cafes may not take them.

- VisitBritain says credit, debit and contactless cards are widely used, though some small shops, markets and cafes may not accept cards. Official page, checked 2026-11-29

- Scotland and Northern Ireland issue their own pound sterling notes; Northern Irish notes can only be used in Northern Ireland. Official page, checked 2026-11-29

## Phone and data

  Make sure your phone is unlocked before counting on a British SIM.

- Britain uses the 900 or 1800 GSM system, so U.S. visitors need a tri-band or quad-band phone, and a British SIM works only if the phone is not locked to a network. Official page, checked 2026-11-29

## Power plugs

  Pack a plug adapter for U.S. devices.

- Voltage in Britain is 220/240 AC at 50 Hz, and plugs are type G with three rectangular pins. Official page, checked 2026-11-29

## Language

  Consider a translation app if you are not fluent in English.

- VisitBritain suggests a translation app for visitors who are not fluent in English. Official page, checked 2026-11-29

## Tipping

  Check the bill for a service charge before adding a tip.

- VisitBritain says tipping is not expected the way it is in some other countries, staff must be paid at least the National Minimum Wage, and some restaurants add an optional service charge. Official page, checked 2026-11-29

## Airport to city

  Heathrow connects well to central London.

- VisitBritain calls London Heathrow the largest airport and very well connected to central London. Official page, checked 2026-11-29

## Getting around and driving

  Trains serve England, Scotland and Wales, and visitors who plan to drive should check GOV.UK's licence tool.

- VisitBritain says the rail network has more than 2,500 stations in England, Scotland and Wales, and a train from London reaches Scotland within four hours. Official page, checked 2026-11-29

- GOV.UK has a tool to check whether you can drive in Great Britain with a non-GB licence. Official page, checked 2026-11-29

- AAA is one of two organizations the State Department authorizes to issue International Driving Permits, and says many countries require one to drive legally. Official page, checked 2026-11-29

## Safety

  See the State Department's advisory for the United Kingdom.

- See the State Department's travel advisory for United Kingdom. Official page, checked 2026-11-29

## Health

- Check the CDC's United Kingdom page for vaccines and health notices before you go. Official page, source dated 2026-09-23, checked 2026-11-29

## When to go

  Pack for rain whatever time of year you go.

- VisitBritain says Britain typically has all four seasons in a year and rain can turn up in any of them, so an umbrella and raincoat are wise. Official page, checked 2026-11-29
```

Links on the page:
- Official page -> https://travel.state.gov/en/international-travel/travel-advisories/united-kingdom.html
- Official page -> https://www.visitbritain.com/en/plan-your-trip/useful-information
- Official page -> https://www.visitbritain.com/en/plan-your-trip/travelling-britain
- Official page -> https://www.visitbritain.com/en/plan-your-trip/travelling-around-britain
- Official page -> https://www.gov.uk/driving-nongb-licence
- Official page -> https://www.aaa.com/vacation/idpf.html
- Official page -> https://wwwnc.cdc.gov/travel/destinations/traveler/none/united-kingdom

---

## France (`/blog/france-travel-guide`)

Omitted sections: language (no approved source found)

```text
# France travel guide for U.S. travelers

France includes a service charge in most restaurant bills and uses Type E plugs.

Facts checked 2026-11-29. Rules change, so each fact links to its official page.

This guide does not cover language yet.

## Entry and passport

  Look up France's entry rules on the State Department page before you go.

- See the State Department's international travel page for France. Official page, checked 2026-11-29

## Money and cards

  Plan to pay in euros, since U.S. dollars are not accepted in most establishments.

- France.fr says U.S. dollars are not accepted in most establishments, and the euro is the currency. Official page, source dated 2019-03-06, checked 2026-11-29

## Phone and data

  Prepaid tourist SIM cards are sold at shops in airports and railway stations and at tobacco shops.

- Prepaid tourist SIM cards are sold at Relay shops in airports and railway stations and at tobacco shops, known as bureaux de tabac. Official page, source dated 2023-01-01, checked 2026-11-29

## Power plugs

  Bring a plug adapter for U.S. devices.

- France runs on 220 volts and 50 hertz with a Type E plug, so U.S. appliances need a plug adapter and sometimes a transformer. Official page, source dated 2012-03-22, checked 2026-11-29

## Tipping

  Restaurant bills already include a service charge.

- Almost all French restaurants include tax and a service charge, marked service compris, in the bill, and leaving a small extra amount for good service is customary. Official page, source dated 2019-03-06, checked 2026-11-29

## Airport to city

  The RER B and the Roissybus both reach Paris from Charles de Gaulle.

- From Charles de Gaulle, the RER B reaches central Paris in about 30 to 40 minutes and the Roissybus reaches the Opéra in about 60 minutes. Official page, source dated 2022-06-25, checked 2026-11-29

## Getting around and driving

  France has a rail network that reaches all four corners of the country, and AAA can tell you about an International Driving Permit.

- France.fr describes a reliable rail network that reaches all four corners of the country. Official page, source dated 2024-03-19, checked 2026-11-29

- AAA is one of two organizations the State Department authorizes to issue International Driving Permits, and says many countries require one to drive legally. Official page, checked 2026-11-29

## Safety

  Start from the State Department's international travel page for France.

- See the State Department's international travel page for France. Official page, checked 2026-11-29

## Health

- Check the CDC's France page for vaccines and health notices before you go. Official page, source dated 2026-10-08, checked 2026-11-29

## When to go

  Check which of France's four climate zones you will visit.

- France.fr describes four climate zones: oceanic in the west, continental in the center and east, Mediterranean in the south-east, and mountain climate above 600 to 800 meters. Official page, source dated 2023-02-28, checked 2026-11-29
```

Links on the page:
- Official page -> https://travel.state.gov/en/international-travel.html
- Official page -> https://www.france.fr/en/article/money-france
- Official page -> https://www.france.fr/en/article/my-european-sim
- Official page -> https://www.france.fr/en/article/what-are-electricity-requirements-france
- Official page -> https://www.france.fr/en/article/your-one-stop-guide-to-the-paris-charles-de-gaulle-airport
- Official page -> https://www.france.fr/en/article/transport-getting-around-france
- Official page -> https://www.aaa.com/vacation/idpf.html
- Official page -> https://wwwnc.cdc.gov/travel/destinations/traveler/none/france
- Official page -> https://www.france.fr/en/article/geography-and-climate

---

## Italy (`/blog/italy-travel-guide`)

Omitted sections: power (no approved source found); language (no approved source found); when_to_go (no approved source found)

```text
# Italy travel guide for U.S. travelers

Italy uses the euro and has a national free Wi-Fi network.

Facts checked 2026-11-29. Rules change, so each fact links to its official page.

This guide does not cover power plugs, language and when to go yet.

## Entry and passport

  Valid for 3 months after the day you leave the country. The page recommends 6 months of validity. From the State Department page (page updated August 11, 2025), checked 2026-10-16.

  Check the State Department page for Italy's entry rules before you go.

- See the State Department's page for Italy for entry and passport requirements. Official page, checked 2026-10-16

## Money and cards

  The euro is the currency, and Visa, MasterCard, American Express and Bancomat are accepted.

- Italy's tourism site says the currency is the euro and electronic payment systems include Visa, MasterCard, American Express and the national Bancomat network. Official page, checked 2026-11-29

## Phone and data

  Free Wi-Fi is available in hotels, on trains and at many bars, and you can use an Italian SIM.

- Italia.it says free Wi-Fi is available in hotels, on trains and in many bars and attractions, the national Piazza Wi-Fi Italia network offers free access, and you can also use an Italian SIM card. Official page, checked 2026-11-29

## Tipping

  Tipping is not compulsory, and about 10% of the bill is customary when you are satisfied.

- Tipping in Italy is not compulsory and there are no established rules, but leaving close to 10% of the bill is customary when you are satisfied with the service. Official page, checked 2026-11-29

## Airport to city

  The main airports connect to city centers by taxi, bus and train.

- Rome Fiumicino and Milan Malpensa are the main entry hubs, with taxis, buses and trains connecting airports to city centers. Official page, checked 2026-11-29

## Getting around and driving

  Check whether your train ticket needs stamping at a station machine.

- Italia.it describes more than three hundred daily train connections run by Trenitalia and Italo Treno, and advises checking whether you need to stamp your ticket at a station machine. Official page, checked 2026-11-29

- AAA is one of two organizations the State Department authorizes to issue International Driving Permits, and says many countries require one to drive legally. Official page, checked 2026-11-29

## Safety

  See the State Department's advisory for Italy.

- See the State Department's travel advisory for Italy. Official page, checked 2026-10-16

## Health

- Check the CDC's Italy page for vaccines and health notices before you go. Official page, source dated 2026-08-25, checked 2026-11-29
```

Links on the page:
- Official page -> https://travel.state.gov/en/international-travel/travel-advisories/italy.html
- Official page -> https://www.italia.it/en/practical-information/money-and-payments
- Official page -> https://www.italia.it/en/practical-information/phones-internet-and-electricity
- Official page -> https://www.italia.it/en/practical-information/entering-italy
- Official page -> https://www.italia.it/en/practical-information/transport-in-italy
- Official page -> https://www.aaa.com/vacation/idpf.html
- Official page -> https://wwwnc.cdc.gov/travel/destinations/traveler/none/italy

---

## Colombia (`/blog/colombia-travel-guide`)

Omitted sections: phone_data (no approved source found); power (no approved source found); tipping (no approved source found)

```text
# Colombia travel guide for U.S. travelers

Colombia's temperature changes with altitude.

Facts checked 2026-11-29. Rules change, so each fact links to its official page.

This guide does not cover phone and data, power plugs and tipping yet.

## Entry and passport

  Valid for your whole stay. The page recommends 6 months of validity. From the State Department page (page updated August 11, 2025), checked 2026-10-16.

  Colombia's entry rules are on the State Department's country page.

- See the State Department's page for Colombia for entry and passport requirements. Official page, checked 2026-10-16

## Money and cards

  Cards are accepted in larger cities, and Visa and MasterCard are the most widely taken.

- Colombia's tourism board says the currency is the Colombian peso (COP), and cards are accepted in most hotels, restaurants and shops in larger cities, with Visa and MasterCard most widely taken. Official page, checked 2026-11-29

## Language

  Spanish is the official language.

- Colombia's tourism board says Spanish is the official language and that the country preserves around 65 Indigenous languages. Official page, checked 2026-11-29

## Airport to city

  Bogotá's main airport, El Dorado, is the largest and busiest in Colombia.

- El Dorado in Bogotá is the largest and busiest airport in Colombia, and Bogotá has the TransMilenio bus network, taxis and ride apps such as InDriver. Official page, checked 2026-11-29

## Getting around and driving

  Taxis and urban buses are available in most cities, and cash is the most common way to pay.

- Colombia's tourism board says taxis and urban buses are available in most cities and cash is the most common way to pay. Official page, checked 2026-11-29

- AAA is one of two organizations the State Department authorizes to issue International Driving Permits, and says many countries require one to drive legally. Official page, checked 2026-11-29

## Safety

  Check the State Department's advisory page for Colombia.

- See the State Department's travel advisory for Colombia. Official page, checked 2026-10-16

## Health

- Check the CDC's Colombia page for vaccines and health notices before you go. Official page, checked 2026-11-29

## When to go

  Pick your altitude first and your month second.

- Colombia's tourism board says there are no four seasons, temperature falls with altitude, and the drier periods run from December to March and from July to August. Official page, checked 2026-11-29
```

Links on the page:
- Official page -> https://travel.state.gov/en/international-travel/travel-advisories/colombia.html
- Official page -> https://colombia.travel/en/practical-information/currency-information
- Official page -> https://colombia.travel/en/practical-information/about-colombia
- Official page -> https://colombia.travel/en/practical-information/transport-mobility-colombia
- Official page -> https://www.aaa.com/vacation/idpf.html
- Official page -> https://wwwnc.cdc.gov/travel/destinations/traveler/none/colombia
- Official page -> https://colombia.travel/en/practical-information/weather

---

## Rule results

| Rule | Result |
|---|---|
| Referral-copy check (no "book", "secured", urgency, hype, live claims) | pass |
| Hook rule on every intro | pass |
| No price claims or predictions | pass |
| Entry, safety and health limited to one line plus the official link | pass |
| No vaccine or disease named; no insurance | pass |
| No itineraries or bundles | pass |
| Every prose line is an instruction or carried by its fact (new, A2) | pass |
| Near-duplicate substantive sections across guides | pass, 0 flagged |
| External links on official domains or a cited source | pass |
| English only; "Facts checked" on every page | pass |

Lint total across all guides: 0 problems.

## Still open, flagged for the Hub

1. **No State Department page was read** (travel.state.gov refuses automated clients). The State lines are pointers only. Japan, Italy and Colombia use addresses verified 2026-10-16; the owner confirmed the UK address and France's general international-travel page load on 2026-11-29.
2. **The passport line** (Japan, Italy, Colombia) is generated from the plan's passport records, checked 2026-10-16 from a State Department page dated August 11, 2025. The UK and France have no passport record, so they show only the pointer.
3. **One UK-reader page remains.** The France.fr "Travelling in France" article is written for British readers and supports the line "France has a rail network that reaches all four corners of the country." That fact does not differ for Americans (it is not about plugs, roaming, cards or currency), so I kept it under B2. Please confirm, or I will cut the line and keep only the AAA sentence in that section. The VisitBritain "Useful information" page is aimed at overseas visitors and names the United States, so its UK money, plug and phone facts were kept.
4. **France.fr dates.** Its money and electricity pages date from 2012 and 2019 and now say so on the page. The tipping and money lines share one source, dated 2019.
5. **Colombia's CDC date is not shown**: the page lists section updates (for example November 10, 2026) but no page-level reviewed date.
6. **Not built:** sitemap entries, the monthly stale-fact email, partner wiring, the plan-screen fallback.

## Asked of the Hub in this final read

- Pass, conditional or fail for each of the five pages as now written.
- Confirm or cut the France rail line (item 3).
- Whether the flag may be turned on for these five pages alone (D1 is the owner's call).
