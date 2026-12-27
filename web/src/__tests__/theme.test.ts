import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import {
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  getNextTheme,
  parseStoredTheme,
  readStoredTheme,
  resolveEffectiveTheme,
  writeStoredTheme,
  type Theme,
} from "@/lib/theme";

function createStorageMock(impl?: {
  getItem?: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
}) {
  return {
    getItem: impl?.getItem ?? (() => null),
    setItem: impl?.setItem ?? (() => undefined),
  };
}

function runInitScript(options: {
  stored?: string | null;
  throwOnGet?: boolean;
}) {
  const attrs = new Map<string, string>();
  const getItem = vi.fn(() => {
    if (options.throwOnGet) {
      throw new Error("SecurityError: storage blocked");
    }
    return options.stored ?? null;
  });

  const sandbox = {
    window: {
      localStorage: { getItem },
    },
    document: {
      documentElement: {
        setAttribute: (name: string, value: string) => attrs.set(name, value),
        removeAttribute: (name: string) => attrs.delete(name),
      },
    },
  };

  vm.runInNewContext(THEME_INIT_SCRIPT, sandbox);
  return {
    dataTheme: attrs.get("data-theme") ?? null,
    getItem,
  };
}

describe("theme constants and parsing", () => {
  it("uses tx-theme as the localStorage key", () => {
    expect(THEME_STORAGE_KEY).toBe("tx-theme");
  });

  it("accepts only light and dark stored values", () => {
    expect(parseStoredTheme("light")).toBe("light");
    expect(parseStoredTheme("dark")).toBe("dark");
    expect(parseStoredTheme("system")).toBeNull();
    expect(parseStoredTheme("")).toBeNull();
    expect(parseStoredTheme(null)).toBeNull();
    expect(parseStoredTheme("DARK")).toBeNull();
  });

  it("toggles between light and dark", () => {
    const cases: Array<[Theme, Theme]> = [
      ["light", "dark"],
      ["dark", "light"],
    ];
    for (const [current, expected] of cases) {
      expect(getNextTheme(current)).toBe(expected);
    }
  });

  it("resolves effective theme from manual preference before system preference", () => {
    expect(resolveEffectiveTheme("light", true)).toBe("light");
    expect(resolveEffectiveTheme("dark", false)).toBe("dark");
    expect(resolveEffectiveTheme(null, true)).toBe("dark");
    expect(resolveEffectiveTheme(null, false)).toBe("light");
  });
});

describe("safe localStorage helpers", () => {
  it("reads valid stored theme and returns null for invalid values", () => {
    expect(
      readStoredTheme(createStorageMock({ getItem: () => "dark" }))
    ).toBe("dark");
    expect(
      readStoredTheme(createStorageMock({ getItem: () => "invalid" }))
    ).toBeNull();
  });

  it("returns null without throwing when localStorage.getItem is blocked", () => {
    const blocked = createStorageMock({
      getItem: () => {
        throw new Error("SecurityError");
      },
    });
    expect(readStoredTheme(blocked)).toBeNull();
    expect(readStoredTheme(null)).toBeNull();
  });

  it("persists theme and returns false without throwing when setItem is blocked", () => {
    const setItem = vi.fn();
    expect(writeStoredTheme(createStorageMock({ setItem }), "dark")).toBe(true);
    expect(setItem).toHaveBeenCalledWith("tx-theme", "dark");

    const blocked = createStorageMock({
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    });
    expect(writeStoredTheme(blocked, "light")).toBe(false);
    expect(writeStoredTheme(null, "light")).toBe(false);
  });
});

describe("THEME_INIT_SCRIPT", () => {
  it("sets data-theme immediately for stored dark or light values", () => {
    expect(runInitScript({ stored: "dark" }).dataTheme).toBe("dark");
    expect(runInitScript({ stored: "light" }).dataTheme).toBe("light");
  });

  it("leaves data-theme unset when storage is empty or invalid so OS preference applies", () => {
    expect(runInitScript({ stored: null }).dataTheme).toBeNull();
    expect(runInitScript({ stored: "auto" }).dataTheme).toBeNull();
  });

  it("does not throw when localStorage throws during initial load", () => {
    expect(runInitScript({ throwOnGet: true }).dataTheme).toBeNull();
  });
});
