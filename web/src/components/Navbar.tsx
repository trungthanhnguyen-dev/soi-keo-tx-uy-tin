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

function BrandMark() {
  return (
    <>
      {/* Cobalt Light geometric sports mark */}
      <span
        aria-hidden="true"
        className="brand-mark-light brand-tx-badge relative h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[8px]"
      >
        <svg
          viewBox="0 0 32 32"
          width="32"
          height="32"
          className="h-8 w-8"
          focusable="false"
        >
          <path d="M23 0H32V9L23 0Z" className="brand-tx-slash" />
          <text
            x="15.5"
            y="21"
            textAnchor="middle"
            fontSize="13.5"
            fontWeight="800"
            letterSpacing="-0.5"
            fontStyle="italic"
            fill="currentColor"
            style={{ fontFamily: "var(--font-sans), ui-sans-serif, sans-serif" }}
          >
            TX
          </text>
        </svg>
      </span>

      {/* Original Premium Sports mark preserved in Dark Mode */}
      <span
        aria-hidden="true"
        className="brand-mark-dark brand-tx-badge h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold shadow-xs sm:h-8 sm:w-8 sm:text-[13px]"
      >
        TX
      </span>
    </>
  );
}

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="site-header sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)]">
      {/* Row 1: brand + desktop nav + theme toggle */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6">
        <Link
          href="/"
          aria-label="Soi Kèo TX Uy Tín, trang chủ"
          className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg text-[var(--ink-primary)] sm:gap-2.5"
        >
          <BrandMark />
          <span className="brand-title truncate font-bold">
            Soi Kèo TX Uy Tín
          </span>
        </Link>

        <div className="nav-right-group flex shrink-0 items-center">
          <nav
            aria-label="Điều hướng chính"
            className="desktop-nav hidden items-center sm:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`nav-tab inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap px-3.5 text-sm font-medium ${
                    active ? "nav-tab--active" : ""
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
        className="mobile-nav grid grid-cols-3 gap-1 border-t border-[var(--border-subtle)] px-2 sm:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.isActive(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`nav-tab inline-flex min-h-11 min-w-0 items-center justify-center gap-1 whitespace-nowrap px-1 text-[12px] font-medium min-[360px]:gap-1.5 min-[360px]:px-2 min-[360px]:text-[13px] ${
                active ? "nav-tab--active" : ""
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
