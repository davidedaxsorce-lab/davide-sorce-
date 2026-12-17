ALTER TABLE players
  ADD COLUMN current_rating INTEGER CHECK (current_rating IS NULL OR current_rating BETWEEN 1 AND 5);

ALTER TABLE players
  ADD COLUMN prospect_rating INTEGER CHECK (prospect_rating IS NULL OR prospect_rating BETWEEN 1 AND 5);
