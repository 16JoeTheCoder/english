-- Phase 3: admin band benchmark. Sample essays with the band they should get, and each model's answer.
CREATE TABLE IF NOT EXISTS bench_samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT, task TEXT NOT NULL, prompt_id TEXT NOT NULL, expected REAL NOT NULL,
  label TEXT, essay TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bench_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, sample_id INTEGER NOT NULL, route TEXT NOT NULL, expected REAL, band REAL, bands TEXT,
  ok INTEGER NOT NULL, ms INTEGER, raw TEXT, error TEXT, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS bench_runs_sample ON bench_runs (sample_id, id);
