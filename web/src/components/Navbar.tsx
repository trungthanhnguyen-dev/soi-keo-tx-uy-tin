"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Calendar } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Sắp đá", icon: Calendar },
  { href: "/accuracy", label: "Độ chính xác", icon: BarChart3 },
] as const;

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-md">
      <div aria-hidden="true" className="reef-gradient-ribbon h-1 w-full" />
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Soi Kèo TX Uy Tín, trang chủ"
          className="flex min-w-0 items-center gap-2 text-[var(--ink-primary)] sm:gap-2.5"
        >
          <span
            aria-hidden="true"
            className="reef-gradient-fill flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs"
          >
            TX
          </span>
          <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
            Soi Kèo TX Uy Tín
          </span>
        </Link>

        <nav
          aria-label="Điều hướng chính"
          className="flex shrink-0 items-center gap-1"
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
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-[background-color,color] duration-150 sm:gap-1.5 sm:px-3 sm:text-sm ${
                  isActive
                    ? "bg-[var(--accent-pitch-soft)] text-[var(--accent-pitch)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
