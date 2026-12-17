import readXlsxFile from "read-excel-file/browser";

export type ImportField = "full_name" | "age" | "nationality" | "club" | "height" | "transfer_value" | "salary" | "contract_expiry" | "role" | "preferred_foot";
export type ColumnMapping = Record<ImportField, number | null>;

export interface ParsedImportFile { headers: string[]; rows: unknown[][]; }
export interface ImportCandidate { rowNumber: number; first_name: string; last_name: string; nationality: string | null; height_cm: number | null; age_years: number | null; preferred_foot: string | null; club_name: string | null; transfer_value_raw: string | null; salary_raw: string | null; contract_expiry: string | null; primary_role: string | null; source_file: string; }

export const importFields: { key: ImportField; label: string }[] = [
  { key: "full_name", label: "Nome completo" },
  { key: "age", label: "Età (alla data del file)" },
  { key: "nationality", label: "Nazionalità" },
  { key: "club", label: "Società" },
  { key: "height", label: "Altezza" },
  { key: "transfer_value", label: "Stima trasferimento" },
  { key: "salary", label: "Stipendio" },
  { key: "contract_expiry", label: "Scadenza contratto" },
  { key: "role", label: "Ruolo principale" },
  { key: "preferred_foot", label: "Piede preferito" },
];

export const emptyMapping: ColumnMapping = { full_name: null, age: null, nationality: null, club: null, height: null, transfer_value: null, salary: null, contract_expiry: null, role: null, preferred_foot: null };

const roleAliases: Record<string, string> = {
  portiere: "POR", goalkeeper: "POR", por: "POR",
  difensore: "DC", "difensore centrale": "DC", defender: "DC", dc: "DC",
  "terzino destro": "TD", "terzino dx": "TD", td: "TD",
  "terzino sinistro": "TS", "terzino sx": "TS", ts: "TS",
  centrocampista: "CEN", mediano: "CEN", mezzala: "CEN", regista: "CEN", midfielder: "CEN", cen: "CEN", m: "CEN", cc: "CEN",
  trequartista: "TRQ", trq: "TRQ",
  "ala destra": "AD", "ala dx": "AD", ad: "AD",
  "ala sinistra": "AS", "ala sx": "AS", as: "AS",
  attaccante: "ATT", punta: "ATT", "seconda punta": "ATT", centravanti: "ATT", attacker: "ATT", att: "ATT", p: "ATT",
  "d(d)": "TD", "d(s)": "TS", "d(c)": "DC", "d(sc)": "DC", "d(cs)": "DC",
  "d/est(d)": "TD", "d/est(s)": "TS", "est(d)": "AD", "est(s)": "AS",
  "c(c)": "CEN", "c(d)": "CEN", "c(s)": "CEN",
  "t(c)": "TRQ", "t(d)": "AD", "t(s)": "AS", "a(c)": "ATT", "a(d)": "ATT", "a(s)": "ATT", "p(c)": "ATT",
};

export function normalizeRole(value: unknown): string | null {
  const normalized = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!normalized) return null;

  const roleCodes = ["POR", "DC", "TD", "TS", "CEN", "TRQ", "AD", "AS", "ATT"];
  if (roleCodes.includes(normalized.toUpperCase())) return normalized.toUpperCase();
  return roleAliases[normalized] ?? roleAliases[normalized.replace(/\s+/g, "")] ?? null;
}

export function normalizePreferredFoot(value: unknown): "destro" | "sinistro" | "ambidestro" | null {
  const normalized = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[._-]/g, " ")
    .replace(/\s+/g, " ");
  if (normalized.startsWith("solo ")) {
    const side = normalized.slice(5).trim();
    if (side === "destro" || side === "destra" || side === "dx" || side === "right") return "destro";
    if (side === "sinistro" || side === "sinistra" || side === "sx" || side === "left") return "sinistro";
  }
  if (["destro", "destra", "dx", "right", "right foot", "right footed", "r"].includes(normalized)) return "destro";
  if (["sinistro", "sinistra", "sx", "left", "left foot", "left footed", "l"].includes(normalized)) return "sinistro";
  if (["ambidestro", "ambidestra", "ambi", "ambidextrous", "both", "both feet"].includes(normalized)) return "ambidestro";
  return null;
}

