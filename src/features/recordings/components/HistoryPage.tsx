import { FolderOpen, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../../shared/components/EmptyState";
import type { RecordingJob } from "../../../shared/contracts";
import { useI18n } from "../../../shared/i18n";
import { useRecordingHistory } from "../useRecordingHistory";
import { fileName, HistoryTable } from "./HistoryTable";

export function HistoryPage({
  recentJobs,
  onClear,
  onError,
  onOpenDownloads,
  onReveal,
}: {
  recentJobs: RecordingJob[];
  /** Resolves to true once the history was cleared. */
  onClear: () => Promise<boolean>;
  onError: (reason: unknown) => void;
  onOpenDownloads: () => void;
  onReveal: (jobId: string) => void;
}) {
  const { translation: t } = useI18n();
  const { jobs, hasMore, loadOlder, reload } = useRecordingHistory(recentJobs, onError);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches =
    jobs && query
      ? jobs.filter((job) =>
          [job.targetName, fileName(job.outputPath), t.states[job.state] ?? job.state].some(
            (value) => value.toLowerCase().includes(query),
          ),
        )
      : jobs;

  return (
    <section className="history-view">
      <header className="topbar">
        <div>
          <h1>{t.history.title}</h1>
          <p>{t.history.description}</p>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="secondary-action danger-action"
            disabled={!jobs?.some((job) => job.state !== "Recording")}
            onClick={() => void onClear().then((cleared) => cleared && reload())}
          >
            <Trash2 size={16} aria-hidden="true" />
            {t.history.clearHistory}
          </button>
          <button type="button" className="secondary-action" onClick={onOpenDownloads}>
            <FolderOpen size={16} aria-hidden="true" />
            {t.common.openDownloads}
          </button>
        </div>
      </header>
      {Boolean(jobs?.length) && (
        <div className="list-toolbar">
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t.history.searchPlaceholder}
              aria-label={t.history.searchPlaceholder}
            />
          </label>
          {hasMore && jobs && (
            <span className="history-limit">
              {t.history.showingLatest(jobs.length)}
              <button type="button" className="quiet-action" onClick={loadOlder}>
                {t.history.loadOlder}
              </button>
            </span>
          )}
        </div>
      )}
      <div className="history-content">
        {!jobs || !matches ? (
          <p className="list-loading" role="status">
            {t.history.loading}
          </p>
        ) : !jobs.length ? (
          <EmptyState title={t.history.emptyTitle} description={t.history.emptyDescription} />
        ) : !matches.length ? (
          <EmptyState
            title={t.history.noMatchesTitle(search.trim())}
            action={
              <button type="button" className="secondary-action" onClick={() => setSearch("")}>
                {t.history.clearSearch}
              </button>
            }
          />
        ) : (
          <HistoryTable key={query} jobs={matches} onReveal={onReveal} />
        )}
      </div>
    </section>
  );
}
