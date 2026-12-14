CREATE TABLE users (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  provider TEXT NOT NULL,          -- password | google.com
  human INTEGER NOT NULL DEFAULT 0, -- passed Turnstile at least once
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  task TEXT NOT NULL,              -- T1 | T2
  prompt_id TEXT NOT NULL,
  essay TEXT NOT NULL,
  result TEXT NOT NULL,            -- checked JSON
  band REAL NOT NULL,
  route TEXT NOT NULL,
  ms INTEGER,
  parent_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX attempts_uid ON attempts(uid, created_at DESC);
CREATE TABLE usage (uid TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (uid, day));
CREATE TABLE grade_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL, route TEXT NOT NULL, ok INTEGER NOT NULL, error TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
