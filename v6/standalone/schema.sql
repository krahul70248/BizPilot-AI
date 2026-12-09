CREATE TABLE IF NOT EXISTS bp_auth_states (state_hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bp_auth_sessions (token_hash TEXT PRIMARY KEY, subject TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS bp_auth_sessions_expiry ON bp_auth_sessions(expires);

CREATE TABLE IF NOT EXISTS bp_auth_rate (bucket TEXT PRIMARY KEY, window INTEGER NOT NULL, attempts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS bp_auth_rate_window ON bp_auth_rate(window);
