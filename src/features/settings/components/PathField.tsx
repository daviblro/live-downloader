import { useState } from "react";
import type { PathKind } from "../../../shared/contracts";
import { errorText, useI18n } from "../../../shared/i18n";
import { api, isDesktop } from "../../../shared/tauri/client";

export function PathField({
  label,
  description,
  placeholder,
  kind,
  required,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  placeholder?: string;
  kind: PathKind;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const { translation: t } = useI18n();
  const [error, setError] = useState<string | null>(null);

  async function browse() {
    setError(null);
    try {
      const path = await api.pickPath(kind, value || null);
      if (path) onChange(path);
    } catch (reason) {
      setError(errorText(reason, t));
    }
  }

  return (
    <div className="path-field">
      <label>
        {label}
        <input
          spellCheck={false}
          required={required}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <button
        type="button"
        className="secondary-action"
        onClick={() => void browse()}
        disabled={!isDesktop}
        aria-label={`${t.settings.browse} ${label}`}
      >
        {t.settings.browse}
      </button>
      {description && <small>{description}</small>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
