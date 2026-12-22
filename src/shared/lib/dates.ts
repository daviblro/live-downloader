import type { Locale } from "../contracts";

export const localeTags: Record<Locale, string> = {
  en: "en-US",
  "pt-BR": "pt-BR",
};

const dateTimeOptions: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
};

const dateTimeFormatters: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat(localeTags.en, dateTimeOptions),
  "pt-BR": new Intl.DateTimeFormat(localeTags["pt-BR"], dateTimeOptions),
};

const timeFormatters: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat(localeTags.en, { hour: "2-digit", minute: "2-digit" }),
  "pt-BR": new Intl.DateTimeFormat(localeTags["pt-BR"], { hour: "2-digit", minute: "2-digit" }),
};

export function formatDateTime(value: string | Date, locale: Locale): string {
  return dateTimeFormatters[locale].format(typeof value === "string" ? new Date(value) : value);
}

export function formatTime(value: string | Date, locale: Locale): string {
  return timeFormatters[locale].format(typeof value === "string" ? new Date(value) : value);
}

const relativeFormatters: Record<Locale, Intl.RelativeTimeFormat> = {
  en: new Intl.RelativeTimeFormat(localeTags.en, { numeric: "auto", style: "short" }),
  "pt-BR": new Intl.RelativeTimeFormat(localeTags["pt-BR"], { numeric: "auto", style: "short" }),
};

/** Formats a nearby time as "in 3 min" or "2 hr. ago", and anything beyond a week as a date. */
export function formatRelative(value: string, locale: Locale, now: number): string {
  const minutes = Math.round((new Date(value).getTime() - now) / 60_000);
  const formatter = relativeFormatters[locale];
  if (minutes === 0) return formatter.format(0, "second");
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  const days = Math.round(hours / 24);
  return Math.abs(days) < 7 ? formatter.format(days, "day") : formatDateTime(value, locale);
}
