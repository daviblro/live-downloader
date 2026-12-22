use tauri_plugin_autostart::ManagerExt;

use crate::persistence::Database;

#[derive(Debug, PartialEq)]
enum StartupSync {
    Nothing,
    /// Put the missing Windows startup entry back.
    Register,
    /// Follow a choice the user made in Windows.
    Save(bool),
}

/// `registered`: the startup entry exists. `enabled`: it exists and was not
/// switched off in Task Manager or Windows Settings.
fn startup_sync(saved: bool, registered: bool, enabled: bool) -> StartupSync {
    match (saved, registered) {
        (true, false) => StartupSync::Register,
        (_, true) if saved != enabled => StartupSync::Save(enabled),
        _ => StartupSync::Nothing,
    }
}

/// Makes the Windows startup entry and the "Start with Windows" setting agree.
///
/// The uninstaller, which also runs when a downloaded installer replaces an
/// older version, deletes the entry while the setting stays on.
pub fn sync_start_with_windows(app: &tauri::AppHandle, database: &Database) -> Result<(), String> {
    // Development builds share the settings and the entry name with the
    // installed app, and must not register their own executable.
    if cfg!(debug_assertions) {
        return Ok(());
    }
    let mut settings = database.settings()?;
    let autolaunch = app.autolaunch();
    let enabled = autolaunch.is_enabled().map_err(|error| error.to_string())?;
    let registered = enabled || startup_entry_exists(&app.package_info().name);
    match startup_sync(settings.start_with_windows, registered, enabled) {
        StartupSync::Nothing => Ok(()),
        StartupSync::Register => autolaunch.enable().map_err(|error| error.to_string()),
        StartupSync::Save(enabled) => {
            settings.start_with_windows = enabled;
            database.save_settings(&settings)
        }
    }
}

/// The plugin reports a missing entry and one switched off in Windows alike.
fn startup_entry_exists(name: &str) -> bool {
    #[cfg(windows)]
    {
        winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
            .open_subkey(r"SOFTWARE\Microsoft\Windows\CurrentVersion\Run")
            .and_then(|key| key.get_raw_value(name))
            .is_ok()
    }
    #[cfg(not(windows))]
    {
        let _ = name;
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn restores_a_startup_entry_removed_by_a_reinstall() {
        assert_eq!(startup_sync(true, false, false), StartupSync::Register);
    }

    #[test]
    fn follows_a_startup_choice_made_in_windows() {
        assert_eq!(startup_sync(true, true, false), StartupSync::Save(false));
        assert_eq!(startup_sync(false, true, true), StartupSync::Save(true));
    }

    #[test]
    fn leaves_matching_startup_state_alone() {
        assert_eq!(startup_sync(true, true, true), StartupSync::Nothing);
        assert_eq!(startup_sync(false, false, false), StartupSync::Nothing);
        assert_eq!(startup_sync(false, true, false), StartupSync::Nothing);
    }
}
