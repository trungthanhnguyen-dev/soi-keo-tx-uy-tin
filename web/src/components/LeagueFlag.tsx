import type { LeagueCode } from "@/lib/types";

export function LeagueFlag({ code }: { code: LeagueCode }) {
  const baseClass =
    "h-[14px] w-[20px] shrink-0 overflow-hidden rounded-[2px] ring-1 ring-white/15";

  switch (code) {
    case "PL":
      // England flag
      return (
        <svg viewBox="0 0 20 14" aria-hidden="true" className={baseClass}>
          <rect width="20" height="14" fill="#F8F8FA" />
          <rect x="8.2" width="3.6" height="14" fill="#CE1124" />
          <rect y="5.2" width="20" height="3.6" fill="#CE1124" />
        </svg>
      );
    case "PD":
      // Spain flag
      return (
        <svg viewBox="0 0 20 14" aria-hidden="true" className={baseClass}>
          <rect width="20" height="14" fill="#AA151B" />
          <rect y="3.5" width="20" height="7" fill="#F1BF00" />
        </svg>
      );
    case "SA":
      // Italy flag
      return (
        <svg viewBox="0 0 20 14" aria-hidden="true" className={baseClass}>
          <rect width="6.67" height="14" fill="#009246" />
          <rect x="6.67" width="6.67" height="14" fill="#F8F8FA" />
          <rect x="13.34" width="6.66" height="14" fill="#CE2B37" />
        </svg>
      );
    case "BL1":
      // Germany flag
      return (
        <svg viewBox="0 0 20 14" aria-hidden="true" className={baseClass}>
          <rect width="20" height="4.67" fill="#171717" />
          <rect y="4.67" width="20" height="4.67" fill="#DD0000" />
          <rect y="9.34" width="20" height="4.66" fill="#FFCE00" />
        </svg>
      );
    case "FL1":
      // France flag
      return (
        <svg viewBox="0 0 20 14" aria-hidden="true" className={baseClass}>
          <rect width="6.67" height="14" fill="#002654" />
          <rect x="6.67" width="6.67" height="14" fill="#F8F8FA" />
          <rect x="13.34" width="6.66" height="14" fill="#CE1124" />
        </svg>
      );
  }
}
