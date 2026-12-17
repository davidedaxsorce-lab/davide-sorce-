import { useEffect, useState, type FormEvent } from "react";
import Database from "@tauri-apps/plugin-sql";
import PlayerImport from "./PlayerImport";
import {
  createPlayer,
  getPlayerRoles,
  listPlayers,
  type PlayerListItem,
  type PlayerRole,
} from "../lib/database";

interface PlayersPageProps {
  database: Database | null;
  databaseReady: boolean;
  databaseError: string;
}

const emptyForm = {
  first_name: "",
  last_name: "",
  birth_date: "",
  primary_role: "",
};

function formatBirthDate(value: string | null): string {
  return value ? value.split("-").reverse().join("/") : "Data non inserita";
}

export default function PlayersPage({
  database,
  databaseReady,
  databaseError,
}: PlayersPageProps) {
  const [players, setPlayers] = useState<PlayerListItem[]>([]);
  const [roles, setRoles] = useState<PlayerRole[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!database) return;

    let active = true;
    getPlayerRoles(database)
      .then((items) => {
        if (active) setRoles(items);
      })
      .catch((error: unknown) => {
        if (active) setListError(`Impossibile caricare i ruoli: ${String(error)}`);
      });

    return () => {
      active = false;
    };
  }, [database]);

  useEffect(() => {
    if (!database) return;

    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      listPlayers(database, search)
        .then((items) => {
          if (active) {
            setPlayers(items);
            setListError("");
          }
        })
        .catch((error: unknown) => {
          if (active) setListError(`Impossibile caricare i giocatori: ${String(error)}`);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [database, search, refreshKey]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!database) return;

    setSaving(true);
    setFormError("");
    setSuccessMessage("");

    try {
      await createPlayer(database, {
        first_name: form.first_name,
        last_name: form.last_name,
        birth_date: form.birth_date || null,
        primary_role: form.primary_role || null,
      });
      setForm(emptyForm);
      setShowForm(false);
      setSearch("");
      setRefreshKey((value) => value + 1);
      setSuccessMessage("Giocatore salvato nel database.");
    } catch (error) {
      setFormError(String(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="players-workspace panel">
      <div className="players-toolbar">
        <div>
          <h3>Archivio giocatori</h3>
          <p>Consulta e registra i profili del tuo database scouting.</p>
        </div>
        <div className="players-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={() => setShowImport(true)}
            disabled={!databaseReady}
          >
            Importa file
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => {
              setShowForm((value) => !value);
              setFormError("");
              setSuccessMessage("");
            }}
            disabled={!databaseReady}
          >
            {showForm ? "Annulla" : "+ Nuovo giocatore"}
          </button>
        </div>
      </div>

      {databaseError && <div className="players-message error">Errore database: {databaseError}</div>}
      {!databaseReady && !databaseError && (
        <div className="players-message">Connessione al database in corso...</div>
      )}
      {successMessage && <div className="players-message success">{successMessage}</div>}
      {listError && <div className="players-message error">{listError}</div>}

      {showImport && database && (
        <PlayerImport
          database={database}
          onClose={() => setShowImport(false)}
          onImported={(count) => {
            setShowImport(false);
            setSearch("");
            setRefreshKey((value) => value + 1);
            setSuccessMessage(`${count} giocatori importati correttamente.`);
          }}
        />
      )}

      {showForm && (
        <form className="player-form" onSubmit={handleSubmit}>
          <div className="player-form-heading">
            <h4>Nuovo profilo</h4>
            <p>Nome e cognome sono obbligatori; gli altri dati possono essere aggiunti in seguito.</p>
          </div>
          <div className="player-form-grid">
            <label>
              Nome
              <input required autoFocus value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} maxLength={100} />
            </label>
            <label>
              Cognome
              <input required value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} maxLength={100} />
            </label>
            <label>
              Data di nascita
              <input type="date" value={form.birth_date} onChange={(event) => setForm({ ...form, birth_date: event.target.value })} />
            </label>
            <label>
              Ruolo principale
              <select value={form.primary_role} onChange={(event) => setForm({ ...form, primary_role: event.target.value })}>
                <option value="">Seleziona un ruolo</option>
                {roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
              </select>
            </label>
          </div>
          {formError && <div className="players-message error">{formError}</div>}
          <div className="player-form-actions">
            <button className="primary-button" type="submit" disabled={saving || !databaseReady}>
              {saving ? "Salvataggio..." : "Salva giocatore"}
            </button>
          </div>
        </form>
      )}

      <div className="players-list-toolbar">
        <label className="players-search-label" htmlFor="player-search">Cerca nell’archivio</label>
        <div className="players-list-meta">
          <input id="player-search" className="search-input" type="search" placeholder="Nome o cognome..." value={search} onChange={(event) => setSearch(event.target.value)} disabled={!databaseReady} />
          <span>{loading ? "Ricerca..." : `${players.length} ${players.length === 1 ? "giocatore" : "giocatori"}`}</span>
        </div>
      </div>

      {players.length > 0 ? (
        <div className="players-list">
          {players.map((player) => (
            <article className="player-row" key={player.id}>
              <div className="player-avatar">{player.first_name.charAt(0)}{player.last_name.charAt(0)}</div>
              <div className="player-main-info">
                <strong>{player.first_name} {player.last_name}</strong>
                <span>{formatBirthDate(player.birth_date)}</span>
              </div>
              <div className="player-role">{player.role_name ?? "Ruolo non indicato"}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="players-empty-state">
          <div className="empty-icon">♙</div>
          <h4>{search ? "Nessun giocatore trovato" : "L’archivio è ancora vuoto"}</h4>
          <p>{search ? "Prova con un altro nome o cognome." : "Aggiungi il primo profilo per iniziare a costruire il tuo database."}</p>
          {!search && !showForm && databaseReady && (
            <button className="text-button" type="button" onClick={() => setShowForm(true)}>
              + Inserisci il primo giocatore
            </button>
          )}
        </div>
      )}
    </section>
  );
}
