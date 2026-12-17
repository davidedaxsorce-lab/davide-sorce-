import { useEffect, useState } from "react";
import Database from "@tauri-apps/plugin-sql";
import "./App.css";

const menuItems = [
  { id: "dashboard", label: "Dashboard", icon: "◫" },
  { id: "players", label: "Giocatori", icon: "♙" },
  { id: "clubs", label: "Società", icon: "♧" },
  { id: "leagues", label: "Campionati", icon: "▤" },
  { id: "observations", label: "Osservazioni", icon: "◎" },
  { id: "reports", label: "Report", icon: "▧" },
];

function App() {
  const [db, setDb] = useState<Database | null>(null);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function initializeDatabase() {
      try {
        const database = await Database.load("sqlite:scouting.db");
        const tables = await database.select<{ name: string }[]>(
  "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
);

console.log("TABELLE DATABASE:", tables);
        if (mounted) {
          setDb(database);
          setDbReady(true);
          setDbError("");
          console.log("Database SQLite collegato correttamente!");
        }
      } catch (error) {
        console.error("Errore database:", error);

        if (mounted) {
          setDbError(String(error));
        }
      }
    }

    initializeDatabase();

    return () => {
      mounted = false;
    };
  }, []);
  const [activePage, setActivePage] = useState("dashboard");
  const [search, setSearch] = useState("");

  const activeLabel =
    menuItems.find((item) => item.id === activePage)?.label ?? "Dashboard";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">DS</div>
          <div>
            <h2>DAVIDE SORCE</h2>
            <span>SCOUTING PLATFORM</span>
          </div>
        </div>

        <div className="menu-label">WORKSPACE</div>

        <nav className="navigation">
          {menuItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${activePage === item.id ? "active" : ""}`}
              onClick={() => setActivePage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {activePage === item.id && <span className="active-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-avatar">DS</div>
          <div className="profile-info">
            <strong>Davide Sorce</strong>
            <span>Scouting Department</span>
          </div>
          <span className="profile-menu">•••</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{activeLabel}</strong>
          </div>

          <div className="topbar-right">
            <div className="system-status">
              <span className="status-dot" />
              Sistema operativo
            </div>
            <div className="topbar-avatar">DS</div>
          </div>
        </header>

        <section className="page-content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">SCOUTING MANAGEMENT SYSTEM</div>
              <h1>{activePage === "dashboard" ? "Dashboard" : activeLabel}</h1>
              <p>
                Il tuo centro di controllo per l'analisi e il monitoraggio dei
                talenti.
              </p>
            </div>

            <div className="date-badge">
              <span>◷</span> STAGIONE 2026 / 2027
            </div>
          </div>

          {activePage === "dashboard" ? (
            <>
              <div className="section-heading">
                <div>
                  <h3>Panoramica generale</h3>
                  <p>Un riepilogo della tua attività di scouting.</p>
                </div>
                <span className="live-badge">● LIVE DASHBOARD</span>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Giocatori nel database</span>
                    <span className="stat-icon blue">♙</span>
                  </div>
                  <div className="stat-value">0</div>
                  <div className="stat-caption">Archivio giocatori</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Osservazioni</span>
                    <span className="stat-icon green">◎</span>
                  </div>
                  <div className="stat-value">0</div>
                  <div className="stat-caption">Report di scouting</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Società monitorate</span>
                    <span className="stat-icon purple">♧</span>
                  </div>
                  <div className="stat-value">0</div>
                  <div className="stat-caption">Archivio società</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Campionati</span>
                    <span className="stat-icon orange">▤</span>
                  </div>
                  <div className="stat-value">0</div>
                  <div className="stat-caption">Competizioni seguite</div>
                </div>
              </div>

              <div className="content-grid">
                <div className="panel database-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Database giocatori</h3>
                      <p>Accesso rapido al tuo archivio scouting.</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setActivePage("players")}
                    >
                      Apri archivio →
                    </button>
                  </div>

                  <div className="empty-state">
                    <div className="empty-icon">♙</div>
                    <h4>Il database è pronto a crescere</h4>
                    <p>
                      I giocatori che inserirai saranno raccolti qui e
                      organizzati per ruolo, età, società e campionato.
                    </p>
                    <button
                      className="primary-button"
                      onClick={() => setActivePage("players")}
                    >
                      + Gestisci giocatori
                    </button>
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Attività recenti</h3>
                      <p>Ultimi aggiornamenti del sistema.</p>
                    </div>
                  </div>

                  <div className="activity-empty">
                    <span>◷</span>
                    <p>Nessuna attività registrata.</p>
                    <small>Le tue operazioni appariranno qui.</small>
                  </div>
                </div>
              </div>

              <div className="bottom-panel">
                <div className="bottom-icon">✦</div>
                <div>
                  <h3>Il tuo prossimo passo</h3>
                  <p>
                    Costruiamo un archivio professionale, organizzato e
                    aggiornabile stagione dopo stagione.
                  </p>
                </div>
                <span className="bottom-tag">SCOUTING DATABASE</span>
              </div>
            </>
          ) : (
            <div className="panel section-placeholder">
              <div className="empty-icon">✦</div>
              <h3>{activeLabel}</h3>
              <p>
                Questa sezione sarà sviluppata nei prossimi passaggi e
                collegata al database centrale.
              </p>
              {activePage === "players" && (
                <input
                  className="search-input"
                  placeholder="Cerca un giocatore..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              )}
            </div>
          )}

          <footer>
            DAVIDE SORCE SCOUTING <span>•</span> VERSIONE 0.1.0
          </footer>
        </section>
      </main>
    </div>
  );
}

export default App;