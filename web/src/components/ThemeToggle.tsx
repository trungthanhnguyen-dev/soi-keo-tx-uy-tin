"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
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

function getCurrentEffectiveTheme(): Theme {
  const manual = parseStoredTheme(
    document.documentElement.getAttribute("data-theme")
  );
  return resolveEffectiveTheme(manual);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const manual =
      parseStoredTheme(document.documentElement.getAttribute("data-theme")) ??
      readStoredTheme(getBrowserStorage());
    const effective = resolveEffectiveTheme(manual);

    document.documentElement.setAttribute("data-theme", effective);
    setTheme(effective);
  }, []);

  const handleToggle = () => {
    const next = getNextTheme(getCurrentEffectiveTheme());
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", next);
    writeStoredTheme(getBrowserStorage(), next);
    // Flush styles atomically before re-enabling transitions so no element stalls mid-theme
    void root.getBoundingClientRect();
    setTheme(next);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });
  };

  const label =
    theme === "light"
      ? "Chuyển sang giao diện tối"
      : theme === "dark"
        ? "Chuyển sang giao diện sáng"
        : "Đổi giao diện sáng tối";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-[#F7F6FF]/85 transition-[background-color,border-color,color] duration-150 hover:border-white/30 hover:bg-white/[0.12] hover:text-[#F7F6FF] md:h-9 md:w-9"
    >
      <Sun
        className="theme-icon-sun h-4 w-4 shrink-0"
        aria-hidden="true"
      />
      <Moon
        className="theme-icon-moon h-4 w-4 shrink-0"
        aria-hidden="true"
      />
    </button>
  );
}
