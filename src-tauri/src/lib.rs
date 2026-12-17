use tauri_plugin_sql::{Migration, MigrationKind};

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration { version: 1, description: "giocatori e ruoli", sql: include_str!("../migrations/001_giocatori.sql"), kind: MigrationKind::Up },
        Migration { version: 2, description: "database scouting completo", sql: include_str!("../migrations/002_scouting.sql"), kind: MigrationKind::Up },
        Migration { version: 3, description: "storico dati di mercato giocatori", sql: include_str!("../migrations/003_player_market_snapshots.sql"), kind: MigrationKind::Up },
        Migration { version: 4, description: "valori numerici per ricerca e filtri giocatori", sql: include_str!("../migrations/004_player_search_values.sql"), kind: MigrationKind::Up },
        Migration { version: 5, description: "ruoli semplificati per scouting", sql: include_str!("../migrations/005_simplified_roles.sql"), kind: MigrationKind::Up },
        Migration { version: 6, description: "valutazioni attuali e prospettiche giocatori", sql: include_str!("../migrations/006_player_ratings.sql"), kind: MigrationKind::Up },
    ];

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().add_migrations("sqlite:scouting.db", migrations).build())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
