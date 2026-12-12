ALTER TABLE csv_stock_rows ADD COLUMN sold INTEGER CHECK (sold BETWEEN 0 AND 500000000000);
--> statement-breakpoint
CREATE INDEX csv_stock_rows_latest_sales ON csv_stock_rows(product_id, id DESC) WHERE sold IS NOT NULL;
