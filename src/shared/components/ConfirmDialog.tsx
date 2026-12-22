import { useCallback, useState } from "react";
import { useI18n } from "../i18n";
import { Modal } from "./Modal";

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
}

interface PendingConfirmation extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

/** Asks before an action that stops or discards something. */
export function useConfirm() {
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );
  const answer = (confirmed: boolean) => {
    pending?.resolve(confirmed);
    setPending(null);
  };
  return {
    confirm,
    confirmation: pending && <ConfirmDialog {...pending} onAnswer={answer} />,
  };
}

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onAnswer,
}: ConfirmOptions & { onAnswer: (confirmed: boolean) => void }) {
  const { translation: t } = useI18n();
  return (
    <Modal labelledBy="confirm-title" describedBy="confirm-body" onClose={() => onAnswer(false)}>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-body">{body}</p>
      <footer>
        <button
          type="button"
          className="secondary-action"
          data-autofocus
          onClick={() => onAnswer(false)}
        >
          {cancelLabel ?? t.common.cancel}
        </button>
        <button type="button" className="primary-action danger" onClick={() => onAnswer(true)}>
          {confirmLabel}
        </button>
      </footer>
    </Modal>
  );
}
