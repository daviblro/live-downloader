import { useEffect, useRef, type ReactNode } from "react";

/**
 * Native modal dialog: the browser keeps focus inside, closes it on Esc and
 * returns focus afterwards. Mark the control to focus with `data-autofocus`.
 */
export function Modal({
  labelledBy,
  describedBy,
  onClose,
  onBackdropClick = onClose,
  children,
}: {
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  onBackdropClick?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBackdropClick();
      }}
    >
      <div className="modal-content">{children}</div>
    </dialog>
  );
}
