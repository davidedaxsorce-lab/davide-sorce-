use std::{
    collections::HashMap,
    fs::{self, File, OpenOptions},
    io::Write,
    path::{Component, Path, PathBuf},
    sync::{
        Mutex,
        atomic::{AtomicU64, Ordering},
    },
    time::{SystemTime, UNIX_EPOCH},
};

use tauri::{Manager, State};
use tauri_plugin_sql::{Migration, MigrationKind};

const MAX_PLAYER_MEDIA_BYTES: u64 = 100 * 1024 * 1024;
static NEXT_UPLOAD_ID: AtomicU64 = AtomicU64::new(1);

#[derive(Default)]
struct PendingMediaUploads(Mutex<HashMap<String, PendingMediaUpload>>);

struct PendingMediaUpload {
    path: PathBuf,
    relative_path: String,
    bytes_written: u64,
}

fn allowed_media_type(file_name: &str, mime_type: &str) -> bool {
    let extension = Path::new(file_name)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    match extension.as_str() {
        "jpg" | "jpeg" => mime_type == "image/jpeg",
        "png" => mime_type == "image/png",
        "gif" => mime_type == "image/gif",
        "webp" => mime_type == "image/webp",
        "mp4" => mime_type == "video/mp4",
        "webm" => mime_type == "video/webm",
        "mov" => mime_type == "video/quicktime",
        _ => false,
    }
}

#[tauri::command]
fn begin_player_media_upload(
    app: tauri::AppHandle,
    uploads: State<'_, PendingMediaUploads>,
    player_id: i64,
    file_name: String,
    mime_type: String,
) -> Result<String, String> {
    if player_id <= 0 {
        return Err("Identificativo giocatore non valido.".into());
    }
    if !allowed_media_type(&file_name, &mime_type) {
        return Err("Formato non supportato. Usa JPG, PNG, GIF, WebP, MP4, WebM o MOV.".into());
    }

    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    let media_dir = app_data.join("player-media").join(player_id.to_string());
    fs::create_dir_all(&media_dir)
        .map_err(|error| format!("Impossibile creare la cartella media: {error}"))?;

    let extension = Path::new(&file_name)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_millis();
    let upload_id = format!(
        "{timestamp}-{}",
        NEXT_UPLOAD_ID.fetch_add(1, Ordering::Relaxed)
    );
    let stored_name = format!("{upload_id}.{extension}");
    let path = media_dir.join(&stored_name);
    File::create(&path).map_err(|error| format!("Impossibile creare il file allegato: {error}"))?;
    let relative_path = format!("player-media/{player_id}/{stored_name}");

    uploads
        .0
        .lock()
        .map_err(|_| "Stato caricamento media non disponibile.".to_string())?
        .insert(
            upload_id.clone(),
            PendingMediaUpload {
                path,
                relative_path,
                bytes_written: 0,
            },
        );
    Ok(upload_id)
}

#[tauri::command]
fn append_player_media_chunk(
    uploads: State<'_, PendingMediaUploads>,
    upload_id: String,
    chunk: Vec<u8>,
) -> Result<(), String> {
    let mut pending = uploads
        .0
        .lock()
        .map_err(|_| "Stato caricamento media non disponibile.".to_string())?;
    let upload = pending
        .get_mut(&upload_id)
        .ok_or_else(|| "Caricamento media non trovato.".to_string())?;
    let new_size = upload
        .bytes_written
        .checked_add(chunk.len() as u64)
        .ok_or_else(|| "Dimensione allegato non valida.".to_string())?;
    if new_size > MAX_PLAYER_MEDIA_BYTES {
        return Err("Il file supera il limite di 100 MB.".into());
    }
    let mut file = OpenOptions::new()
        .append(true)
        .open(&upload.path)
        .map_err(|error| format!("Impossibile scrivere il file allegato: {error}"))?;
    file.write_all(&chunk)
        .map_err(|error| format!("Impossibile scrivere il file allegato: {error}"))?;
    upload.bytes_written = new_size;
    Ok(())
}

#[tauri::command]
fn finish_player_media_upload(
    uploads: State<'_, PendingMediaUploads>,
    upload_id: String,
) -> Result<String, String> {
    let upload = uploads
        .0
        .lock()
        .map_err(|_| "Stato caricamento media non disponibile.".to_string())?
        .remove(&upload_id)
        .ok_or_else(|| "Caricamento media non trovato.".to_string())?;
    if upload.bytes_written == 0 {
        let _ = fs::remove_file(upload.path);
        return Err("Il file selezionato è vuoto.".into());
    }
    Ok(upload.relative_path)
}

#[tauri::command]
fn cancel_player_media_upload(
    uploads: State<'_, PendingMediaUploads>,
    upload_id: String,
) -> Result<(), String> {
    if let Some(upload) = uploads
        .0
        .lock()
        .map_err(|_| "Stato caricamento media non disponibile.".to_string())?
        .remove(&upload_id)
    {
        fs::remove_file(upload.path)
            .map_err(|error| format!("Impossibile rimuovere il file temporaneo: {error}"))?;
    }
    Ok(())
}

#[tauri::command]
fn remove_player_media_file(app: tauri::AppHandle, relative_path: String) -> Result<(), String> {
    let relative = Path::new(&relative_path);
    if relative.is_absolute()
        || relative.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        })
        || !relative.starts_with("player-media")
    {
        return Err("Percorso dell’allegato non valido.".into());
    }
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    let path = app_data.join(relative);
    if path.exists() {
        fs::remove_file(path)
            .map_err(|error| format!("Impossibile rimuovere l’allegato: {error}"))?;
    }
    Ok(())
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "giocatori e ruoli",
            sql: include_str!("../migrations/001_giocatori.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "database scouting completo",
            sql: include_str!("../migrations/002_scouting.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "storico dati di mercato giocatori",
            sql: include_str!("../migrations/003_player_market_snapshots.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "valori numerici per ricerca e filtri giocatori",
            sql: include_str!("../migrations/004_player_search_values.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "ruoli semplificati per scouting",
            sql: include_str!("../migrations/005_simplified_roles.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "valutazioni attuali e prospettiche giocatori",
            sql: include_str!("../migrations/006_player_ratings.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "allegati multimediali giocatori",
            sql: include_str!("../migrations/007_player_media.sql"),
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .manage(PendingMediaUploads::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:scouting.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            greet,
            begin_player_media_upload,
            append_player_media_chunk,
            finish_player_media_upload,
            cancel_player_media_upload,
            remove_player_media_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
