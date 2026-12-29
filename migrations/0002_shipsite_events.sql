-- First-party measurement events (owner-accounts.md, "Events"): one row per
-- reported event. No delete triggers: the 90-day purge is a separate owner
-- consent and runs as its own job, never as part of the schema.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_sid ON shipsite_events (sid);
