import Database from "@tauri-apps/plugin-sql";

export interface PlayerRole {
  code: string;
  name: string;
  sort_order: number;
}

export interface PlayerListItem {
  id: number;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  primary_role: string | null;
  role_name: string | null;
}

export interface NewPlayer {
  first_name: string;
  last_name: string;
  birth_date: string | null;
  primary_role: string | null;
}

export interface ImportedPlayer {
  first_name: string;
  last_name: string;
  nationality: string | null;
  height_cm: number | null;
  age_years: number | null;
  club_name: string | null;
  transfer_value_raw: string | null;
  salary_raw: string | null;
  contract_expiry: string | null;
  source_file: string;
}

export interface ExistingPlayerName {
  first_name: string;
  last_name: string;
}

export async function openScoutingDatabase(): Promise<Database> {
  return Database.load("sqlite:scouting.db");
}

export async function getPlayerRoles(database: Database): Promise<PlayerRole[]> {
  return database.select<PlayerRole[]>(
    "SELECT code, name, sort_order FROM roles ORDER BY sort_order",
  );
}

export async function listPlayers(
  database: Database,
  search: string,
): Promise<PlayerListItem[]> {
  const term = search.trim();
  const query = `
    SELECT p.id, p.first_name, p.last_name, p.birth_date,
           p.primary_role, r.name AS role_name
    FROM players p
    LEFT JOIN roles r ON r.code = p.primary_role
    WHERE p.archived = 0
      AND (
        ? = ''
        OR p.first_name LIKE ?
        OR p.last_name LIKE ?
        OR (p.first_name || ' ' || p.last_name) LIKE ?
      )
    ORDER BY p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE
  `;
  const pattern = `%${term}%`;

  return database.select<PlayerListItem[]>(query, [
    term,
    pattern,
    pattern,
    pattern,
  ]);
}

export async function createPlayer(
  database: Database,
  player: NewPlayer,
): Promise<void> {
  const firstName = player.first_name.trim();
  const lastName = player.last_name.trim();

  if (!firstName || !lastName) {
    throw new Error("Inserisci nome e cognome del giocatore.");
  }

  await database.execute(
    `INSERT INTO players (first_name, last_name, birth_date, primary_role)
     VALUES (?, ?, ?, ?)`,
    [firstName, lastName, player.birth_date || null, player.primary_role || null],
  );
}

export async function getExistingPlayerNames(
  database: Database,
): Promise<ExistingPlayerName[]> {
  return database.select<ExistingPlayerName[]>(
    "SELECT first_name, last_name FROM players WHERE archived = 0",
  );
}

export async function importPlayerWithSnapshot(
  database: Database,
  player: ImportedPlayer,
): Promise<void> {
  const firstName = player.first_name.trim();
  const lastName = player.last_name.trim();
  if (!firstName || !lastName) {
    throw new Error("Nome e cognome sono obbligatori.");
  }

  let clubId: number | null = null;
  const clubName = player.club_name?.trim();
  if (clubName) {
    const existingClubs = await database.select<{ id: number }[]>(
      "SELECT id FROM clubs WHERE name = ? COLLATE NOCASE AND city IS NULL LIMIT 1",
      [clubName],
    );
    if (existingClubs.length > 0) {
      clubId = existingClubs[0].id;
    } else {
      const clubResult = await database.execute(
        "INSERT INTO clubs (name) VALUES (?)",
        [clubName],
      );
      if (!clubResult.lastInsertId) {
        throw new Error(`Non è stato possibile creare la società ${clubName}.`);
      }
      clubId = clubResult.lastInsertId;
    }
  }

  const playerResult = await database.execute(
    `INSERT INTO players (first_name, last_name, nationality, height_cm)
     VALUES (?, ?, ?, ?)`,
    [firstName, lastName, player.nationality, player.height_cm],
  );
  if (!playerResult.lastInsertId) {
    throw new Error("Il database non ha restituito l’identificativo del giocatore.");
  }

  await database.execute(
    `INSERT INTO player_market_snapshots
       (player_id, club_id, age_years, transfer_value_raw, salary_raw,
        contract_expiry, source_file)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      playerResult.lastInsertId,
      clubId,
      player.age_years,
      player.transfer_value_raw,
      player.salary_raw,
      player.contract_expiry,
      player.source_file,
    ],
  );
}
