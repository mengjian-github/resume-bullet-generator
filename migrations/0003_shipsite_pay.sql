-- Stripe fulfillment shared by /api/pay/webhook and /api/pay/relay
-- (fulfillStripeEvent in worker.mjs). Sales are closed on this site, so no
-- row is ever inserted until the pricing contract approves a tier; the tables
-- exist so a signed webhook or relay event is recorded or refused correctly.
CREATE TABLE IF NOT EXISTS shipsite_pay_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at_ms INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shipsite_orders (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  session_id TEXT,
  stripe_event_id TEXT,
  stripe_subscription_id TEXT,
  stripe_invoice_id TEXT,
  refund_id TEXT,
  user_sub TEXT,
  user_email TEXT,
  tier TEXT,
  billing_period TEXT,
  price_id TEXT,
  amount_cents INTEGER,
  currency TEXT,
  livemode INTEGER,
  status TEXT,
  paid_at TEXT,
  refunded_at TEXT,
  created_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shipsite_orders_session ON shipsite_orders (session_id);
CREATE INDEX IF NOT EXISTS idx_shipsite_orders_user ON shipsite_orders (user_sub);
CREATE TABLE IF NOT EXISTS shipsite_entitlements (
  user_sub TEXT PRIMARY KEY,
  tier TEXT,
  order_id TEXT,
  granted_at TEXT,
  revoked_at TEXT
);
