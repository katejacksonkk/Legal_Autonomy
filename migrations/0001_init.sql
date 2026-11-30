-- Order record: what is retained after the 30-day purge (spec §2.8).
-- No investor PII and no signature ever lands in D1.
CREATE TABLE orders (
  id              TEXT PRIMARY KEY,          -- random job id
  created_at      TEXT NOT NULL,             -- ISO 8601 UTC
  email           TEXT NOT NULL,
  scheme          TEXT CHECK (scheme IN ('SEIS', 'EIS')),
  status          TEXT NOT NULL,             -- uploaded | extracted | reviewed | signed | paid | generated | failed
  certificate_count INTEGER,
  amount_pence    INTEGER NOT NULL DEFAULT 0, -- 0 while the payments flag is off
  r2_prefix       TEXT,                       -- uploads/files for this job; purged after 30 days
  files_deleted_at TEXT
);

-- Funnel/event log for the admin dashboard (spec §3, §7).
CREATE TABLE events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   TEXT REFERENCES orders(id),
  at         TEXT NOT NULL,
  type       TEXT NOT NULL,   -- visit | upload_started | extraction_ok | extraction_failed | review_completed | signed | generated | downloaded
  detail     TEXT,            -- small JSON: e.g. {"api_cost_usd":0.04,"certs":7}
  api_cost_usd REAL
);

CREATE INDEX idx_events_at ON events(at);
CREATE INDEX idx_events_type_at ON events(type, at);
CREATE INDEX idx_orders_created ON orders(created_at);
