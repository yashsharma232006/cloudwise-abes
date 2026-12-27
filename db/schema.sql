-- ABES Cloud Hackathon 2026 — Problem 2: CloudWise
-- PostgreSQL schema (compatible with Neon Free and Supabase Free)

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  workload JSONB NOT NULL,
  estimate JSONB NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'guest',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_created_at ON scenarios (created_at DESC);
