# Passport records needed (G179, step 3)

The country guides show a passport line only where `src/data/leaveByRules.js` has a record for that country. **25 of the 55 guide countries have one; 30 do not.** I can't read travel.state.gov from here (it refuses automated clients), so these need a person with a browser. About 2 minutes per country.

## What to do

1. Open `content/country_guides/passport_records_input.csv`. It lists the 30 countries, the five with a live guide first (priority 1), then the batch-1 countries (2), then the rest (3).
2. For each country, open its State Department page: go to travel.state.gov, search the country name, open its **Country Information** page (the one with "Entry, Exit and Visa Requirements"), and find the **Passport Validity** row.
3. Fill two columns:
   - `page_date`: the "Last Updated" date shown at the top of the page, for example `August 11, 2025`.
   - `quote`: the passport validity text, copied word for word. Do not paraphrase. Example: `Must have 3 months validity beyond your date of departure. 1 blank page available per stamp.`
4. Save the file and tell me. I run `node scripts/passport-record-from-quote.mjs content/country_guides/passport_records_input.csv`, review the proposed records, and add them to `src/data/leaveByRules.js`. That also feeds the leave-by plan and the passport check, not only the guides.

Leave a row blank if you can't find the text; that country simply keeps showing the pointer line.

## Why only a person can do it
The rule watcher and the guides treat these records as quoted facts, dated and sourced. A record written from memory would be exactly the kind of invented rule this project has avoided. The classifier (`scripts/passport-record-from-quote.mjs`) only turns your quote into a record shape (departure, arrival, whole stay and so on); it was checked against all 34 existing records and agrees with each.

## Order that matters most
1. United Kingdom, France, Dominican Republic, Bahamas, Aruba: the five live guides that currently have no passport line.
2. Canada, Germany, India, Jamaica, Ireland, Netherlands, Switzerland, South Korea, El Salvador: batch-1 countries waiting on sources.
3. The other 16: only needed when their guides exist.
