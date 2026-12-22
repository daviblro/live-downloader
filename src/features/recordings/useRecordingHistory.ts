import { useEffect, useState } from "react";
import type { RecordingJob } from "../../shared/contracts";
import { api, isDesktop } from "../../shared/tauri/client";

/** The most entries one `list_history` call returns. */
const chunkSize = 200;

interface LoadedHistory {
  jobs: RecordingJob[];
  hasMore: boolean;
}

async function loadHistory(limit: number): Promise<LoadedHistory> {
  const jobs: RecordingJob[] = [];
  while (jobs.length < limit) {
    const chunk = await api.history(chunkSize, jobs.length);
    jobs.push(...chunk);
    if (chunk.length < chunkSize) return { jobs, hasMore: false };
  }
  return { jobs, hasMore: true };
}

/**
 * Loads the history when the page opens and again only when a recording
 * changes, not on every engine event. `jobs` is null until the first load.
 */
export function useRecordingHistory(
  recentJobs: RecordingJob[],
  onError: (reason: unknown) => void,
) {
  const [history, setHistory] = useState<LoadedHistory | null>(null);
  const [limit, setLimit] = useState(chunkSize);
  const [revision, setRevision] = useState(0);
  const signature = recentJobs
    .map((job) => [job.id, job.state, job.outputPath, job.fileExists].join())
    .join("|");

  useEffect(() => {
    if (!isDesktop) return;
    let stale = false;
    loadHistory(limit)
      .then((next) => {
        if (!stale) setHistory(next);
      })
      .catch((reason) => {
        if (stale) return;
        setHistory((current) => current ?? { jobs: [], hasMore: false });
        onError(reason);
      });
    return () => {
      stale = true;
    };
  }, [limit, onError, revision, signature]);

  return {
    jobs: isDesktop ? (history?.jobs ?? null) : recentJobs,
    hasMore: history?.hasMore ?? false,
    loadOlder: () => setLimit((current) => current + chunkSize),
    reload: () => setRevision((current) => current + 1),
  };
}
