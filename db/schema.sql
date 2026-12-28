-- Esquema relacional (SQLite) equivalente a src/domain/schema.ts.
-- La app es local-first y usa JSON + localStorage, pero `npm run export:sqlite`
-- vuelca el dataset a SQLite con este DDL para un backend futuro o para análisis.

CREATE TABLE IF NOT EXISTS shows (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  original_title   TEXT,
  studio           TEXT,
  source_material  TEXT,
  cutoff_date      TEXT NOT NULL,        -- fecha de corte del dataset
  cutoff_episode   INTEGER NOT NULL,
  dataset_status   TEXT NOT NULL CHECK (dataset_status IN ('complete','partial','placeholder')),
  dataset_notes    TEXT                  -- JSON array
);

CREATE TABLE IF NOT EXISTS canon_sources (
  id           TEXT PRIMARY KEY,
  show_id      TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  url          TEXT,
  kind         TEXT NOT NULL,
  accessed_at  TEXT,                     -- NULL = no consultada todavía
  notes        TEXT
);

CREATE TABLE IF NOT EXISTS arcs (
  id             TEXT PRIMARY KEY,
  show_id        TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  saga_id        TEXT,
  saga_title     TEXT,
  title          TEXT NOT NULL,
  sort_order     INTEGER NOT NULL,
  start_episode  INTEGER NOT NULL,
  end_episode    INTEGER NOT NULL,
  type           TEXT NOT NULL CHECK (type IN ('canon','filler','side_story')),
  synopsis       TEXT,
  verification   TEXT NOT NULL,
  image          TEXT,
  CHECK (end_episode >= start_episode)
);

CREATE TABLE IF NOT EXISTS episodes (
  id                 TEXT PRIMARY KEY,
  show_id            TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  arc_id             TEXT REFERENCES arcs(id),
  kind               TEXT NOT NULL CHECK (kind IN ('episode','special','movie')),
  number             INTEGER,
  code               TEXT,
  title              TEXT,
  air_date           TEXT,
  canon_status       TEXT NOT NULL CHECK (canon_status IN ('canon','mixed','filler','non_canon')),
  canon_reason_code  TEXT NOT NULL,
  canon_reason       TEXT NOT NULL,
  summary            TEXT,
  manga_chapters     TEXT,
  source_ids         TEXT NOT NULL,      -- JSON array de canon_sources.id
  verification       TEXT NOT NULL,
  confidence         TEXT NOT NULL,
  watch_links        TEXT NOT NULL,      -- JSON array {lang,type,res,url}
  equivalent         TEXT,               -- JSON {showId, episodes[]} o NULL
  image              TEXT,
  UNIQUE (show_id, kind, number)
);
CREATE INDEX IF NOT EXISTS idx_episodes_show_status ON episodes(show_id, canon_status);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id     TEXT NOT NULL DEFAULT 'local',
  episode_id  TEXT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  status      TEXT NOT NULL CHECK (status IN ('pending','in_progress','watched')),
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, episode_id)
);
