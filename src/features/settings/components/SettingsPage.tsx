import { Link2, Save, Unplug } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import type {
  AppSettings,
  Locale,
  TwitchDeviceAuthorization,
  TwitchStatus,
} from "../../../shared/contracts";
import { errorText, localeOptions, useI18n } from "../../../shared/i18n";
import { api, isDesktop } from "../../../shared/tauri/client";
import { NumberField } from "./NumberField";
import { PathField } from "./PathField";

interface SettingsPageProps {
  settings: AppSettings;
  onSave: (settings: AppSettings) => Promise<void>;
  /** Shows a language or theme before it is saved. */
  onPreview: (preview: Partial<Pick<AppSettings, "locale" | "theme">>) => void;
  onDirtyChange: (dirty: boolean) => void;
}

export function SettingsPage({ settings, onSave, onPreview, onDirtyChange }: SettingsPageProps) {
  const { translation: t } = useI18n();
  // Only the edited fields are kept, so background updates to the saved
  // settings never overwrite what the user is typing.
  const [edits, setEdits] = useState<Partial<AppSettings>>({});
  const draft = { ...settings, ...edits };
  const dirty = (Object.keys(edits) as Array<keyof AppSettings>).some(
    (key) => !Object.is(edits[key], settings[key]),
  );
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const [twitch, setTwitch] = useState<TwitchStatus | null>(null);
  const [twitchAuthorization, setTwitchAuthorization] = useState<TwitchDeviceAuthorization | null>(
    null,
  );
  const [twitchConnecting, setTwitchConnecting] = useState(false);
  const [twitchError, setTwitchError] = useState<string | null>(null);
  const twitchAttempt = useRef(0);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!isDesktop) {
      setTwitch({ available: false, connected: false, login: null });
      return;
    }
    void api
      .twitchStatus()
      .then(setTwitch)
      .catch((reason) => setTwitchError(String(reason)));
    return () => {
      twitchAttempt.current += 1;
    };
  }, []);
  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
    setEdits((current) => ({ ...current, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    setState("saving");
    setError(null);
    try {
      await onSave(draft);
      setEdits({});
      setState("saved");
    } catch (reason) {
      setError(t.settings.saveFailed(errorText(reason, t)));
      setState("idle");
    }
  }

  async function connectTwitch() {
    const attempt = ++twitchAttempt.current;
    setTwitchConnecting(true);
    setTwitchError(null);
    try {
      const authorization = await api.startTwitchConnect();
      if (attempt !== twitchAttempt.current) return;
      setTwitchAuthorization(authorization);
      try {
        await api.openUrl(authorization.verificationUri);
      } catch (reason) {
        if (attempt === twitchAttempt.current) setTwitchError(errorText(reason, t));
      }
      const deadline = Date.now() + authorization.expiresIn * 1000;
      while (Date.now() < deadline && attempt === twitchAttempt.current) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, Math.max(authorization.interval, 1) * 1000),
        );
        const result = await api.pollTwitchConnect(authorization.deviceCode);
        if (result.connected) {
          setTwitch({ available: true, connected: true, login: result.login });
          setTwitchAuthorization(null);
          setTwitchError(null);
          return;
        }
      }
      if (attempt === twitchAttempt.current) setTwitchError(t.settings.twitchExpired);
    } catch (reason) {
      if (attempt === twitchAttempt.current) setTwitchError(errorText(reason, t));
    } finally {
      if (attempt === twitchAttempt.current) setTwitchConnecting(false);
    }
  }

  async function disconnectTwitch() {
    twitchAttempt.current += 1;
    setTwitchConnecting(false);
    setTwitchAuthorization(null);
    setTwitchError(null);
    try {
      await api.disconnectTwitch();
      setTwitch({ available: true, connected: false, login: null });
    } catch (reason) {
      setTwitchError(errorText(reason, t));
    }
  }

  return (
    <form className="settings-panel" onSubmit={save}>
      <header className="topbar">
        <div>
          <h1>{t.settings.title}</h1>
          <p>{t.settings.description}</p>
        </div>
        <div className="save-actions">
          {dirty && <span>{t.settings.unsaved}</span>}
          <button className="primary-action" disabled={!dirty || state === "saving"}>
            <Save size={16} aria-hidden="true" />
            {state === "saving"
              ? t.common.saving
              : state === "saved" && !dirty
                ? t.common.saved
                : t.common.saveChanges}
          </button>
        </div>
      </header>
      {error && (
        <p className="form-error save-error" role="alert">
          {error}
        </p>
      )}
      <div className="settings-grid">
        <section className="settings-group">
          <h2>{t.settings.appearance}</h2>
          <label>
            {t.settings.language}
            <select
              value={draft.locale}
              onChange={(event) => {
                const locale = event.target.value as Locale;
                update("locale", locale);
                onPreview({ locale });
              }}
            >
              {localeOptions.map(({ value, nativeName }) => (
                <option key={value} value={value}>
                  {nativeName}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.settings.theme}
            <select
              value={draft.theme}
              onChange={(event) => {
                const theme = event.target.value as AppSettings["theme"];
                update("theme", theme);
                onPreview({ theme });
              }}
            >
              <option value="system">{t.settings.useWindowsSetting}</option>
              <option value="dark">{t.settings.dark}</option>
              <option value="light">{t.settings.light}</option>
            </select>
          </label>
          <label className="switch-row">
            <span>
              <strong>{t.settings.notifications}</strong>
              <small>{t.settings.notificationsDescription}</small>
            </span>
            <input
              type="checkbox"
              checked={draft.notificationsEnabled}
              onChange={(event) => update("notificationsEnabled", event.target.checked)}
            />
          </label>
        </section>
        <section className="settings-group twitch-settings">
          <h2>{t.settings.twitch}</h2>
          <p>{t.settings.twitchDescription}</p>
          <div className="twitch-connection-state">
            <span className={twitch?.connected ? "connected" : ""} aria-hidden="true" />
            <strong>
              {twitch?.connected
                ? t.settings.twitchConnectedAs(twitch.login ?? "Twitch")
                : twitch?.available === false
                  ? t.settings.twitchUnavailable
                  : t.settings.twitchDisconnected}
            </strong>
          </div>
          {twitchAuthorization && (
            <div className="twitch-activation" role="status">
              <span>{t.settings.activationCode}</span>
              <strong>{twitchAuthorization.userCode}</strong>
              <small>{t.settings.waitingForTwitch}</small>
            </div>
          )}
          {twitch?.connected ? (
            <button type="button" className="secondary-action" onClick={disconnectTwitch}>
              <Unplug size={16} />
              {t.settings.disconnectTwitch}
            </button>
          ) : (
            <button
              type="button"
              className="secondary-action"
              onClick={connectTwitch}
              disabled={!twitch?.available || twitchConnecting}
            >
              <Link2 size={16} />
              {twitchConnecting ? t.settings.waitingForTwitch : t.settings.connectTwitch}
            </button>
          )}
          {twitchError && (
            <p className="form-error" role="alert">
              {twitchError}
            </p>
          )}
        </section>
        <section className="settings-group">
          <h2>{t.settings.recordingLibrary}</h2>
          <PathField
            label={t.settings.downloadDirectory}
            kind="folder"
            required
            value={draft.downloadDirectory}
            onChange={(value) => update("downloadDirectory", value)}
          />
          <PathField
            label={t.settings.ytdlpPath}
            description={t.settings.ytdlpDescription}
            placeholder={t.settings.ytdlpBundled}
            kind="executable"
            value={draft.externalYtdlpPath ?? ""}
            onChange={(value) => update("externalYtdlpPath", value || null)}
          />
        </section>
        <section className="settings-group">
          <h2>{t.settings.monitoring}</h2>
          <NumberField
            label={t.settings.checkEvery}
            unit={t.settings.minutes}
            min={0.5}
            max={1_440}
            step="any"
            value={draft.probeIntervalSeconds / 60}
            onChange={(minutes) => update("probeIntervalSeconds", Math.round(minutes * 60))}
          />
          <NumberField
            label={t.settings.concurrentRecordings}
            unit={t.settings.slots}
            min={1}
            max={16}
            step={1}
            value={draft.maxConcurrentRecordings}
            onChange={(value) => update("maxConcurrentRecordings", value)}
          />
        </section>
        <section className="settings-group">
          <h2>{t.settings.windowsStartup}</h2>
          <label className="switch-row">
            <span>
              <strong>{t.settings.startWithWindows}</strong>
              <small>{t.settings.startWithWindowsDescription}</small>
            </span>
            <input
              type="checkbox"
              checked={draft.startWithWindows}
              onChange={(event) => update("startWithWindows", event.target.checked)}
            />
          </label>
        </section>
      </div>
    </form>
  );
}
