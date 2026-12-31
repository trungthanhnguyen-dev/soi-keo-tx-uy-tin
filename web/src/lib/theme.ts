export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "tx-theme";

export const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function parseStoredTheme(value: string | null | undefined): Theme | null {
  if (value === "light" || value === "dark") {
    return value;
  }
  return null;
}

export function getNextTheme(current: Theme): Theme {
  return current === "dark" ? "light" : "dark";
}

export function resolveEffectiveTheme(
  manualTheme: Theme | null,
  _prefersDark?: boolean
): Theme {
  void _prefersDark;
  if (manualTheme) {
    return manualTheme;
  }
  return "dark";
}

export function readStoredTheme(storage: StorageLike | null | undefined): Theme | null {
  if (!storage) {
    return null;
  }
  try {
    return parseStoredTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredTheme(
  storage: StorageLike | null | undefined,
  theme: Theme
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

/**
 * Runs synchronously in <head> before first paint.
 * Dark theme is the default whenever no valid manual preference is saved,
 * so the page never flashes white on load even if the OS prefers light.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var v=window.localStorage.getItem("${THEME_STORAGE_KEY}");if(v==="light"||v==="dark"){document.documentElement.setAttribute("data-theme",v);}else{document.documentElement.setAttribute("data-theme","dark");}}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;
