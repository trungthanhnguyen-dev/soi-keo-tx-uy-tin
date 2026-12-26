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
  prefersDark: boolean
): Theme {
  if (manualTheme) {
    return manualTheme;
  }
  return prefersDark ? "dark" : "light";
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
 * Runs synchronously in <head> before first paint so a saved manual choice
 * applies immediately without flashing the wrong background.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var v=window.localStorage.getItem("${THEME_STORAGE_KEY}");if(v==="light"||v==="dark"){document.documentElement.setAttribute("data-theme",v);}}catch(e){}})();`;
