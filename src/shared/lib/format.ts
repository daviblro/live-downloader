import type { Locale } from "../contracts";
import { localeTags } from "./dates";

const units = ["B", "KB", "MB", "GB", "TB"];

export function formatBytes(bytes: number, locale: Locale): string {
  if (bytes <= 0) return "0 B";
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1_000)), units.length - 1);
  const value = new Intl.NumberFormat(localeTags[locale], {
    maximumFractionDigits: index >= 3 ? 1 : 0,
  }).format(bytes / 1_000 ** index);
  return `${value} ${units[index]}`;
}

/** Formats a length of time as `m:ss`, or `h:mm:ss` from one hour. */
export function formatDuration(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1_000));
  const hours = Math.floor(total / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}
