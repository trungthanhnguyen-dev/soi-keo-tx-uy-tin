import { formatPercent, roundPercentagesToHundred } from "@/lib/format";

interface ProbabilityBarProps {
  probHome: number | null | undefined;
  probDraw: number | null | undefined;
  probAway: number | null | undefined;
  homeColor?: string;
  awayColor?: string;
  drawColor?: string;
  compact?: boolean;
  labelStyle?: "short" | "full";
  wholeNumbers?: boolean;
}

function clampPercentage(prob: number | null | undefined): number {
  if (prob == null || !Number.isFinite(prob) || prob < 0) return 0;
  if (prob > 1) return 100;
  return prob * 100;
}

export function ProbabilityBar({
  probHome,
  probDraw,
  probAway,
  homeColor,
  awayColor,
  drawColor,
  compact = false,
  labelStyle = "short",
  wholeNumbers = false,
}: ProbabilityBarProps) {
  const roundedWhole = wholeNumbers
    ? roundPercentagesToHundred([probHome, probDraw, probAway])
    : null;
  const displayLabels = [
    roundedWhole ? (roundedWhole[0] != null ? `${roundedWhole[0]}%` : "—") : formatPercent(probHome),
    roundedWhole ? (roundedWhole[1] != null ? `${roundedWhole[1]}%` : "—") : formatPercent(probDraw),
    roundedWhole ? (roundedWhole[2] != null ? `${roundedWhole[2]}%` : "—") : formatPercent(probAway),
  ] as const;

  const homePct = clampPercentage(probHome);
  const drawPct = clampPercentage(probDraw);
  const awayPct = clampPercentage(probAway);
  const total = homePct + drawPct + awayPct;

  const homeWidth = total > 0 ? (homePct / total) * 100 : 0;
  const drawWidth = total > 0 ? (drawPct / total) * 100 : 0;
  const awayWidth = total > 0 ? (awayPct / total) * 100 : 0;

  const segments = [
    {
      key: "home",
      label: labelStyle === "full" ? "Chủ thắng" : "Chủ",
      display: displayLabels[0],
      width: homeWidth,
      bgStyle: homeColor ? { backgroundColor: homeColor } : undefined,
      bgClass: homeColor ? "" : "bg-[var(--bar-home)]",
      colAlignWhole: "items-start text-left min-[360px]:justify-start",
      colAlignDecimal: "items-start text-left @min-[420px]:justify-start",
    },
    {
      key: "draw",
      label: "Hòa",
      display: displayLabels[1],
      width: drawWidth,
      bgStyle: drawColor ? { backgroundColor: drawColor } : undefined,
      bgClass: drawColor ? "" : "bg-[var(--bar-draw)]",
      colAlignWhole: "items-center text-center min-[360px]:justify-center",
      colAlignDecimal: "items-center text-center @min-[420px]:justify-center",
    },
    {
      key: "away",
      label: labelStyle === "full" ? "Khách thắng" : "Khách",
      display: displayLabels[2],
      width: awayWidth,
      bgStyle: awayColor ? { backgroundColor: awayColor } : undefined,
      bgClass: awayColor ? "" : "bg-[var(--bar-away)]",
      colAlignWhole: "items-end text-right min-[360px]:justify-end",
      colAlignDecimal: "items-end text-right @min-[420px]:justify-end",
    },
  ] as const;

  const gridClass = wholeNumbers
    ? "grid grid-cols-3 items-end gap-x-1.5 tabular-nums min-[360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[360px]:items-baseline min-[360px]:gap-x-2"
    : "grid grid-cols-3 items-end gap-x-2 tabular-nums @min-[420px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[420px]:items-baseline @min-[420px]:gap-x-3";

  const itemLayoutClass = wholeNumbers
    ? "flex min-w-0 flex-col gap-0.5 min-[360px]:flex-row min-[360px]:items-baseline min-[360px]:gap-1.5"
    : "flex min-w-0 flex-col gap-0.5 @min-[420px]:flex-row @min-[420px]:items-baseline @min-[420px]:gap-1.5";

  return (
    <div className={`@container ${compact ? "space-y-1.5" : "space-y-2"}`}>
      <div className={gridClass}>
        {segments.map((seg) => (
          <div
            key={seg.key}
            className={`${itemLayoutClass} ${
              wholeNumbers ? seg.colAlignWhole : seg.colAlignDecimal
            }`}
          >
            <span className="whitespace-nowrap text-[11.5px] font-medium leading-tight text-[var(--ink-secondary)] sm:text-[12.5px]">
              {seg.label}
            </span>
            <span
              className={`whitespace-nowrap font-bold leading-none text-[var(--ink-primary)] ${
                compact ? "text-sm" : "text-[15px] sm:text-[17px]"
              }`}
            >
              {seg.display}
            </span>
          </div>
        ))}
      </div>

      <div
        role="img"
        aria-label={`Xác suất 1X2: Chủ thắng ${displayLabels[0]}, Hòa ${displayLabels[1]}, Khách thắng ${displayLabels[2]}`}
        className={`flex w-full gap-[2px] overflow-hidden rounded-full bg-[var(--bg-subtle)] ${
          compact ? "h-1.5" : "h-[7px]"
        }`}
      >
        {segments.map((seg) =>
          seg.width > 0 ? (
            <div
              key={seg.key}
              style={{ width: `${seg.width}%`, ...seg.bgStyle }}
              className={`h-full first:rounded-l-full last:rounded-r-full ${seg.bgClass}`}
            />
          ) : null
        )}
      </div>
    </div>
  );
}
