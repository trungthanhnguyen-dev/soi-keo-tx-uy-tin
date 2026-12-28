"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  DARK_MEDIA_QUERY,
  getNextTheme,
  parseStoredTheme,
  readStoredTheme,
  resolveEffectiveTheme,
  writeStoredTheme,
  type StorageLike,
  type Theme,
} from "@/lib/theme";

function getBrowserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function getSystemPrefersDark(): boolean {
  try {
    return window.matchMedia?.(DARK_MEDIA_QUERY).matches ?? false;
  } catch {
    return false;
  }
}

function getCurrentEffectiveTheme(): Theme {
  const manual = parseStoredTheme(
    document.documentElement.getAttribute("data-theme")
  );
  return resolveEffectiveTheme(manual, getSystemPrefersDark());
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const manual =
      parseStoredTheme(document.documentElement.getAttribute("data-theme")) ??
      readStoredTheme(getBrowserStorage());

    if (manual) {
      document.documentElement.setAttribute("data-theme", manual);
    }

    setTheme(resolveEffectiveTheme(manual, getSystemPrefersDark()));

    let mediaQuery: MediaQueryList | null = null;
    try {
      mediaQuery = window.matchMedia?.(DARK_MEDIA_QUERY) ?? null;
    } catch {
      mediaQuery = null;
    }
    if (!mediaQuery) {
      return;
    }

    const handleChange = (event: MediaQueryListEvent) => {
      const currentManual = parseStoredTheme(
        document.documentElement.getAttribute("data-theme")
      );
      if (!currentManual) {
        setTheme(resolveEffectiveTheme(null, event.matches));
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery?.removeEventListener("change", handleChange);
    };
  }, []);

  const handleToggle = () => {
    const next = getNextTheme(getCurrentEffectiveTheme());
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", next);
    writeStoredTheme(getBrowserStorage(), next);
    // Flush styles atomically before re-enabling hover transitions so no element stalls mid-theme
    void root.getBoundingClientRect();
    setTheme(next);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });
  };

  const label =
    theme === "dark"
      ? "Chuyển sang giao diện sáng"
      : theme === "light"
        ? "Chuyển sang giao diện tối"
        : "Đổi giao diện sáng tối";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className="theme-toggle-btn inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] transition-[background-color,border-color,color] duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
    >
      <Sun
        className="theme-icon-sun h-[18px] w-[18px] shrink-0"
        aria-hidden="true"
      />
      <Moon
        className="theme-icon-moon h-[18px] w-[18px] shrink-0"
        aria-hidden="true"
      />
    </button>
  );
}
