import { useEffect, useState, type FormEvent } from "react";
import Database from "@tauri-apps/plugin-sql";
import { archivePlayer, getPlayerProfile, getPlayerRoles, updatePlayerProfile, type EditablePlayerProfile, type PlayerProfile, type PlayerRole } from "../lib/database";
import PlayerStars from "./PlayerStars";
import "./PlayerSearch.css";

interface PlayerProfileViewProps { database: Database; playerId: number; onBack: () => void; }

function formatDate(value: string | null): string {
  if (!value) return "Non disponibile";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function Detail({ label, value }: { label: string; value: string | number | null }) {
  return <div className="player-profile-detail"><span>{label}</span><strong>{value === null || value === "" ? "Non disponibile" : value}</strong></div>;
}

export default function PlayerProfileView({ database, playerId, onBack }: PlayerProfileViewProps) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [roles, setRoles] = useState<PlayerRole[]>([]);
  const [editForm, setEditForm] = useState<EditablePlayerProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  async function loadProfile() {
    setLoading(true);
    setError("");
    try {
      const [result, roleList] = await Promise.all([getPlayerProfile(database, playerId), getPlayerRoles(database)]);
      setRoles(roleList);
      setProfile(result);
      if (!result) {
        setError("Il profilo non è disponibile o è stato archiviato.");
      } else {
        setEditForm({
          id: result.id, first_name: result.first_name, last_name: result.last_name,
          birth_date: result.birth_date, birth_place: result.birth_place, nationality: result.nationality,
          second_nationality: result.second_nationality, height_cm: result.height_cm, weight_kg: result.weight_kg,
          preferred_foot: result.preferred_foot, primary_role: result.primary_role, agent: result.agent,
          notes: result.notes, current_rating: result.current_rating, prospect_rating: result.prospect_rating,
          club_name: result.club_name, age_years: result.age_years, transfer_value_raw: result.transfer_value_raw,
          salary_raw: result.salary_raw, contract_expiry: result.contract_expiry, source_file: result.source_file,
        });
      }
    } catch (loadError) {
      setError(`Impossibile caricare la scheda: ${String(loadError)}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadProfile(); }, [database, playerId]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editForm) return;
    if (!editForm.first_name.trim() || !editForm.last_name.trim()) {
      setError("Nome e cognome sono obbligatori.");
      return;
    }
    setSaving(true);
    setError("");
    setSaved("");
    try {
      await updatePlayerProfile(database, editForm);
      await loadProfile();
      setEditing(false);
      setSaved("Scheda aggiornata correttamente.");
    } catch (saveError) {
      setError(`Impossibile salvare le modifiche: ${String(saveError)}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive() {
    if (!profile) return;
    const confirmed = window.confirm(`Archiviare ${profile.first_name} ${profile.last_name}? Il profilo resterà in archivio nel database ma non comparirà nelle ricerche attive.`);
    if (!confirmed) return;
    setArchiving(true);
    setError("");
    try {
      await archivePlayer(database, profile.id);
      onBack();
    } catch (archiveError) {
      setError(`Impossibile archiviare il giocatore: ${String(archiveError)}`);
    } finally {
      setArchiving(false);
    }
  }

  function setEditField(field: keyof EditablePlayerProfile, value: string | number | null) {
    setEditForm((current) => current ? { ...current, [field]: value } : current);
  }

  if (loading) return <section className="player-profile panel"><p className="profile-status">Caricamento scheda giocatore...</p></section>;
  if (!profile || !editForm) return <section className="player-profile panel"><button className="secondary-button" type="button" onClick={onBack}>← Torna all’archivio</button><p className="players-message error">{error || "Profilo non disponibile."}</p></section>;

  if (editing) {
    return (
      <section className="player-profile panel">
        <form onSubmit={handleSave}>
          <div className="player-profile-header">
            <button className="secondary-button" type="button" onClick={() => { setEditing(false); setError(""); }}>← Annulla modifiche</button>
            <button className="primary-button" type="submit" disabled={saving}>{saving ? "Salvataggio..." : "Salva tutte le modifiche"}</button>
          </div>
          {error && <div className="players-message error">{error}</div>}
          <div className="player-profile-title">
            <div className="player-profile-avatar">{editForm.first_name.charAt(0)}{editForm.last_name.charAt(0)}</div>
            <div><div className="eyebrow">MODIFICA SCHEDA</div><h2>{editForm.first_name || "Nome"} {editForm.last_name || "Cognome"}</h2></div>
          </div>
          <div className="player-profile-section">
            <h3>Dati anagrafici e fisici</h3>
            <div className="profile-edit-grid">
              <label>Nome<input required value={editForm.first_name} onChange={(event) => setEditField("first_name", event.target.value)} /></label>
              <label>Cognome<input required value={editForm.last_name} onChange={(event) => setEditField("last_name", event.target.value)} /></label>
              <label>Data di nascita<input type="date" value={editForm.birth_date ?? ""} onChange={(event) => setEditField("birth_date", event.target.value || null)} /></label>
              <label>Luogo di nascita<input value={editForm.birth_place ?? ""} onChange={(event) => setEditField("birth_place", event.target.value || null)} /></label>
              <label>Nazionalità<input value={editForm.nationality ?? ""} onChange={(event) => setEditField("nationality", event.target.value.toUpperCase() || null)} /></label>
              <label>Seconda nazionalità<input value={editForm.second_nationality ?? ""} onChange={(event) => setEditField("second_nationality", event.target.value.toUpperCase() || null)} /></label>
              <label>Altezza (cm)<input type="number" min="100" max="230" value={editForm.height_cm ?? ""} onChange={(event) => setEditField("height_cm", event.target.value === "" ? null : Number(event.target.value))} /></label>
              <label>Peso (kg)<input type="number" min="30" max="150" value={editForm.weight_kg ?? ""} onChange={(event) => setEditField("weight_kg", event.target.value === "" ? null : Number(event.target.value))} /></label>
              <label>Piede preferito<select value={editForm.preferred_foot ?? ""} onChange={(event) => setEditField("preferred_foot", event.target.value || null)}><option value="">Non indicato</option><option value="destro">Destro</option><option value="sinistro">Sinistro</option><option value="ambidestro">Ambidestro</option></select></label>
              <label>Ruolo principale<select value={editForm.primary_role ?? ""} onChange={(event) => setEditField("primary_role", event.target.value || null)}><option value="">Non indicato</option>{roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}</select></label>
              <label>Agente<input value={editForm.agent ?? ""} onChange={(event) => setEditField("agent", event.target.value || null)} /></label>
            </div>
          </div>
          <div className="player-profile-section">
            <h3>Valutazione scouting (da 1 a 5 stelle)</h3>
            <div className="player-rating-editor">
              <PlayerStars label="Stelle attuali" rating={editForm.current_rating} onChange={(value) => setEditField("current_rating", value)} />
              <PlayerStars label="Stelle prospettiva" rating={editForm.prospect_rating} onChange={(value) => setEditField("prospect_rating", value)} />
            </div>
          </div>
          <div className="player-profile-section">
            <h3>Ultimo snapshot contrattuale e di mercato</h3>
            <div className="profile-edit-grid">
              <label>Società attuale<input value={editForm.club_name ?? ""} onChange={(event) => setEditField("club_name", event.target.value || null)} /></label>
              <label>Età alla data del file<input type="number" min="10" max="100" value={editForm.age_years ?? ""} onChange={(event) => setEditField("age_years", event.target.value === "" ? null : Number(event.target.value))} /></label>
              <label>Stima cartellino (testo originale)<input value={editForm.transfer_value_raw ?? ""} onChange={(event) => setEditField("transfer_value_raw", event.target.value || null)} /></label>
              <label>Stipendio (testo originale)<input value={editForm.salary_raw ?? ""} onChange={(event) => setEditField("salary_raw", event.target.value || null)} /></label>
              <label>Scadenza contratto<input type="date" value={editForm.contract_expiry ?? ""} onChange={(event) => setEditField("contract_expiry", event.target.value || null)} /></label>
              <label>File sorgente<input value={editForm.source_file ?? ""} onChange={(event) => setEditField("source_file", event.target.value || null)} /></label>
            </div>
          </div>
          <div className="player-profile-section"><h3>Note scouting</h3><textarea value={editForm.notes ?? ""} onChange={(event) => setEditField("notes", event.target.value || null)} rows={5} /></div>
        </form>
      </section>
    );
  }

  return (
    <section className="player-profile panel">
      <div className="player-profile-header">
        <button className="secondary-button" type="button" onClick={onBack}>← Torna all’archivio</button>
        <div className="profile-header-actions">
          <span className="profile-id">ID profilo #{profile.id}</span>
          <button className="primary-button" type="button" onClick={() => { setEditing(true); setSaved(""); setError(""); }}>Modifica giocatore</button>
          <button className="danger-button" type="button" onClick={handleArchive} disabled={archiving}>{archiving ? "Archiviazione..." : "Archivia giocatore"}</button>
        </div>
      </div>
      {saved && <div className="players-message success">{saved}</div>}
      <div className="player-profile-title">
        <div className="player-profile-avatar">{profile.first_name.charAt(0)}{profile.last_name.charAt(0)}</div>
        <div><div className="eyebrow">SCHEDA CALCIATORE</div><h2>{profile.first_name} {profile.last_name}</h2><span>{profile.role_name ?? "Ruolo non indicato"}{profile.club_name ? ` · ${profile.club_name}` : ""}</span></div>
      </div>
      <div className="player-profile-section">
        <h3>Valutazione scouting</h3>
        <div className="player-rating-editor">
          <PlayerStars label="Stelle attuali" rating={profile.current_rating} />
          <PlayerStars label="Stelle prospettiva" rating={profile.prospect_rating} />
        </div>
      </div>
      <div className="player-profile-section">
        <h3>Dati anagrafici e fisici</h3>
        <div className="player-profile-grid">
          <Detail label="Data di nascita" value={formatDate(profile.birth_date)} />
          <Detail label="Luogo di nascita" value={profile.birth_place} />
          <Detail label="Nazionalità" value={profile.nationality} />
          <Detail label="Seconda nazionalità" value={profile.second_nationality} />
          <Detail label="Altezza" value={profile.height_cm === null ? null : `${profile.height_cm} cm`} />
          <Detail label="Peso" value={profile.weight_kg === null ? null : `${profile.weight_kg} kg`} />
          <Detail label="Piede preferito" value={profile.preferred_foot} />
          <Detail label="Agente" value={profile.agent} />
          <Detail label="Ruoli secondari" value={profile.secondary_roles.length ? profile.secondary_roles.join(", ") : null} />
        </div>
      </div>
      <div className="player-profile-section">
        <h3>Ultimo snapshot contrattuale e di mercato</h3>
        <div className="player-profile-grid">
          <Detail label="Società nel file" value={profile.club_name} />
          <Detail label="Età alla data del file" value={profile.age_years} />
          <Detail label="Stima cartellino (originale)" value={profile.transfer_value_raw} />
          <Detail label="Stipendio (originale)" value={profile.salary_raw} />
          <Detail label="Scadenza contratto" value={formatDate(profile.contract_expiry)} />
          <Detail label="Data importazione" value={formatDate(profile.snapshot_date)} />
          <Detail label="File sorgente" value={profile.source_file} />
        </div>
      </div>
      <div className="player-profile-section"><h3>Note scouting</h3><p className="player-profile-notes">{profile.notes || "Nessuna nota registrata."}</p></div>
    </section>
  );
}
