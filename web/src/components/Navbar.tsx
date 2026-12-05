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
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 text-[var(--ink-primary)]"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent-pitch)] text-xs font-bold text-white"
          >
            TX
          </span>
          <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
            Soi Kèo TX Uy Tín
          </span>
        </Link>

        <nav aria-label="Điều hướng chính" className="flex items-center gap-1">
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
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-[background-color,color] duration-150 ${
                  isActive
                    ? "bg-[var(--accent-pitch-soft)] text-[var(--accent-pitch)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
