/** Adds a missing scheme and returns the absolute URL, or null if it is not a web address. */
export function normalizeStreamUrl(value: string): string | null {
  const trimmed = value.trim();
  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    const isWeb = url.protocol === "http:" || url.protocol === "https:";
    const hasRealHost = url.hostname.includes(".") || url.hostname === "localhost";
    return isWeb && hasRealHost ? candidate : null;
  } catch {
    return null;
  }
}

export function streamHost(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

/**
 * Suggests a name such as `northernlight` for a channel URL. Returns an empty
 * string when the URL does not name a channel. Kept in step with
 * `stream_name_from_url` in `src-tauri/src/legacy.rs`.
 */
export function suggestStreamName(value: string): string {
  const normalized = normalizeStreamUrl(value);
  if (!normalized) return "";
  const segment = new URL(normalized).pathname
    .split("/")
    .map((part) => part.replace(/^@/, ""))
    .find((part) => part && !["c", "channel", "user"].includes(part));
  if (!segment || ["live", "watch", "videos", "embed"].includes(segment)) return "";
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
