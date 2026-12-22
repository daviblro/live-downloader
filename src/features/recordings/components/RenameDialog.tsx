import { type FormEvent, useState } from "react";
import { Modal } from "../../../shared/components/Modal";
import type { RecordingJob } from "../../../shared/contracts";
import { errorText, useI18n } from "../../../shared/i18n";
import { fileName, splitFileName } from "../recordingFile";

export function RenameDialog({
  job,
  onClose,
  onRename,
}: {
  job: RecordingJob;
  onClose: () => void;
  onRename: (name: string) => Promise<void>;
}) {
  const { translation: t } = useI18n();
  const { stem, extension } = splitFileName(fileName(job.outputPath));
  const [name, setName] = useState(stem);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === stem) return onClose();
    setSaving(true);
    setError(null);
    try {
      await onRename(name.trim());
      onClose();
    } catch (reason) {
      setError(errorText(reason, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      labelledBy="rename-title"
      onClose={onClose}
      onBackdropClick={() => name === stem && onClose()}
    >
      <h2 id="rename-title">{t.recordings.renameTitle}</h2>
      <form onSubmit={submit} noValidate>
        <label>
          {t.recordings.fileName}
          <span className="suffixed-field">
            <input
              data-autofocus
              autoComplete="off"
              spellCheck={false}
              value={name}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={error !== null}
              aria-describedby={error ? "rename-error" : undefined}
            />
            {extension && <span>{extension}</span>}
          </span>
        </label>
        {error && (
          <p className="form-error" id="rename-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button type="button" className="secondary-action" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button className="primary-action" disabled={saving || !name.trim()}>
            {saving ? t.common.saving : t.recordings.rename}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
