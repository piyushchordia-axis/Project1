-- External Neon target only. This file is not run automatically.
-- Never run against the scaffolded DATABASE_URL.
BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS identities (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL, subject text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS identity_provider_subject ON identities(provider, subject);
CREATE TABLE IF NOT EXISTS entitlements (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  premium boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS purchase_events (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL, occurred_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS saved_players (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS parties (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL, data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS party_games (
  id text PRIMARY KEY, party_id text NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  game_id text NOT NULL, data jsonb NOT NULL, position integer NOT NULL
);
CREATE TABLE IF NOT EXISTS custom_packs (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS parties_owner ON parties(user_id);
CREATE INDEX IF NOT EXISTS saved_players_owner ON saved_players(user_id);
CREATE INDEX IF NOT EXISTS party_games_party ON party_games(party_id);
COMMIT;
