use tauri_plugin_autostart::ManagerExt;

use crate::persistence::Database;

/// Earlier names of the app, which named its startup entry, newest first.
#[cfg(windows)]
const PREVIOUS_NAMES: [&str; 2] = ["DB Live Downloader", "Live Downloader"];
#[cfg(windows)]
const RUN_KEY: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Run";
/// Where Windows remembers entries switched off in Task Manager or Settings.
#[cfg(windows)]
const APPROVED_KEY: &str =
    r"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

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
    #[cfg(windows)]
    for previous in PREVIOUS_NAMES {
        move_startup_entry(
            &winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER),
            previous,
            &app.package_info().name,
        )
        .map_err(|error| error.to_string())?;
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

/// Renames the startup entry, keeping whether it was switched off in Windows.
#[cfg(windows)]
fn move_startup_entry(root: &winreg::RegKey, from: &str, to: &str) -> std::io::Result<()> {
    use winreg::enums::{KEY_READ, KEY_WRITE};

    let Ok(run) = root.open_subkey_with_flags(RUN_KEY, KEY_READ | KEY_WRITE) else {
        return Ok(());
    };
    let Ok(command) = run.get_raw_value(from) else {
        return Ok(());
    };
    // An entry that already has the new name wins, with its own on/off state.
    let replace = run.get_raw_value(to).is_err();
    if let Ok(approved) = root.open_subkey_with_flags(APPROVED_KEY, KEY_READ | KEY_WRITE) {
        if let Ok(state) = approved.get_raw_value(from) {
            if replace {
                approved.set_raw_value(to, &state)?;
            }
            approved.delete_value(from)?;
        }
    }
    if replace {
        run.set_raw_value(to, &command)?;
    }
    run.delete_value(from)
}

/// The plugin reports a missing entry and one switched off in Windows alike.
fn startup_entry_exists(name: &str) -> bool {
    #[cfg(windows)]
    {
        winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
            .open_subkey(RUN_KEY)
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

    #[cfg(windows)]
    #[test]
    fn renames_the_startup_entry_and_keeps_it_switched_off() {
        // A private registry file, so the test never touches the user's entries.
        let hive = std::env::temp_dir().join(format!("simple-stream-rec-{}", uuid::Uuid::new_v4()));
        {
            let root = winreg::RegKey::load_app_key(&hive, true).unwrap();
            let run = root.create_subkey(RUN_KEY).unwrap().0;
            let approved = root.create_subkey(APPROVED_KEY).unwrap().0;
            let switched_off = winreg::RegValue {
                bytes: vec![3, 0, 0, 0],
                vtype: winreg::enums::REG_BINARY,
            };
            run.set_value("Old", &"app.exe --background").unwrap();
            run.set_value("Other", &"other.exe").unwrap();
            approved.set_raw_value("Old", &switched_off).unwrap();
            run.set_value("Older", &"stale.exe").unwrap();
            let switched_on = winreg::RegValue {
                bytes: vec![2, 0, 0, 0],
                vtype: winreg::enums::REG_BINARY,
            };
            approved.set_raw_value("Older", &switched_on).unwrap();

            // The second pass has nothing left to move.
            for previous in ["Old", "Older", "Old", "Older"] {
                move_startup_entry(&root, previous, "New").unwrap();
            }

            let command: String = run.get_value("New").unwrap();
            assert_eq!(command, "app.exe --background");
            assert_eq!(approved.get_raw_value("New").unwrap(), switched_off);
            assert!(run.get_raw_value("Old").is_err());
            assert!(run.get_raw_value("Older").is_err());
            assert!(approved.get_raw_value("Old").is_err());
            assert!(run.get_raw_value("Other").is_ok());
        }
        for suffix in ["", ".LOG1", ".LOG2"] {
            let _ = std::fs::remove_file(format!("{}{suffix}", hive.display()));
        }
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
