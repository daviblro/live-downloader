import { X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Modal } from "../../../shared/components/Modal";
import type { WatchTarget } from "../../../shared/contracts";
import { errorText, useI18n } from "../../../shared/i18n";
import { normalizeStreamUrl, suggestStreamName } from "../../../shared/lib/streamUrl";

interface AddStreamDialogProps {
  target?: WatchTarget;
  onClose: () => void;
  onSubmit: (input: { name: string; url: string }) => Promise<void>;
}

export function AddStreamDialog({ target, onClose, onSubmit }: AddStreamDialogProps) {
  const { translation: t } = useI18n();
  const [url, setUrl] = useState(target?.url ?? "");
  // Follows the URL until the user types a name.
  const [typedName, setTypedName] = useState<string | null>(target?.name ?? null);
  const [error, setError] = useState<{ field?: "url" | "name"; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const name = typedName ?? suggestStreamName(url);
  const edited = url !== (target?.url ?? "") || typedName !== (target?.name ?? null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const normalizedUrl = normalizeStreamUrl(url);
    if (!normalizedUrl) return setError({ field: "url", message: t.dialog.invalidUrl });
    if (!name.trim()) return setError({ field: "name", message: t.dialog.nameRequired });
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ name: name.trim(), url: normalizedUrl });
      onClose();
    } catch (reason) {
      setError({ message: errorText(reason, t) });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      labelledBy="add-stream-title"
      describedBy="add-stream-description"
      onClose={onClose}
      // A stray click outside must not throw away what was typed.
      onBackdropClick={() => !edited && onClose()}
    >
      <header>
        <div>
          <h2 id="add-stream-title">{target ? t.dialog.editTitle : t.dialog.title}</h2>
          <p id="add-stream-description">
            {target ? t.dialog.editDescription : t.dialog.description}
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label={t.dialog.close}
          title={t.dialog.close}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <form onSubmit={submit} noValidate>
        <label>
          {t.dialog.streamUrl}
          <input
            data-autofocus
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://www.twitch.tv/example"
            aria-invalid={error?.field === "url"}
            aria-describedby={error ? "add-stream-error" : undefined}
          />
        </label>
        <label>
          {t.dialog.sourceName}
          <input
            autoComplete="off"
            value={name}
            onChange={(event) => setTypedName(event.target.value)}
            placeholder={t.dialog.sourceNamePlaceholder}
            aria-invalid={error?.field === "name"}
            aria-describedby={error ? "add-stream-error" : undefined}
          />
        </label>
        {error && (
          <p className="form-error" id="add-stream-error" role="alert">
            {error.message}
          </p>
        )}
        <footer>
          <button type="button" className="secondary-action" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button className="primary-action" disabled={submitting}>
            {submitting
              ? target
                ? t.common.saving
                : t.dialog.adding
              : target
                ? t.common.saveChanges
                : t.common.addStream}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
