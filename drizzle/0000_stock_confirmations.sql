CREATE TABLE stock_confirmations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  count INTEGER NOT NULL CHECK (count BETWEEN 0 AND 500),
  previous_count INTEGER NOT NULL CHECK (previous_count BETWEEN 0 AND 500),
  confirmed_at TEXT NOT NULL,
  basis TEXT NOT NULL CHECK (basis IN ('photo', 'manual'))
);
--> statement-breakpoint
CREATE INDEX stock_confirmations_product_id ON stock_confirmations (product_id, id DESC);
