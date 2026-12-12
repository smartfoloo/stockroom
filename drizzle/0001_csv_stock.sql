ALTER TABLE stock_confirmations ADD COLUMN source TEXT;
--> statement-breakpoint
CREATE TABLE csv_product_matches (
  sku TEXT PRIMARY KEY NOT NULL,
  product_id TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE csv_stock_rows (
  id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL,
  product_id TEXT NOT NULL,
  count INTEGER NOT NULL CHECK(count BETWEEN 0 AND 500),
  version INTEGER NOT NULL,
  baseline INTEGER NOT NULL,
  imported_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER apply_csv_stock_row AFTER INSERT ON csv_stock_rows BEGIN
  SELECT RAISE(ABORT, 'CSV match changed') WHERE EXISTS (
    SELECT 1 FROM csv_product_matches WHERE sku = NEW.sku AND product_id <> NEW.product_id
  );
  SELECT RAISE(ABORT, 'CSV stock changed') WHERE NEW.version <> COALESCE((
    SELECT MAX(id) FROM stock_confirmations WHERE product_id = NEW.product_id
  ), 0);
  INSERT INTO csv_product_matches(sku, product_id) VALUES (NEW.sku, NEW.product_id) ON CONFLICT(sku) DO NOTHING;
  INSERT INTO stock_confirmations(product_id, count, previous_count, confirmed_at, basis, source)
  VALUES (NEW.product_id, NEW.count, COALESCE((SELECT count FROM stock_confirmations WHERE product_id=NEW.product_id ORDER BY id DESC LIMIT 1), NEW.baseline), NEW.imported_at, 'manual', 'csv');
END;
