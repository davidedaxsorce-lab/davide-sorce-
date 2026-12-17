import { useEffect, useState } from "react";
import Database from "@tauri-apps/plugin-sql";
import { getPlayerProfile, type PlayerProfile } from "../lib/database";
import "./PlayerSearch.css";

interface PlayerProfileViewProps {
  database: Database;
  playerId: number;
  onBack: () => void;
}

function formatDate(value: string | null): string {
  if (!value) return "Non disponibile";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function Detail({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div className="player-profile-detail">
      <span>{label}</span>
      <strong>{value === null || value === "" ? "Non disponibile" : value}</strong>
    </div>
  );
}

export default function PlayerProfileView({ database, playerId, onBack }: PlayerProfileViewProps) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPlayerProfile(database, playerId)
      .then((result) => {
        if (active) {
          setProfile(result);
          setError(result ? "" : "Il profilo non è disponibile o è stato archiviato.");
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(`Impossibile caricare la scheda: ${String(loadError)}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [database, playerId]);

  if (loading) {
    return <section className="player-profile panel"><p className="profile-status">Caricamento scheda giocatore...</p></section>;
  }

  if (!profile) {
    return (
      <section className="player-profile panel">
        <button className="secondary-button" type="button" onClick={onBack}>← Torna all’archivio</button>
        <p className="players-message error">{error || "Profilo non disponibile."}</p>
      </section>
    );
  }

  return (
    <section className="player-profile panel">
      <div className="player-profile-header">
        <button className="secondary-button" type="button" onClick={onBack}>← Torna all’archivio</button>
        <span className="profile-id">ID profilo #{profile.id}</span>
      </div>
      {error && <div className="players-message error">{error}</div>}
      <div className="player-profile-title">
        <div className="player-profile-avatar">{profile.first_name.charAt(0)}{profile.last_name.charAt(0)}</div>
        <div>
          <div className="eyebrow">SCHEDA CALCIATORE</div>
          <h2>{profile.first_name} {profile.last_name}</h2>
          <span>{profile.role_name ?? "Ruolo non indicato"}{profile.club_name ? ` · ${profile.club_name}` : ""}</span>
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

      <div className="player-profile-section">
        <h3>Note scouting</h3>
        <p className="player-profile-notes">{profile.notes || "Nessuna nota registrata."}</p>
      </div>
    </section>
  );
}
