use std::path::{Path, PathBuf};

use tauri::State;
use tauri_plugin_autostart::ManagerExt as AutostartManagerExt;

use tauri_plugin_dialog::DialogExt;

use crate::{
    app::{localize_tray, AppState},
    domain::AppSettings,
};

/// What the user is choosing in the native Windows picker.
#[derive(Debug, Clone, Copy, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PathKind {
    Folder,
    Executable,
}

/// Opens the native picker. Returns `None` when the user cancels.
#[tauri::command]
pub async fn pick_path(
    kind: PathKind,
    current: Option<String>,
    window: tauri::WebviewWindow,
) -> Result<Option<String>, String> {
    let mut dialog = window.dialog().file().set_parent(&window);
    if let Some(directory) = current
        .as_deref()
        .map(Path::new)
        .and_then(|path| path.ancestors().find(|ancestor| ancestor.is_dir()))
    {
        dialog = dialog.set_directory(directory);
    }
    let (sender, receiver) = tokio::sync::oneshot::channel();
    let respond = move |path| {
        let _ = sender.send(path);
    };
    match kind {
        PathKind::Folder => dialog.pick_folder(respond),
        PathKind::Executable => dialog.add_filter("yt-dlp", &["exe"]).pick_file(respond),
    }
    let Some(path) = receiver.await.ok().flatten() else {
        return Ok(None);
    };
    path.into_path()
        .map(|path| Some(path.to_string_lossy().into_owned()))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn update_settings(
    mut settings: AppSettings,
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<AppSettings, String> {
    if settings.download_directory.trim().is_empty() {
        return Err("Choose a download directory.".to_owned());
    }
    if !(30..=86_400).contains(&settings.probe_interval_seconds) {
        return Err("Check the streams every 30 to 86400 seconds.".to_owned());
    }
    if !(1..=16).contains(&settings.max_concurrent_recordings) {
        return Err("Allow between 1 and 16 concurrent recordings.".to_owned());
    }
    let previous = state.database.settings()?;
    settings.external_ytdlp_path = settings
        .external_ytdlp_path
        .map(|path| path.trim().to_owned())
        .filter(|path| !path.is_empty());
    if let Some(path) = settings.external_ytdlp_path.as_deref() {
        let changed = previous.external_ytdlp_path.as_deref() != Some(path);
        if changed && !Path::new(path).is_file() {
            return Err(format!(
                "The configured yt-dlp executable was not found at {path}"
            ));
        }
    }
    std::fs::create_dir_all(PathBuf::from(&settings.download_directory))
        .map_err(|error| format!("Could not create the download directory: {error}"))?;
    let autolaunch = app.autolaunch();
    let was_enabled = autolaunch.is_enabled().map_err(|error| error.to_string())?;
    if settings.start_with_windows != was_enabled {
        if settings.start_with_windows {
            autolaunch.enable()
        } else {
            autolaunch.disable()
        }
        .map_err(|error| error.to_string())?;
    }
    if let Err(error) = state.database.save_settings(&settings) {
        if settings.start_with_windows != was_enabled {
            let _ = if was_enabled {
                autolaunch.enable()
            } else {
                autolaunch.disable()
            };
        }
        return Err(error);
    }
    if previous.locale != settings.locale {
        localize_tray(&app, settings.locale);
    }
    state
        .engine
        .settings_changed(previous.probe_interval_seconds != settings.probe_interval_seconds);
    Ok(settings)
}
