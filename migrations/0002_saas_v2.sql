-- Bandmate v2: profile, streaks, four-skill attempts, weak spots, drafts, reports, vocabulary bank.
ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE users ADD COLUMN custom_limit INTEGER;
ALTER TABLE users ADD COLUMN target_band REAL NOT NULL DEFAULT 7.5;
ALTER TABLE users ADD COLUMN exam_date TEXT;            -- YYYY-MM-DD
ALTER TABLE users ADD COLUMN streak_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN streak_last_day TEXT;      -- YYYY-MM-DD
ALTER TABLE users ADD COLUMN streak_freeze_week TEXT;   -- YYYY-Www
ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'paper'; -- paper | night
ALTER TABLE users ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN weakest_skill TEXT;

CREATE TABLE skill_attempts (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  skill TEXT NOT NULL,              -- reading | listening | speaking | mock
  mode TEXT NOT NULL,               -- full | drill | shadowing | self_report | coach
  content_id TEXT NOT NULL,
  raw_score INTEGER,
  max_score INTEGER,
  band REAL NOT NULL,
  self_reported INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  answers_json TEXT NOT NULL,
  weak_tags_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX skill_attempts_uid ON skill_attempts(uid, skill, created_at DESC);

CREATE TABLE weak_spots (
  uid TEXT NOT NULL,
  skill TEXT NOT NULL,
  tag TEXT NOT NULL,
  misses INTEGER NOT NULL DEFAULT 0,
  clear_streak INTEGER NOT NULL DEFAULT 0,
  retired INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (uid, skill, tag)
);

CREATE TABLE drafts (
  uid TEXT NOT NULL,
  task TEXT NOT NULL,
  prompt_id TEXT NOT NULL,
  essay TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (uid, task, prompt_id)
);

CREATE TABLE question_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL,
  skill TEXT NOT NULL,
  content_id TEXT NOT NULL,
  question_no INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL
);

CREATE TABLE vocab_bank (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  source_skill TEXT NOT NULL,
  original TEXT NOT NULL,
  upgrade TEXT NOT NULL,
  note TEXT NOT NULL,
  mastered INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX vocab_bank_uid ON vocab_bank(uid, created_at DESC);

CREATE TABLE tts_usage (uid TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (uid, day));
ALTER TABLE grade_log ADD COLUMN ms INTEGER;
