ALTER TABLE player_market_snapshots
  ADD COLUMN transfer_value_min_eur INTEGER CHECK (transfer_value_min_eur IS NULL OR transfer_value_min_eur >= 0);

ALTER TABLE player_market_snapshots
  ADD COLUMN transfer_value_max_eur INTEGER CHECK (transfer_value_max_eur IS NULL OR transfer_value_max_eur >= 0);

ALTER TABLE player_market_snapshots
  ADD COLUMN salary_min_eur INTEGER CHECK (salary_min_eur IS NULL OR salary_min_eur >= 0);

ALTER TABLE player_market_snapshots
  ADD COLUMN salary_max_eur INTEGER CHECK (salary_max_eur IS NULL OR salary_max_eur >= 0);

ALTER TABLE player_market_snapshots
  ADD COLUMN values_normalized INTEGER NOT NULL DEFAULT 0 CHECK (values_normalized IN (0, 1));

CREATE INDEX idx_market_snapshots_filters
  ON player_market_snapshots (age_years, contract_expiry, captured_at);
