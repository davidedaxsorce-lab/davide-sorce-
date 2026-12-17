CREATE TABLE player_market_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  club_id INTEGER REFERENCES clubs (id),
  age_years INTEGER CHECK (age_years IS NULL OR age_years BETWEEN 10 AND 100),
  transfer_value_raw TEXT,
  salary_raw TEXT,
  contract_expiry TEXT CHECK (
    contract_expiry IS NULL OR date(contract_expiry) IS contract_expiry
  ),
  source_file TEXT,
  captured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_market_snapshots_player_date
  ON player_market_snapshots (player_id, captured_at);
