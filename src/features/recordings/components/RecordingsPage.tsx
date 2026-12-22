import { FolderOpen, Trash2, X } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../../shared/components/EmptyState";
import { SearchField } from "../../../shared/components/SearchField";
import type { RecordingJob } from "../../../shared/contracts";
import { useListFilter } from "../../../shared/hooks/useListFilter";
import { useI18n } from "../../../shared/i18n";
import { formatBytes } from "../../../shared/lib/format";
import { fileName, totalFileSize } from "../recordingFile";
import type { RecordingActions } from "../useRecordingActions";
import { useRecordingHistory } from "../useRecordingHistory";
import { RecordingsTable } from "./RecordingsTable";

export function RecordingsPage({
  recentJobs,
  actions,
  onError,
  onOpenDownloads,
}: {
  recentJobs: RecordingJob[];
  actions: RecordingActions;
  onError: (reason: unknown) => void;
  onOpenDownloads: () => void;
}) {
  const { locale, translation: t } = useI18n();
  const { jobs, hasMore, loadOlder, reload } = useRecordingHistory(recentJobs, onError);
  const filter = useListFilter();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const matches = filter.query
    ? jobs.filter((job) =>
        [job.targetName, fileName(job.outputPath), t.states[job.state] ?? job.state].some((value) =>
          value.toLowerCase().includes(filter.query),
        ),
      )
    : jobs;
  // Only what the list shows can be acted on, never a selection a search hides.
  const selected = matches.filter((job) => selectedIds.has(job.id) && job.state !== "Recording");
  const reloadIf = (changed: Promise<boolean>) => void changed.then((yes) => yes && reload());
  const selectedSize = totalFileSize(selected);

  return (
    <section className="page">
      <header className="topbar">
        <div>
          <h1>{t.recordings.title}</h1>
          <p>{t.recordings.description}</p>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="secondary-action"
            disabled={!jobs.some((job) => job.state !== "Recording")}
            onClick={() => reloadIf(actions.onClear())}
          >
            {t.recordings.clearList}
          </button>
          <button type="button" className="secondary-action" onClick={onOpenDownloads}>
            <FolderOpen size={16} aria-hidden="true" />
            {t.common.openDownloads}
          </button>
        </div>
      </header>
      {jobs.length > 0 && (
        <div className="list-toolbar">
          <SearchField
            label={t.recordings.searchPlaceholder}
            value={filter.text}
            onChange={filter.change}
          />
          {selected.length ? (
            <div className="selection-bar">
              <span role="status">
                {t.recordings.selected(selected.length)}
                {selectedSize > 0 && ` · ${formatBytes(selectedSize, locale)}`}
              </span>
              <button
                type="button"
                className="quiet-action"
                onClick={() => reloadIf(actions.onRemove(selected))}
              >
                {t.recordings.removeFromList}
              </button>
              <button
                type="button"
                className="quiet-action danger"
                onClick={() => reloadIf(actions.onDelete(selected))}
              >
                <Trash2 size={15} aria-hidden="true" />
                {t.recordings.delete}
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={t.recordings.clearSelection}
                title={t.recordings.clearSelection}
                onClick={() => setSelectedIds(new Set())}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
            hasMore && (
              <span className="history-limit">
                {t.recordings.showingLatest(jobs.length)}
                <button type="button" className="quiet-action" onClick={loadOlder}>
                  {t.recordings.loadOlder}
                </button>
              </span>
            )
          )}
        </div>
      )}
      <div {...filter.listProps} className="list-content">
        {!jobs.length ? (
          <EmptyState title={t.recordings.emptyTitle} description={t.recordings.emptyDescription} />
        ) : !matches.length ? (
          <EmptyState
            title={t.recordings.noMatchesTitle(filter.text.trim())}
            action={
              <button type="button" className="secondary-action" onClick={filter.clear}>
                {t.recordings.clearSearch}
              </button>
            }
          />
        ) : (
          <RecordingsTable
            key={filter.query}
            jobs={matches}
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            onOpen={actions.onOpen}
            onReveal={actions.onReveal}
            onRename={(job) => reloadIf(actions.onRename(job))}
            onDelete={(job) => reloadIf(actions.onDelete([job]))}
          />
        )}
      </div>
    </section>
  );
}
