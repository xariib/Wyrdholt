CREATE TABLE social_chunks (
  stream TEXT NOT NULL CHECK (stream IN ('state', 'guilds')),
  position INTEGER NOT NULL CHECK (position >= 0),
  body TEXT NOT NULL,
  PRIMARY KEY (stream, position)
);
