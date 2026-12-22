use std::path::{Path, PathBuf};

use tauri::State;
use tauri_plugin_opener::OpenerExt;

use crate::{
    app::AppState,
    domain::{RecordingJob, RecordingState},
    platform::{
        files::{recycle_files, rename_file},
        shell::{open_directory, reveal_file},
    },
};

#[tauri::command]
pub async fn list_history(
    limit: Option<usize>,
    offset: Option<usize>,
    state: State<'_, AppState>,
) -> Result<Vec<RecordingJob>, String> {
    let settings = state.database.settings()?;
    let _ = state
        .engine
        .reconcile_output_paths(Path::new(&settings.download_directory));
    state
        .database
        .list_jobs_page(limit.unwrap_or(50).clamp(1, 200), offset.unwrap_or(0))
}

/// Size of the file an active recording is writing, for the live inspector.
#[tauri::command]
pub async fn active_recording_size(
    job_id: String,
    state: State<'_, AppState>,
) -> Result<Option<u64>, String> {
    Ok(state.engine.active_output_size(&job_id))
}

#[tauri::command]
pub async fn clear_history(state: State<'_, AppState>) -> Result<usize, String> {
    state.database.clear_history()
}

#[tauri::command]
pub async fn open_download_directory(state: State<'_, AppState>) -> Result<(), String> {
    let settings = state.database.settings()?;
    open_directory(Path::new(&settings.download_directory))
}

/// Finds the file of a recording that is no longer being written.
fn recording_file(job_id: &str, state: &AppState) -> Result<PathBuf, String> {
    let find_job = || {
        state
            .database
            .job(job_id)?
            .ok_or_else(|| "That recording no longer exists.".to_owned())
    };
    let mut job = find_job()?;
    if job.output_path.is_none() {
        let settings = state.database.settings()?;
        let _ = state
            .engine
            .reconcile_output_paths(Path::new(&settings.download_directory));
        job = find_job()?;
    }
    let path = job
        .output_path
        .map(PathBuf::from)
        .ok_or_else(|| "The recording file has not been located yet.".to_owned())?;
    if !path.is_file() {
        return Err("The recording file has been deleted.".to_owned());
    }
    Ok(path)
}

#[tauri::command]
pub async fn reveal_recording(job_id: String, state: State<'_, AppState>) -> Result<(), String> {
    reveal_file(&recording_file(&job_id, &state)?)
}

/// Opens the recording in the user's default video player.
#[tauri::command]
pub async fn open_recording(
    job_id: String,
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let path = recording_file(&job_id, &state)?;
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|error| format!("Could not open the recording: {error}"))
}

#[tauri::command]
pub async fn rename_recording(
    job_id: String,
    name: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let job = state.database.job(&job_id)?;
    if job.is_some_and(|job| job.state == RecordingState::Recording) {
        return Err("Stop the recording before changing its file.".to_owned());
    }
    let path = recording_file(&job_id, &state)?;
    let renamed = rename_file(&path, &name)?;
    let saved = state
        .database
        .set_job_output_path(&job_id, &renamed.to_string_lossy());
    if saved.is_err() {
        // The list would lose track of the file, so put the old name back.
        let _ = std::fs::rename(&renamed, &path);
    }
    saved
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeletedRecordings {
    deleted: usize,
    /// Still listed because Windows or the user kept the file.
    kept: usize,
}

/// Moves recording files to the Recycle Bin and drops them from the list.
#[tauri::command]
pub async fn delete_recordings(
    job_ids: Vec<String>,
    window: tauri::WebviewWindow,
    state: State<'_, AppState>,
) -> Result<DeletedRecordings, String> {
    let mut jobs = Vec::with_capacity(job_ids.len());
    for id in &job_ids {
        if let Some(job) = state.database.job(id)? {
            if job.state != RecordingState::Recording {
                jobs.push(job);
            }
        }
    }
    let files: Vec<PathBuf> = jobs
        .iter()
        .filter(|job| job.file_exists)
        .filter_map(|job| job.output_path.as_ref().map(PathBuf::from))
        .collect();
    #[cfg(windows)]
    let owner = window.hwnd().map_or(0, |handle| handle.0 as isize);
    #[cfg(not(windows))]
    let owner = {
        let _ = window;
        0
    };
    let outcome = tauri::async_runtime::spawn_blocking(move || recycle_files(&files, owner))
        .await
        .map_err(|error| error.to_string())?;

    let deleted_ids: Vec<&str> = jobs
        .iter()
        .filter(|job| {
            job.output_path
                .as_deref()
                .map_or(true, |path| !Path::new(path).is_file())
        })
        .map(|job| job.id.as_str())
        .collect();
    let deleted = state.database.remove_jobs(&deleted_ids)?;
    if deleted == 0 {
        outcome?;
    }
    Ok(DeletedRecordings {
        deleted,
        kept: jobs.len() - deleted_ids.len(),
    })
}

/// Drops finished recordings from the list and keeps their files.
#[tauri::command]
pub async fn remove_recordings(
    job_ids: Vec<String>,
    state: State<'_, AppState>,
) -> Result<usize, String> {
    let ids: Vec<&str> = job_ids.iter().map(String::as_str).collect();
    state.database.remove_jobs(&ids)
}
