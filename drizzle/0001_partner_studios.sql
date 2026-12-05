CREATE TABLE studio_partners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE studio_environments (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES studio_partners(id) ON DELETE CASCADE,
  draft TEXT NOT NULL,
  published TEXT,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX studio_partner_environments ON studio_environments(partner_id, updated_at);
--> statement-breakpoint
CREATE TABLE studio_teacher_invites (
  token_hash TEXT PRIMARY KEY,
  environment_id TEXT NOT NULL REFERENCES studio_environments(id) ON DELETE CASCADE,
  snapshot TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER
);
--> statement-breakpoint
CREATE INDEX studio_teacher_expiry ON studio_teacher_invites(expires_at);
--> statement-breakpoint
ALTER TABLE classroom_rooms ADD COLUMN partner_id TEXT REFERENCES studio_partners(id);
--> statement-breakpoint
ALTER TABLE classroom_rooms ADD COLUMN environment_id TEXT REFERENCES studio_environments(id);
--> statement-breakpoint
ALTER TABLE classroom_rooms ADD COLUMN environment_snapshot TEXT;
--> statement-breakpoint
ALTER TABLE classroom_members ADD COLUMN camera INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX studio_partner_rooms ON classroom_rooms(partner_id, code);
