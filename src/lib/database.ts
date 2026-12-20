import { invoke } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";
import { parseEuroAmountRange } from "./marketValues";

export interface PlayerRole { code: string; name: string; sort_order: number; }
export interface PlayerFilters { role: string; nationality: string; club: string; ageMin: number | null; ageMax: number | null; heightMin: number | null; heightMax: number | null; salaryMin: number | null; salaryMax: number | null; transferMin: number | null; transferMax: number | null; contractFrom: string; contractTo: string; }
export interface PlayerListItem { id: number; first_name: string; last_name: string; birth_date: string | null; primary_role: string | null; role_name: string | null; nationality: string | null; height_cm: number | null; age_years: number | null; club_name: string | null; transfer_value_raw: string | null; salary_raw: string | null; contract_expiry: string | null; current_rating: number | null; prospect_rating: number | null; }
export interface PlayerProfile { id: number; first_name: string; last_name: string; birth_date: string | null; birth_place: string | null; nationality: string | null; second_nationality: string | null; height_cm: number | null; weight_kg: number | null; preferred_foot: string | null; primary_role: string | null; role_name: string | null; agent: string | null; notes: string | null; current_rating: number | null; prospect_rating: number | null; age_years: number | null; club_name: string | null; transfer_value_raw: string | null; salary_raw: string | null; contract_expiry: string | null; snapshot_date: string | null; source_file: string | null; secondary_roles: string[]; }
export interface EditablePlayerProfile { id: number; first_name: string; last_name: string; birth_date: string | null; birth_place: string | null; nationality: string | null; second_nationality: string | null; height_cm: number | null; weight_kg: number | null; preferred_foot: string | null; primary_role: string | null; agent: string | null; notes: string | null; current_rating: number | null; prospect_rating: number | null; club_name: string | null; age_years: number | null; transfer_value_raw: string | null; salary_raw: string | null; contract_expiry: string | null; source_file: string | null; }
export interface NewPlayer { first_name: string; last_name: string; birth_date: string | null; primary_role: string | null; }
export interface ImportedPlayer { first_name: string; last_name: string; nationality: string | null; height_cm: number | null; age_years: number | null; preferred_foot: string | null; club_name: string | null; transfer_value_raw: string | null; salary_raw: string | null; contract_expiry: string | null; primary_role: string | null; source_file: string; }
export interface ExistingPlayerName { id: number; first_name: string; last_name: string; primary_role: string | null; }
export interface PlayerMediaItem { id: number; player_id: number; file_name: string; relative_path: string; mime_type: string; created_at: string; }

export const emptyPlayerFilters: PlayerFilters = { role: "", nationality: "", club: "", ageMin: null, ageMax: null, heightMin: null, heightMax: null, salaryMin: null, salaryMax: null, transferMin: null, transferMax: null, contractFrom: "", contractTo: "" };
function nullableNumber(value: number | null): number | null { return value !== null && Number.isFinite(value) ? value : null; }

async function normalizeMarketSnapshots(database: Database): Promise<void> {
  const snapshots = await database.select<{ id: number; transfer_value_raw: string | null; salary_raw: string | null }[]>("SELECT id, transfer_value_raw, salary_raw FROM player_market_snapshots WHERE values_normalized = 0");
  for (const snapshot of snapshots) { const transfer = parseEuroAmountRange(snapshot.transfer_value_raw); const salary = parseEuroAmountRange(snapshot.salary_raw); await database.execute("UPDATE player_market_snapshots SET transfer_value_min_eur = ?, transfer_value_max_eur = ?, salary_min_eur = ?, salary_max_eur = ?, values_normalized = 1 WHERE id = ? AND values_normalized = 0", [transfer.min, transfer.max, salary.min, salary.max, snapshot.id]); }
}

export async function openScoutingDatabase(): Promise<Database> { return Database.load("sqlite:scouting.db"); }
export async function getPlayerRoles(database: Database): Promise<PlayerRole[]> { return database.select<PlayerRole[]>("SELECT code, name, sort_order FROM roles ORDER BY sort_order"); }

