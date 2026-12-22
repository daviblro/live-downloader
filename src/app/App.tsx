import { X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ToastContainer, toast, type Theme } from "react-toastify";
import { HelpPage } from "../features/help/components/HelpPage";
import { OverviewPage } from "../features/monitoring/components/OverviewPage";
import { HistoryPage } from "../features/recordings/components/HistoryPage";
import { SettingsPage } from "../features/settings/components/SettingsPage";
import {
  ReleaseNotice,
  type UpdateInstallState,
} from "../features/updates/components/ReleaseNotice";
import { releasesPageUrl, useAvailableRelease } from "../features/updates/useAvailableRelease";
import { AddStreamDialog } from "../features/watch-targets/components/AddStreamDialog";
import { WatchListPage } from "../features/watch-targets/components/WatchListPage";
import { useConfirm } from "../shared/components/ConfirmDialog";
import type { AppSettings, BootstrapPayload, WatchTarget } from "../shared/contracts";
import { errorText, I18nProvider, translations, useI18n } from "../shared/i18n";
import { applyAppearance, readAppearance } from "../shared/lib/appearance";
import { api, isDesktop } from "../shared/tauri/client";
import { Sidebar, type View } from "./layout/Sidebar";
import { StartupError } from "./StartupError";
import { useAppData } from "./useAppData";

const issuesPageUrl = "https://github.com/daviblro/live-downloader/issues/new/choose";

type Appearance = Pick<AppSettings, "locale" | "theme">;
type AppData = ReturnType<typeof useAppData>;

function useToastTheme(theme: AppSettings["theme"]): Theme {
  const [systemTheme, setSystemTheme] = useState<Theme>(() =>
    window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark",
  );
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: light)");
    const updateTheme = () => setSystemTheme(mediaQuery.matches ? "light" : "dark");
    mediaQuery.addEventListener("change", updateTheme);
    return () => mediaQuery.removeEventListener("change", updateTheme);
  }, []);
  return theme === "system" ? systemTheme : theme;
}

