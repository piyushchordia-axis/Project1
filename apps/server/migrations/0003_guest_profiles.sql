-- External Neon only. Owner approval is required before applying this migration.
CREATE TABLE IF NOT EXISTS consents (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('adult', 'privacy', 'marketing')),
  value boolean NOT NULL,
  notice_version text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS guest_profiles (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS participant_links (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_id text NOT NULL
);
-- These contain private identity/consent data, never expose them through room/TV queries.
