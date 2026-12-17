import { useMemo, useState } from "react";
import Database from "@tauri-apps/plugin-sql";
import {
  getExistingPlayerNames,
  importPlayerWithSnapshot,
  type ExistingPlayerName,
} from "../lib/database";
import {
  buildImportCandidates,
  emptyMapping,
  guessColumnMapping,
  importFields,
  normalizePlayerName,
  readPlayerImportFile,
  type ColumnMapping,
  type ImportCandidate,
  type ImportField,
  type ParsedImportFile,
} from "../lib/playerImport";
import "./PlayerImport.css";

interface PlayerImportProps {
  database: Database;
  onClose: () => void;
  onImported: (count: number) => void;
}

export default function PlayerImport({ database, onClose, onImported }: PlayerImportProps) {
  const [parsed, setParsed] = useState<ParsedImportFile | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping);
  const [existingPlayers, setExistingPlayers] = useState<ExistingPlayerName[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [rowErrors, setRowErrors] = useState<string[]>([]);
  const [includeOverrides, setIncludeOverrides] = useState<Record<number, boolean>>({});
  const [nameEdits, setNameEdits] = useState<Record<number, { first_name: string; last_name: string }>>({});
  const [fileInputKey, setFileInputKey] = useState(0);

  const candidates = useMemo(
    () => parsed ? buildImportCandidates(parsed.rows, mapping, fileName) : [],
    [parsed, mapping, fileName],
  );
  const duplicateRows = useMemo(() => {
    const names = new Set(existingPlayers.map((player) => normalizePlayerName(player.first_name, player.last_name)));
    const found = new Set<number>();
    for (const candidate of candidates) {
      const edited = nameEdits[candidate.rowNumber];
      const firstName = edited?.first_name ?? candidate.first_name;
      const lastName = edited?.last_name ?? candidate.last_name;
      const key = normalizePlayerName(firstName, lastName);
      if (names.has(key)) found.add(candidate.rowNumber);
      names.add(key);
    }
    return found;
  }, [candidates, existingPlayers, nameEdits]);

  function isIncluded(candidate: ImportCandidate): boolean {
    return includeOverrides[candidate.rowNumber] ?? !duplicateRows.has(candidate.rowNumber);
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoadingFile(true);
    setError("");
    setRowErrors([]);
    setImportedCount(0);
    setIncludeOverrides({});
    setNameEdits({});
    try {
      const fileData = await readPlayerImportFile(file);
      const existing = await getExistingPlayerNames(database);
      setFileName(file.name);
      setParsed(fileData);
      setMapping(guessColumnMapping(fileData.headers, fileData.rows));
      setExistingPlayers(existing);
    } catch (readError) {
      setParsed(null);
      setError(String(readError));
    } finally {
      setLoadingFile(false);
      setFileInputKey((value) => value + 1);
    }
  }

  function updateMapping(field: ImportField, value: string) {
    setMapping((current) => ({
      ...current,
      [field]: value === "" ? null : Number(value),
    }));
  }

  async function importSelected() {
    const selected = candidates.filter((candidate) => isIncluded(candidate));
    if (!selected.length) {
      setError("Seleziona almeno un giocatore da importare.");
      return;
    }

    setImporting(true);
    setError("");
    setRowErrors([]);
    let succeeded = 0;
    const failures: string[] = [];

    for (const candidate of selected) {
      const edited = nameEdits[candidate.rowNumber];
      try {
        await importPlayerWithSnapshot(database, {
          ...candidate,
          first_name: (edited?.first_name ?? candidate.first_name).trim(),
          last_name: (edited?.last_name ?? candidate.last_name).trim(),
        });
        succeeded += 1;
      } catch (importError) {
        failures.push(`Riga ${candidate.rowNumber}: ${String(importError)}`);
      }
    }

    setImportedCount(succeeded);
    setRowErrors(failures);
    setImporting(false);
    if (succeeded > 0) onImported(succeeded);
  }

  return (
    <div className="player-import-panel">
      <div className="player-import-heading">
        <div>
          <h4>Importazione multipla</h4>
          <p>Carica un CSV o un file Excel .xlsx, controlla l’anteprima e scegli quali profili importare.</p>
        </div>
        <button className="text-button" type="button" onClick={onClose} disabled={importing}>Chiudi</button>
      </div>

      <label className="import-file-picker">
        <span>{loadingFile ? "Lettura file..." : fileName || "Seleziona CSV o Excel (.xlsx)"}</span>
        <input
          key={fileInputKey}
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFileChange}
          disabled={loadingFile || importing}
        />
      </label>

      {error && <div className="players-message error">{error}</div>}
      {rowErrors.length > 0 && (
        <div className="players-message error">
          Importazione parziale: {importedCount} riusciti, {rowErrors.length} non importati. Verifica le righe segnalate prima di riprovare.
          <ul>{rowErrors.map((message) => <li key={message}>{message}</li>)}</ul>
        </div>
      )}

      {parsed && (
        <>
          <div className="import-mapping-grid">
            {importFields.map((field) => (
              <label key={field.key}>
                {field.label}
                <select
                  value={mapping[field.key] ?? ""}
                  onChange={(event) => updateMapping(field.key, event.target.value)}
                  disabled={importing}
                >
                  <option value="">Non importare</option>
                  {parsed.headers.map((header, index) => {
                    const sample = parsed.rows.slice(0, 3).map((row) => String(row[index] ?? "").trim()).filter(Boolean)[0];
                    return (
                      <option key={index} value={index}>
                        {header} — {sample || "nessun esempio"}
                      </option>
                    );
                  })}
                </select>
              </label>
            ))}
          </div>

          <div className="import-summary">
            <strong>{candidates.length} righe con un nome rilevato</strong>
            <span>{duplicateRows.size} possibili duplicati; sono esclusi inizialmente ma puoi includerli.</span>
          </div>

          <div className="import-preview-scroll">
            <table className="import-preview-table">
              <thead>
                <tr>
                  <th>Importa</th>
                  <th>Nome</th>
                  <th>Cognome</th>
                  <th>Nazionalità</th>
                  <th>Età</th>
                  <th>Altezza</th>
                  <th>Società / dati mercato</th>
                  <th>Controllo</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((candidate) => {
                  const edited = nameEdits[candidate.rowNumber];
                  const firstName = edited?.first_name ?? candidate.first_name;
                  const lastName = edited?.last_name ?? candidate.last_name;
                  const duplicate = duplicateRows.has(candidate.rowNumber);
                  return (
                    <tr key={candidate.rowNumber} className={duplicate ? "possible-duplicate" : ""}>
                      <td>
                        <input
                          type="checkbox"
                          checked={isIncluded(candidate)}
                          onChange={(event) => setIncludeOverrides({ ...includeOverrides, [candidate.rowNumber]: event.target.checked })}
                          disabled={importing}
                          aria-label={`Importa riga ${candidate.rowNumber}`}
                        />
                      </td>
                      <td><input value={firstName} onChange={(event) => setNameEdits({ ...nameEdits, [candidate.rowNumber]: { first_name: event.target.value, last_name: lastName } })} disabled={importing} /></td>
                      <td><input value={lastName} onChange={(event) => setNameEdits({ ...nameEdits, [candidate.rowNumber]: { first_name: firstName, last_name: event.target.value } })} disabled={importing} /></td>
                      <td>{candidate.nationality ?? "—"}</td>
                      <td>{candidate.age_years ?? "—"}</td>
                      <td>{candidate.height_cm ? `${candidate.height_cm} cm` : "—"}</td>
                      <td>
                        <strong>{candidate.club_name ?? "Società non indicata"}</strong>
                        <small>{[candidate.transfer_value_raw, candidate.salary_raw, candidate.contract_expiry].filter(Boolean).join(" · ") || "Dati mercato non presenti"}</small>
                      </td>
                      <td>{duplicate ? "Possibile duplicato" : "Nuovo"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="import-actions">
            <button className="secondary-button" type="button" onClick={onClose} disabled={importing}>Annulla</button>
            <button className="primary-button" type="button" onClick={importSelected} disabled={importing || candidates.length === 0}>
              {importing ? "Importazione in corso..." : `Importa ${candidates.filter(isIncluded).length} giocatori`}
            </button>
          </div>
        </>
      )}
      {importedCount > 0 && rowErrors.length === 0 && <div className="players-message success">Importazione completata: {importedCount} giocatori.</div>}
    </div>
  );
}
