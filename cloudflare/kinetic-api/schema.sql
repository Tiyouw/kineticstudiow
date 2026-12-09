-- Kinetic CMS (replaces Sanity). One row per document; `data` is the published JSON (NULL = never published),
-- `draft` the unpublished edit (NULL = none). Same model as Sanity's documents and drafts.* copies.
CREATE TABLE IF NOT EXISTS docs (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  data TEXT,
  draft TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS docs_type ON docs(type);

-- Images: the original is kept at img/<id>/orig.<ext>; WebP sizes at img/<id>/w<N>.webp (N in sizes).
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  ext TEXT NOT NULL,
  mime TEXT NOT NULL,
  w INTEGER NOT NULL,
  h INTEGER NOT NULL,
  bytes INTEGER NOT NULL,
  sizes TEXT NOT NULL,          -- JSON array of the WebP widths made, e.g. [480,960,1600]
  source TEXT,                  -- e.g. the Sanity asset id it came from
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,      -- pbkdf2-sha256$iterations$salt$hash
  totp TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,          -- sha256 of the cookie value
  email TEXT NOT NULL,
  csrf TEXT NOT NULL,
  expires TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_fails (
  key TEXT PRIMARY KEY,         -- the email or the client IP
  n INTEGER NOT NULL,
  until TEXT
);
