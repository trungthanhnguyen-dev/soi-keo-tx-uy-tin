"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Calendar, Dribbble } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Bóng đá",
    icon: Calendar,
    isActive: (pathname: string) =>
      pathname === "/" || pathname.startsWith("/match/"),
  },
  {
    href: "/sports/nba",
    label: "NBA",
    icon: Dribbble,
    isActive: (pathname: string) => pathname.startsWith("/sports/nba"),
  },
  {
    href: "/accuracy",
    label: "Độ chính xác",
    icon: BarChart3,
    isActive: (pathname: string) => pathname.startsWith("/accuracy"),
  },
] as const;

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
      {/* Row 1: brand + desktop nav + theme toggle */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6">
        <Link
          href="/"
          aria-label="Soi Kèo TX Uy Tín, trang chủ"
          className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg text-[var(--ink-primary)] sm:gap-2.5"
        >
          <span
            aria-hidden="true"
            className="brand-tx-badge flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold shadow-xs sm:h-8 sm:w-8 sm:text-[13px]"
          >
            TX
          </span>
          <span className="truncate text-sm font-bold tracking-tight sm:text-base">
            Soi Kèo TX Uy Tín
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1.5 sm:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-[background-color,border-color,color] duration-150 ${
                    active
                      ? "border-[var(--accent-pitch-border-soft)] bg-[var(--accent-pitch-soft)] text-[var(--accent-pitch)]"
                      : "border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <ThemeToggle />
        </div>
      </div>

      {/* Row 2 (mobile < 640px): visible Vietnamese labels with >= 44px touch targets */}
      <nav
        aria-label="Điều hướng chính trên điện thoại"
        className="grid grid-cols-3 gap-1 border-t border-[var(--border-subtle)] px-2 py-1.5 sm:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.isActive(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-1 text-[12px] font-medium transition-[background-color,border-color,color] duration-150 min-[360px]:gap-1.5 min-[360px]:px-2 min-[360px]:text-[13px] ${
                active
                  ? "border-[var(--accent-pitch-border-soft)] bg-[var(--accent-pitch-soft)] text-[var(--accent-pitch)]"
                  : "border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
