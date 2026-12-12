CREATE TABLE profiles (
  account_id TEXT PRIMARY KEY NOT NULL,
  profile_id TEXT NOT NULL UNIQUE,
  credential_hash TEXT NOT NULL UNIQUE,
  revision INTEGER NOT NULL,
  body TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE command_journal (
  account_id TEXT NOT NULL REFERENCES profiles(account_id),
  revision INTEGER NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (account_id, revision)
);
--> statement-breakpoint
CREATE TABLE social (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  revision INTEGER NOT NULL,
  body TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE revision_guard (valid INTEGER CONSTRAINT expected_revision CHECK(valid = 1));
