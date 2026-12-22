import { RotateCcw } from "lucide-react";
import { errorText, useI18n } from "../shared/i18n";

export function StartupError({ reason, onRetry }: { reason: unknown; onRetry: () => void }) {
  const { translation: t } = useI18n();
  return (
    <main className="startup-error" role="alert">
      <h1>{t.overview.startFailedTitle}</h1>
      <p>{t.overview.startFailedBody}</p>
      <p className="error-detail">{errorText(reason, t)}</p>
      <button type="button" className="primary-action" onClick={onRetry}>
        <RotateCcw size={16} aria-hidden="true" />
        {t.overview.retry}
      </button>
    </main>
  );
}
