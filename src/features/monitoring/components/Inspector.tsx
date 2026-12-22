import { FolderOpen, Pause, Pencil, Play, RefreshCw, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { Avatar } from "../../../shared/components/Avatar";
import { RelativeTime } from "../../../shared/components/RelativeTime";
import { StatusDot } from "../../../shared/components/StatusDot";
import type { RecordingJob, WatchTarget } from "../../../shared/contracts";
import { useNow } from "../../../shared/hooks/useNow";
import { localizeRuntimeText, useI18n } from "../../../shared/i18n";
import { formatBytes, formatDuration } from "../../../shared/lib/format";
import { displayState } from "../../../shared/lib/targetState";
import { api, isDesktop } from "../../../shared/tauri/client";
import { ChannelLink } from "../../watch-targets/components/ChannelLink";

interface InspectorProps {
  target: WatchTarget | null;
  job: RecordingJob | null;
  monitoring: boolean;
  onCheck: (target: WatchTarget) => void;
  onEdit: (target: WatchTarget) => void;
  onOpenChannel: (target: WatchTarget) => void;
  onToggle: (target: WatchTarget) => void;
  onStop: (jobId: string) => void;
  onOpen: () => void;
}

export function Inspector({
  target,
  job,
  monitoring,
  onCheck,
  onEdit,
  onOpenChannel,
  onToggle,
  onStop,
  onOpen,
}: InspectorProps) {
  const { translation: t } = useI18n();
  if (!target)
    return (
      <aside className="inspector empty-inspector">
        <span>{t.inspector.selectSource}</span>
      </aside>
    );
  const recording = target.state === "Recording";
  return (
    <aside className="inspector" aria-labelledby="inspector-title">
      <div className="inspector-source">
        <Avatar label={target.name} colorKey={target.id} imageUrl={target.avatarUrl} />
        <div>
          <h2 id="inspector-title">{target.name}</h2>
          <ChannelLink target={target} onOpen={onOpenChannel} />
        </div>
      </div>
      <StatusDot state={displayState(target, monitoring)} />
      {recording ? (
        job && <RecordingFacts key={job.id} job={job} />
      ) : (
        <WaitingFacts target={target} monitoring={monitoring} />
      )}
      <div className="inspector-actions">
        {recording ? (
          <button
            type="button"
            className="primary-action"
            onClick={() => target.activeJobId && onStop(target.activeJobId)}
            disabled={!target.activeJobId}
          >
            <Square size={14} aria-hidden="true" />
            {t.inspector.stopRecording}
          </button>
        ) : (
          <button
            type="button"
            className="primary-action"
            onClick={() => onCheck(target)}
            disabled={!target.enabled || target.state === "Checking"}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {t.inspector.checkNow}
          </button>
        )}
        <button type="button" className="secondary-action" onClick={() => onToggle(target)}>
          {target.enabled ? (
            <Pause size={15} aria-hidden="true" />
          ) : (
            <Play size={15} aria-hidden="true" />
          )}
          {target.enabled ? t.inspector.pauseSource : t.inspector.resumeSource}
        </button>
        {recording ? (
          <button type="button" className="secondary-action" onClick={onOpen}>
            <FolderOpen size={15} aria-hidden="true" />
            {t.inspector.openRecordingFolder}
          </button>
        ) : (
          <button type="button" className="secondary-action" onClick={() => onEdit(target)}>
            <Pencil size={15} aria-hidden="true" />
            {t.inspector.editSource}
          </button>
        )}
      </div>
      {recording && <p className="inspector-hint">{t.inspector.stopHint}</p>}
    </aside>
  );
}

function RecordingFacts({ job }: { job: RecordingJob }) {
  const { locale, translation: t } = useI18n();
  const now = useNow(1_000);
  const bytes = useRecordedBytes(job.id);
  return (
    <dl className="job-details">
      <div>
        <dt>{t.inspector.elapsed}</dt>
        <dd className="live-figure">{formatDuration(now - new Date(job.startedAt).getTime())}</dd>
      </div>
      {isDesktop && (
        <div>
          <dt>{t.inspector.recordedSize}</dt>
          <dd className={bytes ? "live-figure" : undefined}>
            {bytes ? formatBytes(bytes, locale) : t.inspector.waitingForData}
          </dd>
        </div>
      )}
      {job.outputPath && (
        <div>
          <dt>{t.inspector.currentFile}</dt>
          <dd>{job.outputPath}</dd>
        </div>
      )}
      {job.processId && (
        <div>
          <dt>{t.inspector.process}</dt>
          <dd>yt-dlp · PID {job.processId}</dd>
        </div>
      )}
    </dl>
  );
}

function WaitingFacts({ target, monitoring }: { target: WatchTarget; monitoring: boolean }) {
  const { translation: t } = useI18n();
  const now = useNow(30_000);
  const status = !target.enabled
    ? t.inspector.sourcePaused
    : !monitoring
      ? t.inspector.monitoringPaused
      : localizeRuntimeText(target.statusDetail, t);
  return (
    <dl className="job-details">
      <div>
        <dt>{t.inspector.status}</dt>
        <dd>{status}</dd>
      </div>
      {target.enabled && monitoring && (
        <div>
          <dt>{t.table.nextCheck}</dt>
          <dd>
            <RelativeTime value={target.nextCheckAt} now={now} />
          </dd>
        </div>
      )}
      <div>
        <dt>{t.table.lastRecording}</dt>
        <dd>
          {target.lastRecordingAt ? (
            <RelativeTime value={target.lastRecordingAt} now={now} />
          ) : (
            t.inspector.noRecordingYet
          )}
        </dd>
      </div>
    </dl>
  );
}

/** Polls the size of the file being written, the real sign that data arrives. */
function useRecordedBytes(jobId: string): number | null {
  const [bytes, setBytes] = useState<number | null>(null);
  useEffect(() => {
    if (!isDesktop) return;
    let disposed = false;
    const read = () => {
      if (document.hidden) return;
      api
        .activeRecordingSize(jobId)
        .then((size) => {
          if (!disposed) setBytes(size);
        })
        .catch(() => undefined);
    };
    read();
    const timer = window.setInterval(read, 5_000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [jobId]);
  return bytes;
}
