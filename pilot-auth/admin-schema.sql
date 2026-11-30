CREATE TABLE IF NOT EXISTS account_activity (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  registered_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS login_events (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  signed_in_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS login_events_by_user ON login_events(user_id, id DESC);

CREATE TABLE IF NOT EXISTS session_presence (
  session_hash TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
  last_seen_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS session_presence_by_time ON session_presence(last_seen_at);