export async function listPlayers(database: Database, search: string, filters: PlayerFilters): Promise<PlayerListItem[]> {
  await normalizeMarketSnapshots(database); const term = search.trim(); const pattern = `%${term}%`; const nationalityPattern = `%${filters.nationality.trim()}%`; const clubPattern = `%${filters.club.trim()}%`;
  const query = `SELECT p.id, p.first_name, p.last_name, p.birth_date, p.primary_role, r.name AS role_name, p.nationality, p.height_cm, s.age_years, c.name AS club_name, s.transfer_value_raw, s.salary_raw, s.contract_expiry, p.current_rating, p.prospect_rating FROM players p LEFT JOIN roles r ON r.code = p.primary_role LEFT JOIN player_market_snapshots s ON s.id = (SELECT latest.id FROM player_market_snapshots latest WHERE latest.player_id = p.id ORDER BY latest.captured_at DESC, latest.id DESC LIMIT 1) LEFT JOIN clubs c ON c.id = s.club_id WHERE p.archived = 0 AND (? = '' OR p.first_name LIKE ? OR p.last_name LIKE ? OR (p.first_name || ' ' || p.last_name) LIKE ?) AND (? = '' OR p.primary_role = ?) AND (? = '' OR p.nationality LIKE ?) AND (? = '' OR c.name LIKE ?) AND (? IS NULL OR s.age_years >= ?) AND (? IS NULL OR s.age_years <= ?) AND (? IS NULL OR p.height_cm >= ?) AND (? IS NULL OR p.height_cm <= ?) AND (? IS NULL OR COALESCE(s.salary_max_eur, s.salary_min_eur) >= ?) AND (? IS NULL OR COALESCE(s.salary_min_eur, s.salary_max_eur) <= ?) AND (? IS NULL OR COALESCE(s.transfer_value_max_eur, s.transfer_value_min_eur) >= ?) AND (? IS NULL OR COALESCE(s.transfer_value_min_eur, s.transfer_value_max_eur) <= ?) AND (? = '' OR s.contract_expiry >= ?) AND (? = '' OR s.contract_expiry <= ?) ORDER BY p.current_rating IS NULL, p.current_rating DESC, p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE`;
  return database.select<PlayerListItem[]>(query, [term, pattern, pattern, pattern, filters.role, filters.role, filters.nationality.trim(), nationalityPattern, filters.club.trim(), clubPattern, nullableNumber(filters.ageMin), nullableNumber(filters.ageMin), nullableNumber(filters.ageMax), nullableNumber(filters.ageMax), nullableNumber(filters.heightMin), nullableNumber(filters.heightMin), nullableNumber(filters.heightMax), nullableNumber(filters.heightMax), nullableNumber(filters.salaryMin), nullableNumber(filters.salaryMin), nullableNumber(filters.salaryMax), nullableNumber(filters.salaryMax), nullableNumber(filters.transferMin), nullableNumber(filters.transferMin), nullableNumber(filters.transferMax), nullableNumber(filters.transferMax), filters.contractFrom, filters.contractFrom, filters.contractTo, filters.contractTo]);
}

export async function getPlayerProfile(database: Database, playerId: number): Promise<PlayerProfile | null> {
  await normalizeMarketSnapshots(database); const results = await database.select<Omit<PlayerProfile, "secondary_roles">[]>(`SELECT p.id, p.first_name, p.last_name, p.birth_date, p.birth_place, p.nationality, p.second_nationality, p.height_cm, p.weight_kg, p.preferred_foot, p.primary_role, r.name AS role_name, p.agent, p.notes, p.current_rating, p.prospect_rating, s.age_years, c.name AS club_name, s.transfer_value_raw, s.salary_raw, s.contract_expiry, s.captured_at AS snapshot_date, s.source_file FROM players p LEFT JOIN roles r ON r.code = p.primary_role LEFT JOIN player_market_snapshots s ON s.id = (SELECT latest.id FROM player_market_snapshots latest WHERE latest.player_id = p.id ORDER BY latest.captured_at DESC, latest.id DESC LIMIT 1) LEFT JOIN clubs c ON c.id = s.club_id WHERE p.id = ? AND p.archived = 0`, [playerId]); const profile = results[0]; if (!profile) return null; const roles = await database.select<{ name: string }[]>("SELECT r.name FROM player_secondary_roles psr JOIN roles r ON r.code = psr.role_code WHERE psr.player_id = ? ORDER BY r.sort_order", [playerId]); return { ...profile, secondary_roles: roles.map((role) => role.name) };
}

