CREATE TABLE IF NOT EXISTS classroom_rooms (
  code TEXT PRIMARY KEY,
  focus INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS classroom_members (
  id TEXT PRIMARY KEY,
  room TEXT NOT NULL REFERENCES classroom_rooms(code) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('guru', 'murid')),
  x REAL NOT NULL,
  y REAL NOT NULL,
  hand INTEGER NOT NULL DEFAULT 0,
  mic INTEGER NOT NULL DEFAULT 0,
  seen_at INTEGER NOT NULL,
  left_room INTEGER NOT NULL DEFAULT 0,
  first_message INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS classroom_presence ON classroom_members(room, left_room, seen_at);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS classroom_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL REFERENCES classroom_rooms(code) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  name TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('kelas','dekat')),
  text TEXT NOT NULL,
  recipients TEXT,
  sent_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS classroom_feed ON classroom_messages(room, id);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS classroom_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL REFERENCES classroom_rooms(code) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  data TEXT NOT NULL,
  sent_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS classroom_inbox ON classroom_signals(recipient, room, id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS classroom_signal_age ON classroom_signals(sent_at);
