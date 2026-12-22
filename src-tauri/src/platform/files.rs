use std::path::{Path, PathBuf};

const RESERVED_NAMES: [&str; 4] = ["CON", "PRN", "AUX", "NUL"];

/// Checks a file name without extension against the Windows naming rules.
fn valid_file_stem(name: &str) -> Result<&str, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("Enter a file name.".to_owned());
    }
    if name.contains(['<', '>', ':', '"', '/', '\\', '|', '?', '*'])
        || name.contains(char::is_control)
    {
        return Err(
            "A file name cannot contain any of these characters: \\ / : * ? \" < > |".into(),
        );
    }
    let device = name.split('.').next().unwrap_or(name).trim_end();
    let numbered_device = device.len() == 4
        && device.is_char_boundary(3)
        && ["COM", "LPT"]
            .iter()
            .any(|prefix| device[..3].eq_ignore_ascii_case(prefix))
        && device.ends_with(|digit: char| digit.is_ascii_digit());
    if numbered_device
        || RESERVED_NAMES
            .iter()
            .any(|reserved| device.eq_ignore_ascii_case(reserved))
    {
        return Err("Windows reserves that file name. Choose another one.".to_owned());
    }
    Ok(name)
}

/// Renames a file inside its folder, keeping the extension, and never replaces
/// another file. Returns the new path.
pub fn rename_file(path: &Path, name: &str) -> Result<PathBuf, String> {
    let mut file_name = valid_file_stem(name)?.to_owned();
    if let Some(extension) = path.extension() {
        file_name.push('.');
        file_name.push_str(&extension.to_string_lossy());
    }
    let renamed = path.with_file_name(&file_name);
    if renamed == path {
        return Ok(renamed);
    }
    // Windows treats names that differ only in case as the same file.
    let same_file = path.file_name().is_some_and(|current| {
        current.to_string_lossy().to_lowercase() == file_name.to_lowercase()
    });
    if !same_file && renamed.exists() {
        return Err("A file with that name already exists.".to_owned());
    }
    std::fs::rename(path, &renamed).map_err(|error| match error.raw_os_error() {
        Some(32) => "The file is in use by another program.".to_owned(),
        _ => format!("Could not rename the recording: {error}"),
    })?;
    Ok(renamed)
}

/// Moves files to the Recycle Bin. Windows itself asks before permanently
/// deleting a file the Recycle Bin cannot hold, so callers must check which
/// files are gone afterwards.
#[cfg(windows)]
pub fn recycle_files(paths: &[PathBuf], owner: isize) -> Result<(), String> {
    use windows::{
        core::HSTRING,
        Win32::{
            Foundation::HWND,
            System::Com::{
                CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL,
                COINIT_APARTMENTTHREADED,
            },
            UI::Shell::{
                FileOperation, IFileOperation, IShellItem, SHCreateItemFromParsingName,
                FOFX_RECYCLEONDELETE, FOF_ALLOWUNDO, FOF_NOCONFIRMATION, FOF_WANTNUKEWARNING,
            },
        },
    };

    struct ComApartment;
    impl Drop for ComApartment {
        fn drop(&mut self) {
            unsafe { CoUninitialize() }
        }
    }

    if paths.is_empty() {
        return Ok(());
    }
    let recycle = || -> windows::core::Result<()> {
        unsafe {
            CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()?;
            let _apartment = ComApartment;
            let operation: IFileOperation = CoCreateInstance(&FileOperation, None, CLSCTX_ALL)?;
            operation.SetOperationFlags(
                FOF_ALLOWUNDO | FOFX_RECYCLEONDELETE | FOF_NOCONFIRMATION | FOF_WANTNUKEWARNING,
            )?;
            operation.SetOwnerWindow(HWND(owner as *mut _))?;
            for path in paths {
                let item: IShellItem =
                    SHCreateItemFromParsingName(&HSTRING::from(path.as_path()), None)?;
                operation.DeleteItem(&item, None)?;
            }
            operation.PerformOperations()
        }
    };
    // A thread of its own is certain to accept the COM apartment it needs.
    std::thread::scope(|scope| scope.spawn(recycle).join())
        .map_err(|_| "Could not delete the recording: the operation stopped".to_owned())?
        .map_err(|error| format!("Could not delete the recording: {}", error.message()))
}

#[cfg(not(windows))]
pub fn recycle_files(_paths: &[PathBuf], _owner: isize) -> Result<(), String> {
    Err("Deleting recordings is supported on Windows only.".to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TemporaryDirectory(PathBuf);
    impl TemporaryDirectory {
        fn new() -> Self {
            let path = std::env::temp_dir()
                .join(format!("simple-stream-rec-files-{}", uuid::Uuid::new_v4()));
            std::fs::create_dir_all(&path).expect("temporary directory");
            Self(path)
        }
        fn file(&self, name: &str) -> PathBuf {
            let path = self.0.join(name);
            std::fs::write(&path, name).expect("temporary file");
            path
        }
    }
    impl Drop for TemporaryDirectory {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn renames_a_recording_and_keeps_its_extension() {
        let directory = TemporaryDirectory::new();
        let original = directory.file("example - 01-02-2026.mp4");
        let renamed = rename_file(&original, " Finals v1.5 ").expect("file should be renamed");
        assert_eq!(renamed, directory.0.join("Finals v1.5.mp4"));
        assert!(renamed.is_file() && !original.exists());
        let recased = rename_file(&renamed, "finals v1.5").expect("case should change");
        assert!(recased.is_file());
    }

    #[test]
    fn never_replaces_another_file() {
        let directory = TemporaryDirectory::new();
        let first = directory.file("first.mp4");
        let second = directory.file("second.mp4");
        assert!(rename_file(&first, "SECOND").is_err());
        assert_eq!(std::fs::read(&first).expect("first"), b"first.mp4");
        assert_eq!(std::fs::read(&second).expect("second"), b"second.mp4");
    }

    #[test]
    fn rejects_names_windows_cannot_store_or_that_leave_the_folder() {
        for name in [
            "",
            "  ",
            "..\\secret",
            "a/b",
            "what?",
            "C:x",
            "nul",
            "COM1.live",
            "a\nb",
        ] {
            assert!(
                valid_file_stem(name).is_err(),
                "{name:?} should be rejected"
            );
        }
        for name in ["Console", "COM", "Ação ao vivo", "éCOM", "v1.0"] {
            assert!(valid_file_stem(name).is_ok(), "{name:?} should be accepted");
        }
    }

    #[test]
    #[cfg(windows)]
    #[ignore = "puts a small file in the Recycle Bin of whoever runs it"]
    fn recycles_only_the_given_files() {
        let directory = TemporaryDirectory::new();
        let gone = directory.file("recycled.txt");
        let kept = directory.file("kept.txt");
        recycle_files(std::slice::from_ref(&gone), 0).expect("file should be recycled");
        assert!(!gone.exists() && kept.is_file());
    }
}