export async function updatePlayerProfile(database: Database, profile: EditablePlayerProfile): Promise<void> {
  await database.execute(`UPDATE players SET first_name = ?, last_name = ?, birth_date = ?, birth_place = ?, nationality = ?, second_nationality = ?, height_cm = ?, weight_kg = ?, preferred_foot = ?, primary_role = ?, agent = ?, notes = ?, current_rating = ?, prospect_rating = ? WHERE id = ?`, [profile.first_name.trim(), profile.last_name.trim(), profile.birth_date, profile.birth_place, profile.nationality, profile.second_nationality, profile.height_cm, profile.weight_kg, profile.preferred_foot, profile.primary_role, profile.agent, profile.notes, profile.current_rating, profile.prospect_rating, profile.id]);
  let clubId: number | null = null; const clubName = profile.club_name?.trim();
  if (clubName) { const existingClubs = await database.select<{ id: number }[]>("SELECT id FROM clubs WHERE name = ? COLLATE NOCASE LIMIT 1", [clubName]); if (existingClubs.length) clubId = existingClubs[0].id; else { const result = await database.execute("INSERT INTO clubs (name) VALUES (?)", [clubName]); clubId = result.lastInsertId ?? null; } }
  const transfer = parseEuroAmountRange(profile.transfer_value_raw); const salary = parseEuroAmountRange(profile.salary_raw); const snapshots = await database.select<{ id: number }[]>("SELECT id FROM player_market_snapshots WHERE player_id = ? ORDER BY captured_at DESC, id DESC LIMIT 1", [profile.id]);
  if (snapshots.length) await database.execute("UPDATE player_market_snapshots SET club_id = ?, age_years = ?, transfer_value_raw = ?, salary_raw = ?, contract_expiry = ?, source_file = ?, transfer_value_min_eur = ?, transfer_value_max_eur = ?, salary_min_eur = ?, salary_max_eur = ?, values_normalized = 1 WHERE id = ?", [clubId, profile.age_years, profile.transfer_value_raw, profile.salary_raw, profile.contract_expiry, profile.source_file, transfer.min, transfer.max, salary.min, salary.max, snapshots[0].id]);
  else await database.execute("INSERT INTO player_market_snapshots (player_id, club_id, age_years, transfer_value_raw, salary_raw, contract_expiry, source_file, transfer_value_min_eur, transfer_value_max_eur, salary_min_eur, salary_max_eur, values_normalized) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)", [profile.id, clubId, profile.age_years, profile.transfer_value_raw, profile.salary_raw, profile.contract_expiry, profile.source_file, transfer.min, transfer.max, salary.min, salary.max]);
}

export async function archivePlayer(database: Database, playerId: number): Promise<void> { await database.execute("UPDATE players SET archived = 1 WHERE id = ?", [playerId]); }

export async function deleteAllPlayers(database: Database): Promise<number> {
  const foreignKeys = await database.select<{ foreign_keys: number }[]>("PRAGMA foreign_keys");
  if (foreignKeys[0]?.foreign_keys !== 1) throw new Error("Le eliminazioni a cascata del database non sono attive; nessun giocatore è stato eliminato.");
  const media = await database.select<{ relative_path: string }[]>("SELECT relative_path FROM player_media");
  for (const item of media) await invoke("remove_player_media_file", { relativePath: item.relative_path });
  const result = await database.execute("DELETE FROM players");
  return result.rowsAffected;
}

