-- 0048: planner v11 saved plans and per-trip fare watches (Addendum T, T2.1 and T2.5).
-- NOT applied to production yet: the owner applies it after Gate C. The Worker also creates trip_plans inline on first use, so code works
-- with the flag off or on before this runs. The home_cards v2 columns from the addendum draft move to T2.3's migration, because ALTER TABLE
-- fails on a duplicate column and production's home_cards has not been checked (PRAGMA table_info(home_cards)).
CREATE TABLE IF NOT EXISTS trip_plans (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  state_json TEXT NOT NULL,
  state_version INTEGER NOT NULL,
  destination TEXT,
  destination_country TEXT,
  leave_date TEXT, back_date TEXT,
  origin TEXT,
  view_token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  pending_until TEXT NOT NULL,
  confirmed_at TEXT, stopped_at TEXT,
  delete_after TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trip_plans_email ON trip_plans(email);
CREATE INDEX IF NOT EXISTS idx_trip_plans_delete ON trip_plans(delete_after);

CREATE TABLE IF NOT EXISTS trip_fare_watches (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  plan_id TEXT,
  origin TEXT NOT NULL, destination TEXT NOT NULL,
  month INTEGER, nights INTEGER,
  last_fare INTEGER, last_checked_at TEXT, last_sent_at TEXT,
  created_at TEXT NOT NULL, pending_until TEXT NOT NULL,
  confirmed_at TEXT, cancelled_at TEXT, delete_after TEXT NOT NULL
);
