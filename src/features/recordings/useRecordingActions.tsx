import { useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import type { ConfirmOptions } from "../../shared/components/ConfirmDialog";
import type { BootstrapPayload, RecordingJob } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { formatBytes } from "../../shared/lib/format";
import { api, isDesktop } from "../../shared/tauri/client";
import { RenameDialog } from "./components/RenameDialog";
import { totalFileSize } from "./recordingFile";

/** Actions that change the list resolve to true when it should be reloaded. */
export interface RecordingActions {
  onOpen: (job: RecordingJob) => void;
  onReveal: (job: RecordingJob) => void;
  onRename: (job: RecordingJob) => Promise<boolean>;
  onDelete: (jobs: RecordingJob[]) => Promise<boolean>;
  onRemove: (jobs: RecordingJob[]) => Promise<boolean>;
  onClear: () => Promise<boolean>;
}

interface RecordingActionsInput {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Runs a command and reports a failure. Resolves to whether it worked. */
  attempt: (work: () => Promise<unknown>, success?: string) => Promise<boolean>;
  refresh: () => Promise<void>;
  updatePreview: (change: (current: BootstrapPayload) => BootstrapPayload) => void;
}

export function useRecordingActions({
  confirm,
  attempt,
  refresh,
  updatePreview,
}: RecordingActionsInput): { actions: RecordingActions; renameDialog: ReactNode } {
  const { locale, translation: t } = useI18n();
  const [renaming, setRenaming] = useState<{
    job: RecordingJob;
    finish: (renamed: boolean) => void;
  } | null>(null);

  const dropFromPreview = (drops: (job: RecordingJob) => boolean) =>
    updatePreview((current) => ({
      ...current,
      jobs: current.jobs.filter((job) => job.state === "Recording" || !drops(job)),
    }));

  const actions: RecordingActions = {
    onOpen: (job) =>
      void attempt(async () => {
        if (isDesktop) await api.openRecording(job.id);
      }),
    onReveal: (job) =>
      void attempt(async () => {
        if (isDesktop) await api.revealRecording(job.id);
      }),
    onRename: (job) => new Promise((finish) => setRenaming({ job, finish })),
    onDelete: async (jobs) => {
      const files = jobs.filter((job) => job.fileExists);
      const confirmed = await confirm({
        title: t.confirm.deleteTitle(jobs.length),
        body: files.length
          ? t.confirm.deleteBody(files.length, formatBytes(totalFileSize(files), locale))
          : t.confirm.deleteEntryBody(jobs.length),
        confirmLabel: files.length ? t.recordings.delete : t.recordings.removeFromList,
      });
      if (!confirmed) return false;
      const ids = jobs.map((job) => job.id);
      return attempt(async () => {
        if (!isDesktop) return dropFromPreview((job) => ids.includes(job.id));
        const { deleted, kept } = await api.deleteRecordings(ids);
        await refresh();
        if (kept) toast.warning(t.toast.recordingsKept(kept));
        else if (files.length) toast.success(t.toast.recordingsDeleted(deleted));
        else toast.success(t.toast.recordingsRemoved(deleted));
      });
    },
    onRemove: async (jobs) => {
      const confirmed = await confirm({
        title: t.confirm.removeRecordingsTitle(jobs.length),
        body: t.confirm.removeRecordingsBody,
        confirmLabel: t.recordings.removeFromList,
      });
      if (!confirmed) return false;
      const ids = jobs.map((job) => job.id);
      return attempt(async () => {
        if (!isDesktop) return dropFromPreview((job) => ids.includes(job.id));
        await api.removeRecordings(ids);
        await refresh();
      }, t.toast.recordingsRemoved(jobs.length));
    },
    onClear: async () => {
      const confirmed = await confirm({
        title: t.confirm.clearListTitle,
        body: t.confirm.clearListBody,
        confirmLabel: t.recordings.clearList,
      });
      if (!confirmed) return false;
      return attempt(async () => {
        if (!isDesktop) return dropFromPreview(() => true);
        await api.clearHistory();
        await refresh();
      }, t.toast.listCleared);
    },
  };

  const renameDialog = renaming && (
    <RenameDialog
      job={renaming.job}
      onClose={() => {
        // Has no effect when the rename already reported success.
        renaming.finish(false);
        setRenaming(null);
      }}
      onRename={async (name) => {
        if (isDesktop) {
          await api.renameRecording(renaming.job.id, name);
          await refresh();
        }
        renaming.finish(true);
      }}
    />
  );
  return { actions, renameDialog };
}
