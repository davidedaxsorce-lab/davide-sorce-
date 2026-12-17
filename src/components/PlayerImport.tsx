import { useMemo, useState, type ChangeEvent } from "react";
import Database from "@tauri-apps/plugin-sql";
import { getExistingPlayerNames, importPlayerWithSnapshot, updateExistingPlayerRole, type ExistingPlayerName } from "../lib/database";
import { buildImportCandidates, emptyMapping, guessColumnMapping, importFields, normalizePlayerName, readPlayerImportFile, type ColumnMapping, type ImportCandidate, type ImportField, type ParsedImportFile } from "../lib/playerImport";
import "./PlayerImport.css";

interface PlayerImportProps { database: Database; onClose: () => void; onImported: (count: number, complete: boolean) => void; }
type DuplicateAction = "skip" | "update_role" | "create";
const roleOptions = [["POR", "Portiere"], ["DC", "Difensore centrale"], ["TD", "Terzino destro"], ["TS", "Terzino sinistro"], ["CEN", "Centrocampista"], ["TRQ", "Trequartista"], ["AD", "Ala destra"], ["AS", "Ala sinistra"], ["ATT", "Attaccante"]] as const;

export default function PlayerImport({ database, onClose, onImported }: PlayerImportProps) {
  const [parsed, setParsed] = useState<ParsedImportFile | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping);
  const [existingPlayers, setExistingPlayers] = useState<ExistingPlayerName[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [importing, setImporting] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const [rowErrors, setRowErrors] = useState<string[]>([]);
  const [includeOverrides, setIncludeOverrides] = useState<Record<number, boolean>>({});
  const [nameEdits, setNameEdits] = useState<Record<number, { first_name: string; last_name: string }>>({});
  const [roleEdits, setRoleEdits] = useState<Record<number, string>>({});
  const [duplicateActions, setDuplicateActions] = useState<Record<number, DuplicateAction>>({});
  const [fileInputKey, setFileInputKey] = useState(0);

  const candidates = useMemo(() => parsed ? buildImportCandidates(parsed.rows, mapping, fileName) : [], [parsed, mapping, fileName]);
  const existingByName = useMemo(() => {
    const result = new Map<string, ExistingPlayerName[]>();
    for (const player of existingPlayers) {
      const key = normalizePlayerName(player.first_name, player.last_name);
      result.set(key, [...(result.get(key) ?? []), player]);
    }
    return result;
  }, [existingPlayers]);
  const duplicateRows = useMemo(() => {
    const names = new Set(existingPlayers.map((player) => normalizePlayerName(player.first_name, player.last_name)));
    const found = new Set<number>();
    for (const candidate of candidates) {
      const edited = nameEdits[candidate.rowNumber];
      const key = normalizePlayerName(edited?.first_name ?? candidate.first_name, edited?.last_name ?? candidate.last_name);
      if (names.has(key)) found.add(candidate.rowNumber);
      names.add(key);
    }
    return found;
  }, [candidates, existingPlayers, nameEdits]);

  function editedName(candidate: ImportCandidate) {
    const edited = nameEdits[candidate.rowNumber];
    return { firstName: edited?.first_name ?? candidate.first_name, lastName: edited?.last_name ?? candidate.last_name };
  }

  function matchedExistingPlayer(candidate: ImportCandidate): ExistingPlayerName | null {
    const { firstName, lastName } = editedName(candidate);
    const matches = existingByName.get(normalizePlayerName(firstName, lastName)) ?? [];
    return matches.length === 1 ? matches[0] : null;
  }

  function selectedRole(candidate: ImportCandidate): string | null {
    const role = roleEdits[candidate.rowNumber] ?? candidate.primary_role;
    return role || null;
  }

  function actionFor(candidate: ImportCandidate): DuplicateAction {
    if (!duplicateRows.has(candidate.rowNumber)) return includeOverrides[candidate.rowNumber] === false ? "skip" : "create";
    return duplicateActions[candidate.rowNumber] ?? "skip";
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoadingFile(true); setError(""); setRowErrors([]); setProcessedCount(0);
    setIncludeOverrides({}); setNameEdits({}); setRoleEdits({}); setDuplicateActions({});
    try {
      const fileData = await readPlayerImportFile(file);
      const existing = await getExistingPlayerNames(database);
      setFileName(file.name); setParsed(fileData); setMapping(guessColumnMapping(fileData.headers, fileData.rows)); setExistingPlayers(existing);
    } catch (readError) { setParsed(null); setError(String(readError)); }
    finally { setLoadingFile(false); setFileInputKey((value) => value + 1); }
  }

  function updateMapping(field: ImportField, value: string) {
    setMapping((current) => ({ ...current, [field]: value === "" ? null : Number(value) }));
  }

  async function applyImport() {
    const actions = candidates.map((candidate) => ({ candidate, action: actionFor(candidate) })).filter(({ candidate, action }) => {
      if (action === "skip") return false;
      if (action === "update_role") return Boolean(matchedExistingPlayer(candidate) && selectedRole(candidate));
      const { firstName, lastName } = editedName(candidate);
      return Boolean(firstName.trim() && lastName.trim());
    });
    if (!actions.length) { setError("Seleziona almeno un giocatore o aggiornamento valido da applicare."); return; }

    setImporting(true); setError(""); setRowErrors([]);
    let completed = 0;
    const failures: string[] = [];
    for (const { candidate, action } of actions) {
      try {
        if (action === "update_role") {
          const existing = matchedExistingPlayer(candidate);
          const role = selectedRole(candidate);
          if (!existing || !role) throw new Error("Non è stato possibile identificare il giocatore o il ruolo da aggiornare.");
          await updateExistingPlayerRole(database, existing.id, role);
        } else {
          const { firstName, lastName } = editedName(candidate);
          await importPlayerWithSnapshot(database, { ...candidate, first_name: firstName.trim(), last_name: lastName.trim(), primary_role: selectedRole(candidate) });
        }
        completed += 1;
      } catch (importError) { failures.push(`Riga ${candidate.rowNumber}: ${String(importError)}`); }
    }
    setProcessedCount(completed); setRowErrors(failures); setImporting(false);
    if (completed > 0) onImported(completed, failures.length === 0);
  }

  const selectedCount = candidates.filter((candidate) => actionFor(candidate) !== "skip").length;

  return (
    <div className="player-import-panel">
      <div className="player-import-heading"><div><h4>Importazione multipla</h4><p>Carica un CSV o un file Excel .xlsx, controlla l’anteprima e scegli quali profili importare o aggiornare.</p></div><button className="text-button" type="button" onClick={onClose} disabled={importing}>Chiudi</button></div>
      <label className="import-file-picker"><span>{loadingFile ? "Lettura file..." : fileName || "Seleziona CSV o Excel (.xlsx)"}</span><input key={fileInputKey} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleFileChange} disabled={loadingFile || importing} /></label>
      {error && <div className="players-message error">{error}</div>}
      {rowErrors.length > 0 && <div className="players-message error">Operazione parziale: {processedCount} completate, {rowErrors.length} non riuscite.<ul>{rowErrors.map((message) => <li key={message}>{message}</li>)}</ul></div>}
      {parsed && <>
        <div className="import-mapping-grid">{importFields.map((field) => <label key={field.key}>{field.label}<select value={mapping[field.key] ?? ""} onChange={(event) => updateMapping(field.key, event.target.value)} disabled={importing}><option value="">Non importare</option>{parsed.headers.map((header, index) => { const sample = parsed.rows.slice(0, 3).map((row) => String(row[index] ?? "").trim()).filter(Boolean)[0]; return <option key={index} value={index}>{header} — {sample || "nessun esempio"}</option>; })}</select></label>)}</div>
        <p className="import-mapping-help">Controlla società e piede nell’anteprima: se l’intestazione della colonna non è riconosciuta, selezionala manualmente qui.</p>
        <div className="import-summary"><strong>{candidates.length} righe con un nome rilevato</strong><span>{duplicateRows.size} possibili duplicati; per impostazione iniziale vengono saltati.</span></div>
        <div className="import-preview-scroll"><table className="import-preview-table"><thead><tr><th>Azione</th><th>Nome</th><th>Cognome</th><th>Ruolo</th><th>Piede</th><th>Nazionalità</th><th>Età</th><th>Altezza</th><th>Società / dati mercato</th><th>Controllo</th></tr></thead><tbody>
          {candidates.map((candidate) => {
            const { firstName, lastName } = editedName(candidate);
            const duplicate = duplicateRows.has(candidate.rowNumber);
            const validName = Boolean(firstName.trim() && lastName.trim());
            const existing = matchedExistingPlayer(candidate);
            const role = selectedRole(candidate);
            const action = actionFor(candidate);
            return <tr key={candidate.rowNumber} className={duplicate ? "possible-duplicate" : ""}>
              <td>{duplicate ? <select aria-label={`Azione duplicato riga ${candidate.rowNumber}`} value={action} onChange={(event) => setDuplicateActions({ ...duplicateActions, [candidate.rowNumber]: event.target.value as DuplicateAction })} disabled={importing}><option value="skip">Salta</option>{existing && role && <option value="update_role">Aggiorna solo ruolo</option>}<option value="create">Crea profilo</option></select> : <input type="checkbox" checked={action === "create"} onChange={(event) => setIncludeOverrides({ ...includeOverrides, [candidate.rowNumber]: event.target.checked })} disabled={importing || !validName} aria-label={`Importa riga ${candidate.rowNumber}`} />}</td>
              <td><input value={firstName} onChange={(event) => setNameEdits({ ...nameEdits, [candidate.rowNumber]: { first_name: event.target.value, last_name: lastName } })} disabled={importing} /></td>
              <td><input value={lastName} onChange={(event) => setNameEdits({ ...nameEdits, [candidate.rowNumber]: { first_name: firstName, last_name: event.target.value } })} disabled={importing} /></td>
              <td><select value={roleEdits[candidate.rowNumber] ?? candidate.primary_role ?? ""} onChange={(event) => setRoleEdits({ ...roleEdits, [candidate.rowNumber]: event.target.value })} disabled={importing}><option value="">Non indicato</option>{roleOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></td>
              <td>{candidate.preferred_foot ? candidate.preferred_foot[0].toUpperCase() + candidate.preferred_foot.slice(1) : "—"}</td>
              <td>{candidate.nationality ?? "—"}</td><td>{candidate.age_years ?? "—"}</td><td>{candidate.height_cm ? `${candidate.height_cm} cm` : "—"}</td>
              <td><strong>{candidate.club_name ?? "Società non indicata"}</strong><small>{[candidate.transfer_value_raw, candidate.salary_raw, candidate.contract_expiry].filter(Boolean).join(" · ") || "Dati mercato non presenti"}</small></td>
              <td>{!validName ? "Nome/cognome mancanti" : duplicate ? existing ? "Possibile duplicato nel database" : "Nome ripetuto nel file" : "Nuovo"}</td>
            </tr>;
          })}
        </tbody></table></div>
        <div className="import-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={importing}>Annulla</button><button className="primary-button" type="button" onClick={applyImport} disabled={importing || selectedCount === 0}>{importing ? "Operazione in corso..." : `Applica ${selectedCount} modifiche`}</button></div>
      </>}
      {processedCount > 0 && rowErrors.length === 0 && <div className="players-message success">Operazione completata: {processedCount} profili importati o aggiornati.</div>}
    </div>
  );
}
