import { ChevronLeft, ChevronRight, FileX2 } from "lucide-react";
import { useState } from "react";
import { Avatar } from "../../../shared/components/Avatar";
import { StatusDot } from "../../../shared/components/StatusDot";
import type { RecordingJob } from "../../../shared/contracts";
import { localizeRuntimeText, useI18n } from "../../../shared/i18n";
import { formatDateTime } from "../../../shared/lib/dates";
import { formatBytes, formatDuration } from "../../../shared/lib/format";

const pageSize = 10;

export function fileName(path: string | null): string {
  return path?.split(/[\\/]/).at(-1) ?? "";
}

export function HistoryTable({
  jobs,
  onReveal,
}: {
  jobs: RecordingJob[];
  onReveal: (jobId: string) => void;
}) {
  const { translation: t } = useI18n();
  const [requestedPage, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(jobs.length / pageSize));
  const page = Math.min(requestedPage, pageCount);

  return (
    <>
      <div className="table-wrap">
        <table className="history-table">
          <thead>
            <tr>
              <th scope="col">{t.common.source}</th>
              <th scope="col">{t.history.started}</th>
              <th scope="col">{t.history.result}</th>
              <th scope="col" className="actions-head">
                {t.history.file}
              </th>
            </tr>
          </thead>
          <tbody>
            {jobs.slice((page - 1) * pageSize, page * pageSize).map((job) => (
              <HistoryRow key={job.id} job={job} onReveal={onReveal} />
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <nav className="pagination" aria-label={t.history.pagination}>
          <span>{t.history.page(page, pageCount)}</span>
          <div>
            <button
              type="button"
              className="icon-button"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              aria-label={t.history.previousPage}
              title={t.history.previousPage}
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button"
              disabled={page === pageCount}
              onClick={() => setPage(page + 1)}
              aria-label={t.history.nextPage}
              title={t.history.nextPage}
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </>
  );
}

function HistoryRow({ job, onReveal }: { job: RecordingJob; onReveal: (jobId: string) => void }) {
  const { locale, translation: t } = useI18n();
  const file = fileName(job.outputPath);
  // For these two the message only repeats the state.
  const explained = job.state !== "Completed" && job.state !== "Recording";
  const message = localizeRuntimeText(job.message, t);
  return (
    <tr>
      <td>
        <div className="source-cell">
          <Avatar label={job.targetName} colorKey={job.targetId} imageUrl={job.targetAvatarUrl} />
          <div>
            <strong>{job.targetName}</strong>
            {file && (
              <span className="file-name" title={job.outputPath ?? undefined}>
                {file}
              </span>
            )}
          </div>
        </div>
      </td>
      <td className="muted-data">
        {formatDateTime(job.startedAt, locale)}
        {job.finishedAt && (
          <small>
            {t.history.duration(
              formatDuration(
                new Date(job.finishedAt).getTime() - new Date(job.startedAt).getTime(),
              ),
            )}
          </small>
        )}
      </td>
      <td>
        <StatusDot state={job.state} />
        {explained && (
          <p className="status-detail" title={message}>
            {message}
          </p>
        )}
      </td>
      <td className="history-file-cell">
        {job.fileExists ? (
          <>
            {job.fileSizeBytes !== null && <small>{formatBytes(job.fileSizeBytes, locale)}</small>}
            <button type="button" className="quiet-action" onClick={() => onReveal(job.id)}>
              {t.history.revealFile}
            </button>
          </>
        ) : job.outputPath ? (
          <span className="deleted-file-notice">
            <FileX2 size={14} aria-hidden="true" />
            {t.history.fileDeleted}
          </span>
        ) : (
          <span className="muted-data">
            {job.state === "Recording" ? t.history.noFileYet : t.history.noFile}
          </span>
        )}
      </td>
    </tr>
  );
}
