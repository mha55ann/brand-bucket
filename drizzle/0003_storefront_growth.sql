-- Additive. Apply once after 0002.
ALTER TABLE orders ADD COLUMN currency TEXT NOT NULL DEFAULT 'PKR';
ALTER TABLE orders ADD COLUMN market TEXT NOT NULL DEFAULT 'PK';
ALTER TABLE orders ADD COLUMN coupon_code TEXT;
ALTER TABLE orders ADD COLUMN coupon_discount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN tax INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN gateway_session TEXT;
CREATE UNIQUE INDEX orders_gateway_session_unique ON orders(gateway_session);
CREATE TABLE saved_bags (account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE, market TEXT NOT NULL, items TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(account_id,market));
