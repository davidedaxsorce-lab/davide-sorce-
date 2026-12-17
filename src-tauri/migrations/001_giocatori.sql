CREATE TABLE roles (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL
);

INSERT INTO roles (code, name, sort_order) VALUES
  ('POR', 'Portiere', 1),
  ('DC', 'Difensore centrale', 2),
  ('TD', 'Terzino destro', 3),
  ('TS', 'Terzino sinistro', 4),
  ('MED', 'Mediano', 5),
  ('REG', 'Regista', 6),
  ('MEZ', 'Mezzala', 7),
  ('TRQ', 'Trequartista', 8),
  ('AD', 'Ala destra', 9),
  ('AS', 'Ala sinistra', 10),
  ('SP', 'Seconda punta', 11),
  ('PC', 'Centravanti', 12);

CREATE TABLE players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  birth_date TEXT CHECK (birth_date IS NULL OR date(birth_date) IS birth_date),
  birth_place TEXT,
  nationality TEXT,
  second_nationality TEXT,
  height_cm INTEGER CHECK (height_cm BETWEEN 100 AND 230),
  weight_kg INTEGER CHECK (weight_kg BETWEEN 30 AND 150),
  preferred_foot TEXT CHECK (preferred_foot IN ('destro', 'sinistro', 'ambidestro')),
  primary_role TEXT REFERENCES roles (code),
  agent TEXT,
  notes TEXT,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE player_secondary_roles (
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  role_code TEXT NOT NULL REFERENCES roles (code),
  PRIMARY KEY (player_id, role_code)
);

CREATE INDEX idx_players_name ON players (last_name, first_name);
CREATE INDEX idx_players_role ON players (primary_role);
CREATE INDEX idx_players_birth ON players (birth_date);

CREATE TRIGGER trg_players_updated_at
AFTER UPDATE ON players
WHEN NEW.updated_at IS OLD.updated_at
BEGIN
  UPDATE players SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;