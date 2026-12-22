import type { LucideIcon } from "lucide-react";

export interface RowAction {
  /** Names the action and its row for assistive technology. */
  label: string;
  /** Shorter tooltip, when the row is obvious to sighted users. */
  hint?: string;
  icon: LucideIcon;
  onRun: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export function RowActions({ items }: { items: RowAction[] }) {
  return (
    <div className="row-actions">
      {items.map(({ label, hint = label, icon: Icon, onRun, disabled, danger }) => (
        <button
          key={hint}
          type="button"
          className={`icon-button ${danger ? "danger" : ""}`}
          aria-label={label}
          title={hint}
          disabled={disabled}
          onClick={onRun}
        >
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
