use std::sync::atomic::Ordering;

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, TrayIconBuilder, TrayIconEvent},
    Manager, Wry,
};
use tauri_plugin_notification::NotificationExt;

use crate::{app::AppState, domain::Locale, persistence::Marker, platform::shell::open_directory};

struct TrayText {
    show: &'static str,
    pause: &'static str,
    resume: &'static str,
    downloads: &'static str,
    quit: &'static str,
    hidden_title: &'static str,
    hidden_body: &'static str,
}

const fn tray_text(locale: Locale) -> TrayText {
    match locale {
        Locale::English => TrayText {
            show: "Open SimpleStreamRec",
            pause: "Pause monitoring and stop recordings",
            resume: "Resume monitoring",
            downloads: "Open downloads",
            quit: "Exit SimpleStreamRec",
            hidden_title: "SimpleStreamRec is still running",
            hidden_body: "It keeps monitoring and recording from the system tray. To stop it, right-click the tray icon and choose Exit.",
        },
        Locale::PortugueseBrazil => TrayText {
            show: "Abrir o SimpleStreamRec",
            pause: "Pausar monitoramento e parar gravações",
            resume: "Retomar monitoramento",
            downloads: "Abrir downloads",
            quit: "Sair do SimpleStreamRec",
            hidden_title: "O SimpleStreamRec continua em execução",
            hidden_body: "Ele continua monitorando e gravando na bandeja do sistema. Para encerrar, clique com o botão direito no ícone da bandeja e escolha Sair.",
        },
    }
}

/// Menu items kept so their labels can follow the language setting.
struct TrayMenu {
    show: MenuItem<Wry>,
    pause: MenuItem<Wry>,
    resume: MenuItem<Wry>,
    downloads: MenuItem<Wry>,
    quit: MenuItem<Wry>,
}

pub fn localize_tray(app: &tauri::AppHandle, locale: Locale) {
    let Some(menu) = app.try_state::<TrayMenu>() else {
        return;
    };
    let text = tray_text(locale);
    let _ = menu.show.set_text(text.show);
    let _ = menu.pause.set_text(text.pause);
    let _ = menu.resume.set_text(text.resume);
    let _ = menu.downloads.set_text(text.downloads);
    let _ = menu.quit.set_text(text.quit);
}

/// Explains, once, that closing the window does not stop the app. Respects the
/// notification setting; if notifications are off it stays pending.
pub fn notify_hidden_to_tray(app: &tauri::AppHandle) {
    let state = app.state::<AppState>();
    let Ok(settings) = state.database.settings() else {
        return;
    };
    if !settings.notifications_enabled
        || !matches!(state.database.marker(Marker::TrayNotice), Ok(None))
    {
        return;
    }
    let text = tray_text(settings.locale);
    let shown = app
        .notification()
        .builder()
        .title(text.hidden_title)
        .body(text.hidden_body)
        .show();
    if shown.is_ok() {
        let _ = state.database.set_marker(Marker::TrayNotice, "shown");
    }
}

pub fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or_else(|| tauri::Error::AssetNotFound("application icon".into()))?;
    let locale = app
        .state::<AppState>()
        .database
        .settings()
        .map_or(Locale::English, |settings| settings.locale);
    let text = tray_text(locale);
    let show = MenuItem::with_id(app, "show", text.show, true, None::<&str>)?;
    let pause = MenuItem::with_id(app, "pause", text.pause, true, None::<&str>)?;
    let resume = MenuItem::with_id(app, "resume", text.resume, true, None::<&str>)?;
    let downloads = MenuItem::with_id(app, "downloads", text.downloads, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", text.quit, true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(
        app,
        &[&show, &pause, &resume, &downloads, &separator, &quit],
    )?;
    app.manage(TrayMenu {
        show,
        pause,
        resume,
        downloads,
        quit,
    });

    TrayIconBuilder::with_id("main-tray")
        .icon(icon)
        .tooltip("SimpleStreamRec")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_main_window(app),
            "pause" => {
                let engine = app.state::<AppState>().engine.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = engine.pause_all().await;
                });
            }
            "resume" => {
                let _ = app.state::<AppState>().engine.start();
            }
            "downloads" => {
                let database = app.state::<AppState>().database.clone();
                tauri::async_runtime::spawn(async move {
                    if let Ok(settings) = database.settings() {
                        let _ = open_directory(std::path::Path::new(&settings.download_directory));
                    }
                });
            }
            "quit" => {
                app.state::<AppState>()
                    .is_quitting
                    .store(true, Ordering::Relaxed);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    ..
                }
            ) {
                show_main_window(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}