function cellText(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const day = String(value.getDate()).padStart(2, "0");
    const month = String(value.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}/${value.getFullYear()}`;
  }
  return String(value ?? "").replace(/\u00a0/g, " ").trim();
}

function parseCsv(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, "");
  const firstLine = cleanText.split(/\r?\n/, 1)[0] ?? "";
  const separator = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < cleanText.length; index += 1) {
    const character = cleanText[index];
    if (character === '"') {
      if (quoted && cleanText[index + 1] === '"') { value += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === separator && !quoted) {
      row.push(value); value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && cleanText[index + 1] === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = []; value = "";
    } else value += character;
  }
  if (quoted) throw new Error("Il CSV contiene virgolette non bilanciate.");
  row.push(value);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  return rows;
}

export async function readPlayerImportFile(file: File): Promise<ParsedImportFile> {
  const extension = file.name.toLowerCase().split(".").pop();
  let table: unknown[][];
  if (extension === "csv") table = parseCsv(await file.text());
  else if (extension === "xlsx") {
    const sheets = await readXlsxFile(file);
    const firstSheet = sheets.find((sheet) => sheet.data.length > 0);
    if (!firstSheet) throw new Error("Il file Excel non contiene righe leggibili.");
    table = firstSheet.data;
  } else throw new Error("Formato non supportato. Seleziona un file .csv o .xlsx.");

  if (table.length < 2) throw new Error("Il file deve contenere intestazioni e almeno una riga dati.");
  const width = Math.max(...table.map((row) => row.length));
  const headers = Array.from({ length: width }, (_, index) => {
    const value = cellText(table[0][index]);
    return value || `Colonna ${index + 1}`;
  });
  const rows = table.slice(1).map((row) => Array.from({ length: width }, (_, index) => row[index] ?? ""));
  return { headers, rows };
}

function matches(field: ImportField, value: unknown): boolean {
  const text = cellText(value);
  if (!text) return false;
  switch (field) {
    case "full_name": return /\s/.test(text) && !/[€$]/.test(text) && !/^\d/.test(text);
    case "age": return /^\d{1,2}$/.test(text) && Number(text) >= 10 && Number(text) <= 100;
    case "nationality": return /^[A-Z]{3}$/.test(text);
    case "club": return !/^[\d.,]+$/.test(text) && !/[€$]/.test(text);
    case "height": return /^\d{2,3}\s*cm$/i.test(text);
    case "transfer_value": return /[€$]/.test(text) && !/p\s*\/\s*a/i.test(text);
    case "salary": return /[€$]/.test(text) && /p\s*\/\s*a|per\s+ann/i.test(text);
    case "contract_expiry": return /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(text) || /^\d{4}-\d{2}-\d{2}$/.test(text);
    case "role": return normalizeRole(text) !== null;
    case "preferred_foot": return normalizePreferredFoot(text) !== null;
  }
}

function headerMatches(field: ImportField, header: string): boolean {
  const value = header.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const aliases: Record<ImportField, string[]> = {
    full_name: ["nome", "giocatore", "player"], age: ["eta", "age"], nationality: ["nazione", "nazionalita", "nationality"],
    club: ["societa", "club", "squadra", "team"], height: ["altezza", "height"], transfer_value: ["costo trasferimento", "valore", "transfer", "value"],
    salary: ["stipendio", "salary", "wage"], contract_expiry: ["scadenza", "contract", "expiry"], role: ["ruolo", "role", "posizione"],
    preferred_foot: ["piede", "foot"],
  };
  return aliases[field].some((alias) => value.includes(alias));
}

export function guessColumnMapping(headers: string[], rows: unknown[][]): ColumnMapping {
  const mapping = { ...emptyMapping };

  // Shortlist CSV exports are shifted: the first value is an empty tracking column,
  // followed by name, age, nationality, club, preferred foot, height, transfer value,
  // salary, contract expiry and role.
  if (headers.length >= 11) {
    const sample = rows.slice(0, 20);
    const hasShortlistLayout = sample.filter((row) => {
      const name = cellText(row[1]);
      const age = cellText(row[2]);
      const nationality = cellText(row[3]);
      const foot = normalizePreferredFoot(row[5]);
      const height = /^\d{2,3}\s*cm$/i.test(cellText(row[6]));
      const expiry = parseExpiry(row[9]);
      const role = normalizeRole(row[10]);
      return name.split(/\s+/).length >= 2
        && /^\d{1,2}$/.test(age)
        && /^[A-Z]{3}$/i.test(nationality)
        && foot !== null
        && height
        && expiry !== null
        && role !== null;
    }).length >= Math.min(3, sample.length);

    if (hasShortlistLayout) {
      mapping.full_name = 1;
      mapping.age = 2;
      mapping.nationality = 3;
      mapping.club = 4;
      mapping.preferred_foot = 5;
      mapping.height = 6;
      mapping.transfer_value = 7;
      mapping.salary = 8;
      mapping.contract_expiry = 9;
      mapping.role = 10;
      return mapping;
    }
  }

  const used = new Set<number>();
  const fields: ImportField[] = ["full_name", "age", "nationality", "height", "transfer_value", "salary", "contract_expiry", "role", "preferred_foot", "club"];
  for (const field of fields) {
    const scores = headers.map((header, index) => {
      if (used.has(index)) return -1;
      if (field === "club" && !headerMatches(field, header)) return -1;
      const sample = rows.slice(0, 20).map((row) => row[index]).filter((item) => cellText(item));
      if (!sample.length) return -1;
      const coverage = sample.filter((item) => matches(field, item)).length / sample.length;
      const headerBonus = headerMatches(field, header) && coverage > 0.5 ? 2 : 0;
      const nameBonus = field === "full_name"
        ? sample.reduce<number>((score, item) => score + Math.min(cellText(item).split(/\s+/).length, 4), 0) / sample.length
        : 0;
      return coverage * 10 + headerBonus + nameBonus;
    });
    const bestScore = Math.max(...scores);
    if (bestScore > 4) {
      const index = scores.indexOf(bestScore);
      mapping[field] = index;
      used.add(index);
    }
  }
  return mapping;
}

function parseExpiry(value: unknown): string | null {
  const text = cellText(value);
  if (!text) return null;
  const iso = text.match(/^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})$/);
  const local = text.match(/^([0-9]{1,2})[/-]([0-9]{1,2})[/-]([0-9]{4})$/);
  const year = iso ? Number(iso[1]) : local ? Number(local[3]) : 0;
  const month = iso ? Number(iso[2]) : local ? Number(local[2]) : 0;
  const day = iso ? Number(iso[3]) : local ? Number(local[1]) : 0;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function buildImportCandidates(rows: unknown[][], mapping: ColumnMapping, sourceFile: string): ImportCandidate[] {
  return rows.flatMap((row, index) => {
    const fullName = cellText(mapping.full_name === null ? "" : row[mapping.full_name]);
    if (!fullName) return [];
    const nameParts = fullName.split(/\s+/);
    const firstName = nameParts.shift() ?? "";
    const get = (field: ImportField) => mapping[field] === null ? "" : cellText(row[mapping[field] as number]);
    const ageValue = Number.parseInt(get("age"), 10);
    const heightValue = Number.parseInt(get("height").match(/\d{2,3}/)?.[0] ?? "", 10);
    const nationality = get("nationality").toUpperCase();
    return [{
      rowNumber: index + 2, first_name: firstName, last_name: nameParts.join(" "),
      nationality: /^[A-Z]{3}$/.test(nationality) ? nationality : null,
      height_cm: Number.isInteger(heightValue) && heightValue >= 100 && heightValue <= 230 ? heightValue : null,
      age_years: Number.isInteger(ageValue) && ageValue >= 10 && ageValue <= 100 ? ageValue : null,
      preferred_foot: normalizePreferredFoot(get("preferred_foot")),
      club_name: get("club") || null, transfer_value_raw: get("transfer_value") || null,
      salary_raw: get("salary") || null,
      contract_expiry: parseExpiry(mapping.contract_expiry === null ? "" : row[mapping.contract_expiry]),
      primary_role: normalizeRole(get("role")), source_file: sourceFile,
    }];
  });
}

export function normalizePlayerName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
