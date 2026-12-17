import { useEffect, useState, type FormEvent } from "react";
import Database from "@tauri-apps/plugin-sql";
import PlayerImport from "./PlayerImport";
import PlayerProfileView from "./PlayerProfileView";
import {
  createPlayer,
  emptyPlayerFilters,
  getPlayerRoles,
  listPlayers,
  type PlayerFilters,
  type PlayerListItem,
  type PlayerRole,
} from "../lib/database";
import "./PlayerSearch.css";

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

const numberFilterFields: (keyof Pick<PlayerFilters,
  "ageMin" | "ageMax" | "heightMin" | "heightMax" | "salaryMin" | "salaryMax" | "transferMin" | "transferMax"
>)[] = ["ageMin", "ageMax", "heightMin", "heightMax", "salaryMin", "salaryMax", "transferMin", "transferMax"];

function formatBirthDate(value: string | null): string {
  return value ? value.split("-").reverse().join("/") : "Data non inserita";
}

function hasActiveFilters(filters: PlayerFilters): boolean {
  return numberFilterFields.some((key) => filters[key] !== null) ||
    filters.role !== "" || filters.nationality !== "" || filters.club !== "" ||
    filters.contractFrom !== "" || filters.contractTo !== "";
}

export default function PlayersPage({
  database,
  databaseReady,
  databaseError,
}: PlayersPageProps) {
  const [players, setPlayers] = useState<PlayerListItem[]>([]);
  const [roles, setRoles] = useState<PlayerRole[]>([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<PlayerFilters>({ ...emptyPlayerFilters });
  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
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
      listPlayers(database, search, filters)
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
  }, [database, search, filters, refreshKey]);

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

  if (selectedPlayerId !== null && database) {
    return (
      <PlayerProfileView
        database={database}
        playerId={selectedPlayerId}
        onBack={() => setSelectedPlayerId(null)}
      />
    );
  }

  const filtersActive = hasActiveFilters(filters);

  return (
    <section className="players-workspace panel">
      <div className="players-toolbar">
        <div>
          <h3>Archivio giocatori</h3>
          <p>Consulta, filtra e registra i profili del tuo database scouting.</p>
        </div>
        <div className="players-actions">
          <button className="secondary-button" type="button" onClick={() => setShowImport(true)} disabled={!databaseReady}>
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
      {!databaseReady && !databaseError && <div className="players-message">Connessione al database in corso...</div>}
      {successMessage && <div className="players-message success">{successMessage}</div>}
      {listError && <div className="players-message error">{listError}</div>}

      {showImport && database && (
        <PlayerImport
          database={database}
          onClose={() => setShowImport(false)}
          onImported={(count, complete) => {
            setSearch("");
            setFilters({ ...emptyPlayerFilters });
            setRefreshKey((value) => value + 1);
            if (complete) {
              setShowImport(false);
              setSuccessMessage(`${count} giocatori importati correttamente.`);
            }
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

      <div className="filter-toggle-row">
        <button className="secondary-button" type="button" onClick={() => setShowFilters((value) => !value)} aria-expanded={showFilters}>
          {showFilters ? "Nascondi filtri" : "Filtri avanzati"}
          {filtersActive && <span className="filter-active-dot" aria-label="Filtri attivi" />}
        </button>
        {filtersActive && <button className="text-button" type="button" onClick={() => setFilters({ ...emptyPlayerFilters })}>Azzera filtri</button>}
      </div>

      {showFilters && (
        <div className="player-filters">
          <label className="search-filter-field">
            Ruolo principale
            <select value={filters.role} onChange={(event) => setFilters({ ...filters, role: event.target.value })}>
              <option value="">Tutti i ruoli</option>
              {roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
            </select>
          </label>
          <label className="search-filter-field">
            Nazionalità
            <input value={filters.nationality} onChange={(event) => setFilters({ ...filters, nationality: event.target.value })} placeholder="Es. ITA" />
          </label>
          <label className="search-filter-field">
            Società attuale
            <input value={filters.club} onChange={(event) => setFilters({ ...filters, club: event.target.value })} placeholder="Nome società" />
          </label>
          <label className="search-filter-field">
            Età minima
            <input type="number" min="10" max="100" value={filters.ageMin ?? ""} onChange={(event) => setFilters({ ...filters, ageMin: event.target.value === "" ? null : Number(event.target.value) })} placeholder="Da" />
          </label>
          <label className="search-filter-field">
            Età massima
            <input type="number" min="10" max="100" value={filters.ageMax ?? ""} onChange={(event) => setFilters({ ...filters, ageMax: event.target.value === "" ? null : Number(event.target.value) })} placeholder="A" />
          </label>
          <label className="search-filter-field">
            Altezza minima (cm)
            <input type="number" min="100" max="230" value={filters.heightMin ?? ""} onChange={(event) => setFilters({ ...filters, heightMin: event.target.value === "" ? null : Number(event.target.value) })} placeholder="Da" />
          </label>
          <label className="search-filter-field">
            Altezza massima (cm)
            <input type="number" min="100" max="230" value={filters.heightMax ?? ""} onChange={(event) => setFilters({ ...filters, heightMax: event.target.value === "" ? null : Number(event.target.value) })} placeholder="A" />
          </label>
          <label className="search-filter-field">
            Stipendio minimo (€ / anno)
            <input type="number" min="0" value={filters.salaryMin ?? ""} onChange={(event) => setFilters({ ...filters, salaryMin: event.target.value === "" ? null : Number(event.target.value) })} placeholder="Da" />
          </label>
          <label className="search-filter-field">
            Stipendio massimo (€ / anno)
            <input type="number" min="0" value={filters.salaryMax ?? ""} onChange={(event) => setFilters({ ...filters, salaryMax: event.target.value === "" ? null : Number(event.target.value) })} placeholder="A" />
          </label>
          <label className="search-filter-field">
            Cartellino minimo (€)
            <input type="number" min="0" value={filters.transferMin ?? ""} onChange={(event) => setFilters({ ...filters, transferMin: event.target.value === "" ? null : Number(event.target.value) })} placeholder="Da" />
          </label>
          <label className="search-filter-field">
            Cartellino massimo (€)
            <input type="number" min="0" value={filters.transferMax ?? ""} onChange={(event) => setFilters({ ...filters, transferMax: event.target.value === "" ? null : Number(event.target.value) })} placeholder="A" />
          </label>
          <label className="search-filter-field">
            Scadenza dal
            <input type="date" value={filters.contractFrom} onChange={(event) => setFilters({ ...filters, contractFrom: event.target.value })} />
          </label>
          <label className="search-filter-field">
            Scadenza al
            <input type="date" value={filters.contractTo} onChange={(event) => setFilters({ ...filters, contractTo: event.target.value })} />
          </label>
          <p className="filter-help">Età e dati contrattuali si riferiscono all’ultimo file importato; gli importi sono convertiti in euro considerando “m” come migliaia.</p>
        </div>
      )}

      {players.length > 0 ? (
        <div className="players-list">
          {players.map((player) => (
            <article className="player-row" key={player.id}>
              <div className="player-avatar">{player.first_name.charAt(0)}{player.last_name.charAt(0)}</div>
              <div className="player-main-info">
                <button className="player-name-link" type="button" onClick={() => setSelectedPlayerId(player.id)}>
                  {player.first_name} {player.last_name}
                </button>
                <span>{formatBirthDate(player.birth_date)}{player.club_name ? ` · ${player.club_name}` : ""}</span>
              </div>
              <div className="player-row-meta">
                {player.age_years !== null && <span>{player.age_years} anni</span>}
                {player.height_cm !== null && <span>{player.height_cm} cm</span>}
                <div className="player-role">{player.role_name ?? "Ruolo non indicato"}</div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="players-empty-state">
          <div className="empty-icon">♙</div>
          <h4>{search || filtersActive ? "Nessun giocatore trovato" : "L’archivio è ancora vuoto"}</h4>
          <p>{search || filtersActive ? "Modifica o azzera i criteri di ricerca." : "Aggiungi il primo profilo per iniziare a costruire il tuo database."}</p>
          {!search && !filtersActive && !showForm && databaseReady && (
            <button className="text-button" type="button" onClick={() => setShowForm(true)}>
              + Inserisci il primo giocatore
            </button>
          )}
        </div>
      )}
    </section>
  );
}
