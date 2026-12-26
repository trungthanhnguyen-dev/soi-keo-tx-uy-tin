"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Calendar } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Lịch đấu", icon: Calendar },
  { href: "/accuracy", label: "Độ chính xác", icon: BarChart3 },
] as const;

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1 px-2 min-[360px]:gap-1.5 min-[360px]:px-2.5 sm:gap-4 sm:px-6">
        <Link
          href="/"
          aria-label="Soi Kèo TX Uy Tín, trang chủ"
          className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-lg text-[var(--ink-primary)] min-[360px]:gap-1.5 min-[360px]:pr-1 sm:gap-2.5"
        >
          <span
            aria-hidden="true"
            className="brand-tx-badge flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold shadow-xs min-[360px]:h-7 min-[360px]:w-7 min-[360px]:rounded-lg min-[360px]:text-xs sm:h-8 sm:w-8 sm:text-[13px]"
          >
            TX
          </span>
          <span className="truncate text-xs font-bold tracking-tight min-[360px]:text-sm sm:text-base">
            Soi Kèo TX Uy Tín
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-0.5 min-[360px]:gap-1 sm:gap-2">
          <nav
            aria-label="Điều hướng chính"
            className="flex items-center gap-0.5 min-[360px]:gap-1 sm:gap-1.5"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/match/")
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border text-sm font-medium transition-[background-color,border-color,color] duration-150 sm:px-3.5 ${
                    isActive
                      ? "border-[var(--accent-pitch-border-soft)] bg-[var(--accent-pitch-soft)] text-[var(--accent-pitch)]"
                      : "border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px] shrink-0 sm:h-4 sm:w-4"
                    aria-hidden="true"
                  />
                  <span className="sr-only sm:not-sr-only">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
