CREATE TABLE IF NOT EXISTS prompts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  model TEXT NOT NULL,
  type TEXT NOT NULL,
  is_jailbreak INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  author TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prompts_filter ON prompts (approved, is_jailbreak, model, type, created_at DESC);
