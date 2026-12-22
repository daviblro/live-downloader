import type { AppSettings, Locale } from "../contracts";

type Appearance = Pick<AppSettings, "locale" | "theme">;

const storageKey = "live-downloader.appearance";

/** Last used theme and language, so the first paint matches before settings load. */
export function readAppearance(): Appearance {
  const locale: Locale = navigator.language.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Partial<Appearance>;
    return {
      locale: stored.locale === "en" || stored.locale === "pt-BR" ? stored.locale : locale,
      theme: stored.theme === "dark" || stored.theme === "light" ? stored.theme : "system",
    };
  } catch {
    return { locale, theme: "system" };
  }
}

export function rememberAppearance({ locale, theme }: Appearance) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ locale, theme }));
  } catch {
    // Only affects the first paint of the next launch.
  }
}

export function applyAppearance({ locale, theme }: Appearance) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.lang = locale;
}
