-- Apply once to the pre-Phase-1 schema before serving the new application.
ALTER TABLE admin_users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
CREATE TABLE customer_accounts (id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, mobile TEXT NOT NULL, password_hash TEXT NOT NULL);
CREATE TABLE customer_sessions (token_hash TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE request_limits (key TEXT PRIMARY KEY NOT NULL, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX request_limits_expiry_idx ON request_limits(expires);
CREATE TABLE payment_proofs (id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL REFERENCES customer_accounts(id), image BLOB NOT NULL, expires_at INTEGER);
ALTER TABLE customers ADD COLUMN account_id TEXT REFERENCES customer_accounts(id);
ALTER TABLE orders ADD COLUMN checkout_key TEXT;
ALTER TABLE orders ADD COLUMN request_hash TEXT;
ALTER TABLE orders ADD COLUMN reserved_until INTEGER;
CREATE UNIQUE INDEX orders_checkout_key_unique ON orders(checkout_key);
CREATE TABLE payments (order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders(id), method TEXT NOT NULL, proof_id TEXT UNIQUE REFERENCES payment_proofs(id), received INTEGER NOT NULL DEFAULT 0, verified_by TEXT REFERENCES admin_users(id), verified_at INTEGER);
