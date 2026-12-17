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
