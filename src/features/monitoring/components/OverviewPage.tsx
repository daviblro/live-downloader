import { ArrowRight, FolderOpen, Import, Pause, Play, Plus, TriangleAlert } from "lucide-react";
import { Avatar } from "../../../shared/components/Avatar";
import { EmptyState } from "../../../shared/components/EmptyState";
import { StatusDot } from "../../../shared/components/StatusDot";
import type { BootstrapPayload, WatchTarget } from "../../../shared/contracts";
import { localizeRuntimeText, useI18n } from "../../../shared/i18n";
import { formatTime } from "../../../shared/lib/dates";
import { streamHost } from "../../../shared/lib/streamUrl";
import { WatchTable } from "../../watch-targets/components/WatchTable";
import { Inspector } from "./Inspector";

interface OverviewPageProps {
  payload: BootstrapPayload;
  selected: WatchTarget | null;
  onAdd: () => void;
  onCheck: (target: WatchTarget) => void;
  onEdit: (target: WatchTarget) => void;
  onOpenChannel: (target: WatchTarget) => void;
  onImportLegacy: () => void;
  onOpenDownloads: () => void;
  onPauseAll: () => void;
  onResumeAll: () => void;
  onSelect: (target: WatchTarget) => void;
  onStop: (jobId: string) => void;
  onToggle: (target: WatchTarget) => void;
}

export function OverviewPage({
  payload,
  selected,
  onAdd,
  onCheck,
  onEdit,
  onOpenChannel,
  onImportLegacy,
  onOpenDownloads,
  onPauseAll,
  onResumeAll,
  onSelect,
  onStop,
  onToggle,
}: OverviewPageProps) {
  const { locale, translation: t } = useI18n();
  const { engine, jobs, settings, targets } = payload;
  const recordings = targets.filter((target) => target.state === "Recording");
  const selectedJob = jobs.find((job) => job.id === selected?.activeJobId) ?? null;
  const nextCheck = engine.nextGlobalCheckAt
    ? formatTime(engine.nextGlobalCheckAt, locale)
    : t.overview.notScheduled;
  const toolMissing = settings.externalYtdlpPath && engine.sidecarStatus.includes("unavailable");

  return (
    <section className="overview-view">
      <header className="topbar">
        <div>
          <h1>{engine.running ? t.overview.serviceReady : t.overview.monitoringPaused}</h1>
          <p>
            <span className={engine.activeRecordings ? "recording-count" : undefined}>
              {t.overview.recordings(engine.activeRecordings)}
            </span>{" "}
            · {t.overview.watching(engine.enabledTargets)}
          </p>
        </div>
        <div className="top-actions">
          <button type="button" className="secondary-action" onClick={onOpenDownloads}>
            <FolderOpen size={16} aria-hidden="true" />
            {t.common.downloads}
          </button>
          <button type="button" className="primary-action" onClick={onAdd}>
            <Plus size={18} aria-hidden="true" />
            {t.common.addStream}
          </button>
        </div>
      </header>
      {payload.legacyConfigAvailable && (
        <button type="button" className="migration-callout" onClick={onImportLegacy}>
          <Import size={17} aria-hidden="true" />
          <span>
            <strong>{t.overview.importLegacyTitle}</strong>
            <small>{t.overview.importLegacyBody}</small>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      )}
      <div className="activity-header">
        <h2>{t.overview.activeRecordings}</h2>
        {toolMissing && (
          <span className="tool-warning">
            <TriangleAlert size={14} aria-hidden="true" />
            {localizeRuntimeText(engine.sidecarStatus, t)}
          </span>
        )}
      </div>
      <div className="active-rail">
        {recordings.length ? (
          recordings.map((target) => (
            <button
              type="button"
              className={`recording-card ${selected?.id === target.id ? "active" : ""}`}
              aria-pressed={selected?.id === target.id}
              onClick={() => onSelect(target)}
              key={target.id}
            >
              <Avatar label={target.name} colorKey={target.id} imageUrl={target.avatarUrl} />
              <span className="recording-card-name">
                <strong>{target.name}</strong>
                <small>{streamHost(target.url)}</small>
              </span>
              <StatusDot state="Recording" />
            </button>
          ))
        ) : (
          <p className="inactive-rail">
            {engine.running ? t.overview.noRecordingsRunning : t.overview.noRecordingsPaused}
          </p>
        )}
      </div>
      <div className="dashboard-grid">
        <section className="watch-section">
          <div className="section-heading">
            <div>
              <h2>
                {t.nav.watchList} <span>({targets.length})</span>
              </h2>
              <p>{t.overview.nextGlobalCheck(nextCheck)}</p>
            </div>
            <button
              type="button"
              className="quiet-action"
              onClick={engine.running ? onPauseAll : onResumeAll}
            >
              {engine.running ? (
                <Pause size={15} aria-hidden="true" />
              ) : (
                <Play size={15} aria-hidden="true" />
              )}
              {engine.running ? t.overview.pauseAll : t.overview.resume}
            </button>
          </div>
          {targets.length ? (
            <WatchTable
              targets={targets}
              monitoring={engine.running}
              onOpenChannel={onOpenChannel}
              selection={{ selectedId: selected?.id ?? null, onSelect }}
            />
          ) : (
            <EmptyState
              title={t.table.emptyTitle}
              description={t.table.emptyDescription}
              action={
                <button type="button" className="secondary-action" onClick={onAdd}>
                  <Plus size={16} aria-hidden="true" />
                  {t.common.addStream}
                </button>
              }
            />
          )}
        </section>
        <Inspector
          target={selected}
          job={selectedJob}
          monitoring={engine.running}
          onCheck={onCheck}
          onEdit={onEdit}
          onOpenChannel={onOpenChannel}
          onToggle={onToggle}
          onStop={onStop}
          onOpen={onOpenDownloads}
        />
      </div>
      <footer className="status-footer">
        <span>
          <i className={engine.running ? "online" : "offline"} aria-hidden="true" />
          {engine.running ? t.overview.serviceRunning : t.overview.servicePaused}
        </span>
        <span>{t.overview.authorisedOnly}</span>
      </footer>
    </section>
  );
}
