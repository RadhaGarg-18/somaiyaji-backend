-- Somaiyaji Time & Activity — database schema

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',   -- 'admin' | 'manager' | 'member'
  team TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  client TEXT,
  is_billable INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS time_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  project_id TEXT REFERENCES projects(id),
  task_note TEXT,
  start_time TEXT NOT NULL,
  end_time TEXT,
  duration_seconds INTEGER,
  is_manual_edit INTEGER DEFAULT 0,
  edit_reason TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- One row per activity interval (default: 10 minutes) while a time_entry is running
CREATE TABLE IF NOT EXISTS activity_intervals (
  id TEXT PRIMARY KEY,
  time_entry_id TEXT NOT NULL REFERENCES time_entries(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  interval_start TEXT NOT NULL,
  interval_end TEXT NOT NULL,
  mouse_events INTEGER DEFAULT 0,
  keyboard_events INTEGER DEFAULT 0,
  activity_score INTEGER NOT NULL,        -- 0-100, derived from event counts vs. interval length
  idle_seconds INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS screenshots (
  id TEXT PRIMARY KEY,
  time_entry_id TEXT NOT NULL REFERENCES time_entries(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  captured_at TEXT NOT NULL,
  file_path TEXT NOT NULL,
  activity_score INTEGER,                  -- activity score of the interval this screenshot belongs to
  blurred INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS app_usage (
  id TEXT PRIMARY KEY,
  time_entry_id TEXT NOT NULL REFERENCES time_entries(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  app_name TEXT NOT NULL,
  window_title TEXT,
  url TEXT,
  category TEXT DEFAULT 'unclassified',    -- 'productive' | 'neutral' | 'unproductive' | 'unclassified'
  started_at TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS app_categories (
  app_name TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'neutral'
);

CREATE INDEX IF NOT EXISTS idx_time_entries_user ON time_entries(user_id, start_time);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_intervals(user_id, interval_start);
CREATE INDEX IF NOT EXISTS idx_appusage_user ON app_usage(user_id, started_at);
CREATE INDEX IF NOT EXISTS idx_screenshots_entry ON screenshots(time_entry_id);
