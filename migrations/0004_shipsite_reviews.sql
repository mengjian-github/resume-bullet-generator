-- First-party ratings (owner-accounts.md, "Ratings and reviews"): one row per
-- submitted rating. status defaults to 'pending'; the owner publishes. No
-- delete triggers: the 90-day purge is a separate owner consent.
CREATE TABLE IF NOT EXISTS shipsite_reviews (
  id TEXT PRIMARY KEY,
  rating INTEGER NOT NULL,
  comment TEXT,
  public INTEGER NOT NULL DEFAULT 0,
  path TEXT,
  version TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_reviews_created_at ON shipsite_reviews (created_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_reviews_status ON shipsite_reviews (status);
