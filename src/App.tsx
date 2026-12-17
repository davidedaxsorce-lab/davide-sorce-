import { useEffect, useState } from "react";
import Database from "@tauri-apps/plugin-sql";
import PlayersPage from "./components/PlayersPage";
import { openScoutingDatabase } from "./lib/database";
import "./App.css";

function App() {
  const [db, setDb] = useState<Database | null>(null);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function initializeDatabase() {
      try {
        const database = await openScoutingDatabase();
        if (mounted) {
          setDb(database);
          setDbReady(true);
          setDbError("");
        }
      } catch (error) {
        console.error("Errore database:", error);
        if (mounted) setDbError(String(error));
      }
    }

    void initializeDatabase();
    return () => { mounted = false; };
  }, []);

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
          <button className="nav-item active" type="button">
            <span className="nav-icon">♙</span>
            <span>Giocatori</span>
            <span className="active-dot" />
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-avatar">DS</div>
          <div className="profile-info">
            <strong>Davide Sorce</strong>
            <span>Scouting Department</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>Giocatori</strong>
          </div>

          <div className="topbar-right">
            <div className="system-status">
              <span className="status-dot" />
              {dbError ? "Database non disponibile" : dbReady ? "Sistema operativo" : "Connessione database..."}
            </div>
            <div className="topbar-avatar">DS</div>
          </div>
        </header>

        <section className="page-content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">SCOUTING MANAGEMENT SYSTEM</div>
              <h1>Giocatori</h1>
              <p>Il tuo archivio completo per la ricerca e il monitoraggio dei talenti.</p>
            </div>
            <div className="date-badge"><span>◷</span> STAGIONE 2026 / 2027</div>
          </div>

          <PlayersPage database={db} databaseReady={dbReady} databaseError={dbError} />

          <footer>DAVIDE SORCE SCOUTING <span>•</span> VERSIONE 0.1.0</footer>
        </section>
      </main>
    </div>
  );
}

export default App;
