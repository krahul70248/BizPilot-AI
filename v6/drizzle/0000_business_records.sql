CREATE TABLE IF NOT EXISTS business_records (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS record_revision_guard BEFORE UPDATE ON business_records
WHEN NEW.revision != OLD.revision + 1
BEGIN
  SELECT RAISE(ABORT, 'write_conflict');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS record_initial_revision BEFORE INSERT ON business_records
WHEN NEW.revision != 1 AND NOT EXISTS (SELECT 1 FROM business_records WHERE key = NEW.key)
BEGIN
  SELECT RAISE(ABORT, 'write_conflict');
END;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS integration_operations (
  owner TEXT NOT NULL,
  business TEXT NOT NULL,
  request_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','succeeded','uncertain','failed')),
  result TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(owner,business,request_id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS security_events (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  business TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS security_events_scope ON security_events(owner,business,created_at);