export default function App() {
  const data = useAppData();
  const [preview, setPreview] = useState<Partial<Appearance>>({});
  const { locale, theme } = { ...(data.payload?.settings ?? readAppearance()), ...preview };
  const t = translations[locale];
  const toastTheme = useToastTheme(theme);

  useEffect(() => applyAppearance({ locale, theme }), [locale, theme]);

  return (
    <I18nProvider locale={locale}>
      {data.payload ? (
        <Workspace
          payload={data.payload}
          refresh={data.refresh}
          updatePreview={data.updatePreview}
          onAppearancePreview={setPreview}
        />
      ) : data.failure !== null ? (
        <StartupError reason={data.failure} onRetry={() => void data.load()} />
      ) : (
        <div className="loading-layer" role="status">
          {t.overview.starting}
        </div>
      )}
      <ToastContainer
        aria-label={t.toast.notifications}
        autoClose={5_000}
        closeButton={({ closeToast }) => (
          <button
            type="button"
            className="toast-close-button"
            onClick={closeToast}
            aria-label={t.toast.close}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
        closeOnClick
        newestOnTop
        pauseOnFocusLoss
        pauseOnHover
        position="bottom-right"
        theme={toastTheme}
      />
    </I18nProvider>
  );
}

function Workspace({
  payload,
  refresh,
  updatePreview,
  onAppearancePreview,
}: Pick<AppData, "refresh" | "updatePreview"> & {
  payload: BootstrapPayload;
  onAppearancePreview: (change: (current: Partial<Appearance>) => Partial<Appearance>) => void;
}) {
  const { translation: t } = useI18n();
  const { engine, targets } = payload;
  const [view, setView] = useState<View>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ target?: WatchTarget } | null>(null);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const { confirm, confirmation } = useConfirm();
  const { release, dismiss } = useAvailableRelease();
  const [updateInstallState, setUpdateInstallState] = useState<UpdateInstallState>({
    phase: "idle",
  });
  const selected = targets.find((target) => target.id === selectedId) ?? targets[0] ?? null;

  const showError = useCallback(
    (reason: unknown) =>
      void toast.error(errorText(reason, t), { autoClose: false, closeOnClick: false }),
    [t],
  );

  /** Runs a command and reports the outcome. Resolves to whether it worked. */
  async function attempt(work: () => Promise<unknown>, success?: string): Promise<boolean> {
    try {
      await work();
    } catch (reason) {
      showError(reason);
      return false;
    }
    if (success) toast.success(success);
    return true;
  }

  /** Same, for commands that change app data and need a reload. */
  const run = (work: () => Promise<unknown>, success?: string) =>
    attempt(async () => {
      await work();
      await refresh();
    }, success);

  const updatePreviewTarget = (id: string, changes: Partial<WatchTarget>) =>
    updatePreview((current) => ({
      ...current,
      targets: current.targets.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }));

  // Rejects on failure so the settings page can keep the edits and explain.
  const saveSettings = async (settings: AppSettings) => {
    if (isDesktop) {
      await api.updateSettings(settings);
      await refresh();
    } else updatePreview((current) => ({ ...current, settings }));
    onAppearancePreview(() => ({}));
    toast.success(translations[settings.locale].toast.settingsSaved);
  };

  const addStream = async (input: { name: string; url: string }) => {
    if (isDesktop) {
      const added = await api.addTarget(input);
      setSelectedId(added.id);
      await refresh();
    } else {
      const id = crypto.randomUUID();
      setSelectedId(id);
      updatePreview((current) => ({
        ...current,
        targets: [
          ...current.targets,
          {
            ...input,
            id,
            enabled: true,
            state: "Watching",
            statusDetail: "Waiting for live stream",
            nextCheckAt: new Date(Date.now() + 300_000).toISOString(),
            lastCheckedAt: null,
            lastRecordingAt: null,
            activeJobId: null,
            createdAt: new Date().toISOString(),
            providerUserId: null,
            avatarUrl: null,
          },
        ],
        engine: { ...current.engine, enabledTargets: current.engine.enabledTargets + 1 },
      }));
    }
    toast.success(
      engine.running ? t.toast.added(input.name) : t.toast.addedWhilePaused(input.name),
    );
  };

  const editStream = async (target: WatchTarget, input: { name: string; url: string }) => {
    if (isDesktop) {
      await api.updateTarget({ id: target.id, enabled: target.enabled, ...input });
      await refresh();
    } else updatePreviewTarget(target.id, input);
    toast.success(t.toast.updated(input.name));
  };

  const openLink = (url: string) =>
    void attempt(async () => {
      if (isDesktop) await api.openUrl(url);
      else window.open(url, "_blank", "noopener,noreferrer");
    });
  const openDownloads = () =>
    void attempt(async () => {
      if (isDesktop) await api.openDownloads();
    });
  const revealRecording = (jobId: string) =>
    void attempt(async () => {
      if (isDesktop) await api.revealRecording(jobId);
    });

  const installUpdate = async () => {
    const active = engine.activeRecordings;
    if (
      active > 0 &&
      !(await confirm({
        title: t.confirm.updateTitle,
        body: t.confirm.updateBody(active),
        confirmLabel: t.confirm.update,
      }))
    )
      return;
    let total: number | null = null;
    let received = 0;
    setUpdateInstallState({ phase: "downloading", percent: null });
    try {
      await api.installUpdate((progress) => {
        if (progress.event === "started") total = progress.contentLength;
        else if (progress.event === "progress") {
          received += progress.chunkLength;
          setUpdateInstallState({
            phase: "downloading",
            percent: total ? Math.min(100, Math.floor((received * 100) / total)) : null,
          });
        } else setUpdateInstallState({ phase: "installing" });
      });
    } catch (reason) {
      setUpdateInstallState({ phase: "failed", message: errorText(reason, t) });
    }
  };

  const pauseAll = async () => {
    const active = engine.activeRecordings;
    if (
      active > 0 &&
      !(await confirm({
        title: t.confirm.pauseAllTitle,
        body: t.confirm.pauseAllBody(active),
        confirmLabel: t.confirm.pauseAndStop,
      }))
    )
      return;
    await run(
      async () => {
        if (isDesktop) await api.pauseAll();
        else
          updatePreview((current) => ({
            ...current,
            engine: { ...current.engine, running: false },
          }));
      },
      active > 0 ? t.toast.monitoringPausedStopping : t.toast.monitoringPaused,
    );
  };
  const resumeAll = () =>
    void run(async () => {
      if (isDesktop) await api.startEngine();
      else
        updatePreview((current) => ({ ...current, engine: { ...current.engine, running: true } }));
    }, t.toast.monitoringResumed);

  const checkNow = (target: WatchTarget) =>
    void run(async () => {
      if (isDesktop) await api.checkNow(target.id);
    }, t.toast.checking(target.name));
  const stopJob = (jobId: string) =>
    void run(async () => {
      if (isDesktop) await api.stopRecording(jobId);
    }, t.toast.recordingStopping);

  const clearHistory = async () => {
    const confirmed = await confirm({
      title: t.confirm.clearHistoryTitle,
      body: t.confirm.clearHistoryBody,
      confirmLabel: t.history.clearHistory,
    });
    if (!confirmed) return false;
    return run(async () => {
      if (isDesktop) await api.clearHistory();
      else
        updatePreview((current) => ({
          ...current,
          jobs: current.jobs.filter((job) => job.state === "Recording"),
        }));
    }, t.toast.historyCleared);
  };

  const removeTarget = async (target: WatchTarget) => {
    const confirmed = await confirm({
      title: t.confirm.removeTitle(target.name),
      body: target.state === "Recording" ? t.confirm.removeRecordingBody : t.confirm.removeBody,
      confirmLabel: t.confirm.remove,
    });
    if (!confirmed) return;
    await run(async () => {
      if (isDesktop) await api.removeTarget(target.id);
      else
        updatePreview((current) => ({
          ...current,
          targets: current.targets.filter((item) => item.id !== target.id),
        }));
    }, t.toast.removed(target.name));
  };

  const toggleTarget = async (target: WatchTarget) => {
    if (
      target.enabled &&
      target.state === "Recording" &&
      !(await confirm({
        title: t.confirm.pauseSourceTitle(target.name),
        body: t.confirm.pauseSourceBody,
        confirmLabel: t.confirm.pauseAndStop,
      }))
    )
      return;
    const { id, name, url, enabled } = target;
    await run(async () => {
      if (isDesktop) await api.updateTarget({ id, name, url, enabled: !enabled });
      else updatePreviewTarget(id, { enabled: !enabled, state: "Watching", activeJobId: null });
    });
  };

  const importLegacy = async () => {
    try {
      const { imported, skipped } = await api.importLegacy();
      await refresh();
      toast.success(t.toast.legacyImported(imported, skipped));
    } catch (reason) {
      showError(reason);
    }
  };

  const navigate = async (nextView: View) => {
    if (nextView === view) return;
    if (
      settingsDirty &&
      !(await confirm({
        title: t.confirm.discardTitle,
        body: t.confirm.discardBody,
        confirmLabel: t.confirm.discard,
        cancelLabel: t.confirm.keepEditing,
      }))
    )
      return;
    onAppearancePreview(() => ({}));
    setView(nextView);
  };

  const edit = (target: WatchTarget) => setDialog({ target });
  const toggle = (target: WatchTarget) => void toggleTarget(target);

  return (
    <div className="app-shell">
      <Sidebar
        active={view}
        onNavigate={(nextView) => void navigate(nextView)}
        onOpenDownloads={openDownloads}
        downloadDirectory={payload.settings.downloadDirectory}
        diskUsage={payload.diskUsage}
      />
      <main className="main-content">
        {view === "overview" && (
          <>
            {release && (
              <ReleaseNotice
                release={release}
                installState={updateInstallState}
                onInstall={() => void installUpdate()}
                onOpen={() => openLink(release.url || releasesPageUrl)}
                onDismiss={dismiss}
              />
            )}
            <OverviewPage
              payload={payload}
              selected={selected}
              onAdd={() => setDialog({})}
              onCheck={checkNow}
              onEdit={edit}
              onImportLegacy={() => void importLegacy()}
              onOpenDownloads={openDownloads}
              onPauseAll={() => void pauseAll()}
              onResumeAll={resumeAll}
              onSelect={(target) => setSelectedId(target.id)}
              onStop={stopJob}
              onToggle={toggle}
            />
          </>
        )}
        {view === "watch-list" && (
          <WatchListPage
            targets={targets}
            monitoring={engine.running}
            onAdd={() => setDialog({})}
            actions={{
              onCheck: checkNow,
              onEdit: edit,
              onToggle: toggle,
              onRemove: (target) => void removeTarget(target),
            }}
          />
        )}
        {view === "history" && (
          <HistoryPage
            recentJobs={payload.jobs}
            onClear={clearHistory}
            onError={showError}
            onOpenDownloads={openDownloads}
            onReveal={revealRecording}
          />
        )}
        {view === "settings" && (
          <SettingsPage
            settings={payload.settings}
            onSave={saveSettings}
            onPreview={(change) => onAppearancePreview((current) => ({ ...current, ...change }))}
            onDirtyChange={setSettingsDirty}
          />
        )}
        {view === "help" && <HelpPage onOpenIssues={() => openLink(issuesPageUrl)} />}
      </main>
      {dialog && (
        <AddStreamDialog
          target={dialog.target}
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            dialog.target ? editStream(dialog.target, input) : addStream(input)
          }
        />
      )}
      {confirmation}
    </div>
  );
}
