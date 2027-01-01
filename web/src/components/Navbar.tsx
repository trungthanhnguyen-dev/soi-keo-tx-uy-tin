"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock } from "lucide-react";
import { SoikeoLogo } from "@/components/SoikeoLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Lịch đấu",
    isActive: (pathname: string) =>
      pathname === "/" || pathname.startsWith("/match/"),
  },
  {
    href: "/accuracy",
    label: "Độ chính xác",
    isActive: (pathname: string) => pathname.startsWith("/accuracy"),
  },
  {
    href: "/sports/nba",
    label: "NBA",
    isActive: (pathname: string) => pathname.startsWith("/sports/nba"),
  },
] as const;

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="site-header sticky top-0 z-30 bg-[var(--bg-header)] text-[var(--header-ink)]">
      <div className="page-shell">
        <div className="flex h-12 items-center justify-between gap-2 border-b border-[var(--header-divider)] md:h-[54px] md:gap-6">
          <div className="flex min-w-0 items-center gap-4 md:gap-8">
            <Link
              href="/"
              aria-label="Soi Kèo TX Uy Tín, trang chủ"
              className="inline-flex h-11 shrink-0 items-center rounded-md"
            >
              <SoikeoLogo />
            </Link>

            <nav
              aria-label="Điều hướng chính"
              className="hidden items-center gap-6 sm:flex"
            >
              {NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`header-nav-link h-12 text-[13.5px] font-medium md:h-[54px] ${
                      active ? "header-nav-link--active" : ""
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Single-row inline nav at >=380px (matches 390px mobile reference cleanly) */}
            <nav
              aria-label="Điều hướng chính trên điện thoại"
              className="hidden items-center gap-3 min-[380px]:flex sm:hidden"
            >
              {NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`header-nav-link h-12 text-[12.5px] font-medium ${
                      active ? "header-nav-link--active" : ""
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <span className="hidden items-center gap-1.5 text-[12.5px] text-[var(--header-ink-muted)] md:inline-flex">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Giờ Việt Nam</span>
            </span>

            <ThemeToggle />
          </div>
        </div>

        {/* Ultra-narrow mobile (<380px, e.g. 320px & 375px): clean second row so logo never collides */}
        <nav
          aria-label="Điều hướng chính màn hình nhỏ"
          className="flex items-center gap-5 border-b border-[var(--header-divider)] min-[380px]:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`header-nav-link h-10 text-[12.5px] font-medium ${
                  active ? "header-nav-link--active" : ""
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
