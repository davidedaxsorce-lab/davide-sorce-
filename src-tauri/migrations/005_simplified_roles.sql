INSERT OR IGNORE INTO roles (code, name, sort_order) VALUES
  ('POR', 'Portiere', 1),
  ('DC', 'Difensore centrale', 2),
  ('TD', 'Terzino destro', 3),
  ('TS', 'Terzino sinistro', 4),
  ('CEN', 'Centrocampista', 5),
  ('TRQ', 'Trequartista', 6),
  ('AD', 'Ala destra', 7),
  ('AS', 'Ala sinistra', 8),
  ('ATT', 'Attaccante', 9);

UPDATE players SET primary_role = 'CEN' WHERE primary_role IN ('MED', 'REG', 'MEZ');
UPDATE players SET primary_role = 'ATT' WHERE primary_role IN ('PC', 'SP');

INSERT OR IGNORE INTO player_secondary_roles (player_id, role_code)
SELECT player_id, 'CEN' FROM player_secondary_roles WHERE role_code IN ('MED', 'REG', 'MEZ');
INSERT OR IGNORE INTO player_secondary_roles (player_id, role_code)
SELECT player_id, 'ATT' FROM player_secondary_roles WHERE role_code IN ('PC', 'SP');
DELETE FROM player_secondary_roles
WHERE role_code IN ('MED', 'REG', 'MEZ', 'PC', 'SP');

DELETE FROM roles
WHERE code NOT IN ('POR', 'DC', 'TD', 'TS', 'CEN', 'TRQ', 'AD', 'AS', 'ATT');
