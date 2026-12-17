CREATE TABLE clubs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT,
    country TEXT DEFAULT 'Italia',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE(name, city)
);

CREATE TABLE competitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    country TEXT DEFAULT 'Italia',
    level TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE seasons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    start_date TEXT,
    end_date TEXT
);

CREATE TABLE player_career (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    club_id INTEGER NOT NULL REFERENCES clubs(id),
    competition_id INTEGER REFERENCES competitions(id),
    season_id INTEGER REFERENCES seasons(id),
    start_date TEXT,
    end_date TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX idx_career_player ON player_career(player_id);
CREATE INDEX idx_career_club ON player_career(club_id);

CREATE TABLE skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('tecnica', 'tattica', 'fisica', 'mentale', 'portiere')
    ),
    goalkeeper_only INTEGER NOT NULL DEFAULT 0 CHECK (goalkeeper_only IN (0, 1)),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

INSERT INTO skills (code, name, category, goalkeeper_only) VALUES
('TEC_CONTROLLO', 'Controllo palla', 'tecnica', 0),
('TEC_PASSAGGIO', 'Passaggio', 'tecnica', 0),
('TEC_DRIBBLING', 'Dribbling', 'tecnica', 0),
('TEC_TIRO', 'Tiro', 'tecnica', 0),
('TAT_POSIZIONAMENTO', 'Posizionamento', 'tattica', 0),
('TAT_LETTURA', 'Lettura del gioco', 'tattica', 0),
('TAT_DECISIONI', 'Capacità decisionale', 'tattica', 0),
('FIS_VELOCITA', 'Velocità', 'fisica', 0),
('FIS_RESISTENZA', 'Resistenza', 'fisica', 0),
('FIS_FORZA', 'Forza', 'fisica', 0),
('FIS_ESPLosivita', 'Esplosività', 'fisica', 0),
('MEN_CONCENTRAZIONE', 'Concentrazione', 'mentale', 0),
('MEN_PERSONALITA', 'Personalità', 'mentale', 0),
('MEN_AGGRESSIVITA', 'Aggressività', 'mentale', 0),
('POR_RIFLESSI', 'Riflessi', 'portiere', 1),
('POR_PRESA', 'Presa', 'portiere', 1),
('POR_TUFFO', 'Tuffo', 'portiere', 1),
('POR_POSIZIONE', 'Posizionamento', 'portiere', 1),
('POR_USCITE', 'Uscite', 'portiere', 1),
('POR_GIOCO_PIEDI', 'Gioco con i piedi', 'portiere', 1),
('POR_DIFESA_PORTA', 'Difesa della porta', 'portiere', 1);

CREATE TABLE observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    club_id INTEGER REFERENCES clubs(id),
    competition_id INTEGER REFERENCES competitions(id),
    season_id INTEGER REFERENCES seasons(id),
    overall_rating REAL CHECK (overall_rating BETWEEN 1 AND 10),
    potential_rating REAL CHECK (potential_rating BETWEEN 1 AND 10),
    technical_rating REAL CHECK (technical_rating BETWEEN 1 AND 10),
    tactical_rating REAL CHECK (tactical_rating BETWEEN 1 AND 10),
    physical_rating REAL CHECK (physical_rating BETWEEN 1 AND 10),
    mental_rating REAL CHECK (mental_rating BETWEEN 1 AND 10),
    comments TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX idx_observations_player ON observations(player_id, created_at);

CREATE TABLE observation_skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    observation_id INTEGER NOT NULL REFERENCES observations(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id),
    rating REAL NOT NULL CHECK (rating BETWEEN 1 AND 10),
    comment TEXT,
    UNIQUE(observation_id, skill_id)
);