export async function listPlayerMedia(database: Database, playerId: number): Promise<PlayerMediaItem[]> {
  return database.select<PlayerMediaItem[]>(
    "SELECT id, player_id, file_name, relative_path, mime_type, created_at FROM player_media WHERE player_id = ? ORDER BY created_at, id",
    [playerId],
  );
}

export async function addPlayerMedia(database: Database, playerId: number, fileName: string, relativePath: string, mimeType: string): Promise<void> {
  await database.execute(
    "INSERT INTO player_media (player_id, file_name, relative_path, mime_type) VALUES (?, ?, ?, ?)",
    [playerId, fileName, relativePath, mimeType],
  );
}

export async function removePlayerMedia(database: Database, mediaId: number): Promise<void> {
  await database.execute("DELETE FROM player_media WHERE id = ?", [mediaId]);
}

export async function updateExistingPlayerRole(database: Database, playerId: number, roleCode: string): Promise<void> {
  const roles = await database.select<{ code: string }[]>("SELECT code FROM roles WHERE code = ?", [roleCode]);
  if (!roles.length) throw new Error(`Ruolo non valido: ${roleCode}`);
  const result = await database.execute("UPDATE players SET primary_role = ? WHERE id = ? AND archived = 0", [roleCode, playerId]);
  if (result.rowsAffected === 0) throw new Error("Il giocatore non esiste più o è archiviato.");
}

export async function createPlayer(database: Database, player: NewPlayer): Promise<void> { const firstName = player.first_name.trim(); const lastName = player.last_name.trim(); if (!firstName || !lastName) throw new Error("Inserisci nome e cognome del giocatore."); await database.execute("INSERT INTO players (first_name, last_name, birth_date, primary_role) VALUES (?, ?, ?, ?)", [firstName, lastName, player.birth_date || null, player.primary_role || null]); }
export async function getExistingPlayerNames(database: Database): Promise<ExistingPlayerName[]> { return database.select<ExistingPlayerName[]>("SELECT id, first_name, last_name, primary_role FROM players WHERE archived = 0"); }

export async function importPlayerWithSnapshot(database: Database, player: ImportedPlayer): Promise<void> {
  const firstName = player.first_name.trim(); const lastName = player.last_name.trim(); if (!firstName || !lastName) throw new Error("Nome e cognome sono obbligatori.");
  let clubId: number | null = null; const clubName = player.club_name?.trim();
  if (clubName) { const existingClubs = await database.select<{ id: number }[]>("SELECT id FROM clubs WHERE name = ? COLLATE NOCASE AND city IS NULL LIMIT 1", [clubName]); if (existingClubs.length) clubId = existingClubs[0].id; else { const clubResult = await database.execute("INSERT INTO clubs (name) VALUES (?)", [clubName]); clubId = clubResult.lastInsertId ?? null; } }
  const transfer = parseEuroAmountRange(player.transfer_value_raw); const salary = parseEuroAmountRange(player.salary_raw);
  const playerResult = await database.execute("INSERT INTO players (first_name, last_name, nationality, height_cm, preferred_foot, primary_role) VALUES (?, ?, ?, ?, ?, ?)", [firstName, lastName, player.nationality, player.height_cm, player.preferred_foot, player.primary_role]);
  if (!playerResult.lastInsertId) throw new Error("Il database non ha restituito l’identificativo del giocatore.");
  await database.execute("INSERT INTO player_market_snapshots (player_id, club_id, age_years, transfer_value_raw, salary_raw, contract_expiry, source_file, transfer_value_min_eur, transfer_value_max_eur, salary_min_eur, salary_max_eur, values_normalized) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)", [playerResult.lastInsertId, clubId, player.age_years, player.transfer_value_raw, player.salary_raw, player.contract_expiry, player.source_file, transfer.min, transfer.max, salary.min, salary.max]);
}
