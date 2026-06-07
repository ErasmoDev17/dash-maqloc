CREATE TABLE IF NOT EXISTS meta_sync_logs (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'meta',
  mode TEXT NOT NULL CHECK (mode IN ('manual', 'scheduled')),
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  start_date TEXT,
  end_date TEXT,
  synced INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  raw_payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_meta_sync_logs_created_at
  ON meta_sync_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_meta_sync_logs_status_created_at
  ON meta_sync_logs (status, created_at DESC);
