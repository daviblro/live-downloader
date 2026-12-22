import { useI18n } from "../i18n";
import { formatDateTime, formatRelative } from "../lib/dates";

/** "in 3 min" with the full date and time on hover. */
export function RelativeTime({ value, now }: { value: string | null; now: number }) {
  const { locale } = useI18n();
  if (!value) return <>—</>;
  return (
    <time dateTime={value} title={formatDateTime(value, locale)}>
      {formatRelative(value, locale, now)}
    </time>
  );
}
