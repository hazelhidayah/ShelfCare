CREATE TABLE IF NOT EXISTS push_devices (
  token_hash TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  subscription_json TEXT NOT NULL,
  timezone TEXT NOT NULL,
  morning_time TEXT,
  night_time TEXT,
  last_morning_date TEXT,
  last_night_date TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS expiry_reminders (
  token_hash TEXT NOT NULL REFERENCES push_devices(token_hash) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  sent_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  PRIMARY KEY (token_hash, event_id)
);

CREATE INDEX IF NOT EXISTS expiry_reminders_due_idx ON expiry_reminders(due_at, sent_at);
