-- 0049: helper pages v2 (Addendum T, T2.3). Three new columns on home_cards; home_cards itself is created by 0034, so the table exists
-- before this runs. The column names are new in this addendum, so there is no duplicate-column risk. NOT applied to production yet (after Gate C);
-- the Worker also adds the columns inline on first use, so code works before and after.
ALTER TABLE home_cards ADD COLUMN page_type TEXT;       -- 'pet' | 'home' | NULL (a G9 card)
ALTER TABLE home_cards ADD COLUMN sections_json TEXT;   -- typed sections, no-codes checked
ALTER TABLE home_cards ADD COLUMN trip_plan_id TEXT;    -- the saved trip plan (T2.1) the page belongs to
