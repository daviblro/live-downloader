import { ChevronLeft, ChevronRight, FileX2, FolderOpen, Pencil, Play, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "../../../shared/components/Avatar";
import { Checkbox } from "../../../shared/components/Checkbox";
import { RowActions, type RowAction } from "../../../shared/components/RowActions";
import { StatusDot } from "../../../shared/components/StatusDot";
import type { RecordingJob } from "../../../shared/contracts";
import { localizeRuntimeText, useI18n } from "../../../shared/i18n";
import { formatDateTime } from "../../../shared/lib/dates";
import { formatBytes, formatDuration } from "../../../shared/lib/format";
import { fileName } from "../recordingFile";

const pageSize = 10;

interface RowHandlers {
  onOpen: (job: RecordingJob) => void;
  onReveal: (job: RecordingJob) => void;
  onRename: (job: RecordingJob) => void;
  onDelete: (job: RecordingJob) => void;
}

interface RecordingsTableProps extends RowHandlers {
  jobs: RecordingJob[];
  selectedIds: ReadonlySet<string>;
  onSelectionChange: (ids: ReadonlySet<string>) => void;
}

export function RecordingsTable({
  jobs,
  selectedIds,
  onSelectionChange,
  ...handlers
}: RecordingsTableProps) {
  const { translation: t } = useI18n();
  const listRef = useRef<HTMLDivElement>(null);
  const [requestedPage, setPage] = useState(1);
  const [minHeight, setMinHeight] = useState<number>();
  const pageCount = Math.max(1, Math.ceil(jobs.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const rows = jobs.slice((page - 1) * pageSize, page * pageSize);
  const selectable = rows.filter((job) => job.state !== "Recording");
  const selectedCount = selectable.filter((job) => selectedIds.has(job.id)).length;

  const goTo = (next: number) => {
    // A short last page keeps the full height, so the buttons stay in place.
    setMinHeight((held) => (next === 1 ? undefined : (held ?? listRef.current?.offsetHeight)));
    setPage(next);
  };
  const select = (targets: RecordingJob[], selected: boolean) => {
    const next = new Set(selectedIds);
    for (const job of targets) {
      if (selected) next.add(job.id);
      else next.delete(job.id);
    }
    onSelectionChange(next);
  };

  return (
    <div ref={listRef} className="paged-list" style={{ minHeight }}>
      <div className="table-wrap">
        <table className="recordings-table">
          <thead>
            <tr>
              <th scope="col" className="select-cell">
                <Checkbox
                  aria-label={t.recordings.selectPage}
                  disabled={!selectable.length}
                  checked={selectable.length > 0 && selectedCount === selectable.length}
                  indeterminate={selectedCount > 0 && selectedCount < selectable.length}
                  onChange={(event) => select(selectable, event.target.checked)}
                />
              </th>
              <th scope="col">{t.common.source}</th>
              <th scope="col">{t.recordings.started}</th>
              <th scope="col">{t.recordings.result}</th>
              <th scope="col">{t.recordings.file}</th>
              <th scope="col" className="actions-head">
                {t.common.actions}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((job) => (
              <RecordingRow
                key={job.id}
                job={job}
                selected={selectedIds.has(job.id)}
                onSelect={(selected) => select([job], selected)}
                {...handlers}
              />
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <nav className="pagination" aria-label={t.recordings.pagination}>
          <span>{t.recordings.page(page, pageCount)}</span>
          <div>
            <button
              type="button"
              className="icon-button"
              disabled={page === 1}
              onClick={() => goTo(page - 1)}
              aria-label={t.recordings.previousPage}
              title={t.recordings.previousPage}
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button"
              disabled={page === pageCount}
              onClick={() => goTo(page + 1)}
              aria-label={t.recordings.nextPage}
              title={t.recordings.nextPage}
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

function RecordingRow({
  job,
  selected,
  onSelect,
  onOpen,
  onReveal,
  onRename,
  onDelete,
}: RowHandlers & {
  job: RecordingJob;
  selected: boolean;
  onSelect: (selected: boolean) => void;
}) {
  const { locale, translation: t } = useI18n();
  const file = fileName(job.outputPath);
  const active = job.state === "Recording";
  // For these two the message only repeats the state.
  const explained = job.state !== "Completed" && !active;
  const message = localizeRuntimeText(job.message, t);
  const startedAt = formatDateTime(job.startedAt, locale);
  const name = file || `${job.targetName}, ${startedAt}`;
  const action = (hint: string, rest: Omit<RowAction, "label" | "hint">): RowAction => ({
    hint,
    label: `${hint}: ${name}`,
    ...rest,
  });
  const items: RowAction[] = [];
  if (job.fileExists && !active)
    items.push(
      action(t.recordings.open, { icon: Play, onRun: () => onOpen(job) }),
      action(t.recordings.reveal, { icon: FolderOpen, onRun: () => onReveal(job) }),
      action(t.recordings.rename, { icon: Pencil, onRun: () => onRename(job) }),
    );
  if (!active)
    items.push(
      action(job.fileExists ? t.recordings.delete : t.recordings.removeFromList, {
        icon: Trash2,
        onRun: () => onDelete(job),
        danger: true,
      }),
    );

  return (
    <tr className={selected && !active ? "checked" : undefined}>
      <td className="select-cell">
        <Checkbox
          aria-label={t.recordings.select(name)}
          disabled={active}
          checked={selected && !active}
          onChange={(event) => onSelect(event.target.checked)}
        />
      </td>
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
        {startedAt}
        {job.finishedAt && (
          <small>
            {t.recordings.duration(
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
      <td className="muted-data">
        {job.fileSizeBytes !== null ? (
          formatBytes(job.fileSizeBytes, locale)
        ) : job.outputPath && !active ? (
          <span className="deleted-file-notice">
            <FileX2 size={14} aria-hidden="true" />
            {t.recordings.fileDeleted}
          </span>
        ) : active ? (
          t.recordings.noFileYet
        ) : (
          t.recordings.noFile
        )}
      </td>
      <td className="recording-actions">
        <RowActions items={items} />
      </td>
    </tr>
  );
}
