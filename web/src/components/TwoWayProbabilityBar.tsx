import { formatPercent, roundPercentagesToHundred } from "@/lib/format";

interface TwoWayProbabilityBarProps {
  homeLabel: string;
  awayLabel: string;
  probHome: number | null | undefined;
  probAway: number | null | undefined;
  homeColor?: string;
  awayColor?: string;
  compact?: boolean;
  wholeNumbers?: boolean;
}

function clampPercentage(prob: number | null | undefined): number {
  if (prob == null || !Number.isFinite(prob) || prob < 0) return 0;
  if (prob > 1) return 100;
  return prob * 100;
}

export function TwoWayProbabilityBar({
  homeLabel,
  awayLabel,
  probHome,
  probAway,
  homeColor,
  awayColor,
  compact = false,
  wholeNumbers = false,
}: TwoWayProbabilityBarProps) {
  const roundedWhole = wholeNumbers
    ? roundPercentagesToHundred([probHome, probAway])
    : null;
  const homeDisplay = roundedWhole
    ? roundedWhole[0] != null
      ? `${roundedWhole[0]}%`
      : "—"
    : formatPercent(probHome);
  const awayDisplay = roundedWhole
    ? roundedWhole[1] != null
      ? `${roundedWhole[1]}%`
      : "—"
    : formatPercent(probAway);

  const homePct = clampPercentage(probHome);
  const awayPct = clampPercentage(probAway);
  const total = homePct + awayPct;

  const homeWidth = total > 0 ? (homePct / total) * 100 : 0;
  const awayWidth = total > 0 ? (awayPct / total) * 100 : 0;

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      <div className="grid grid-cols-2 items-end gap-x-2 tabular-nums min-[360px]:items-baseline">
        <div className="flex min-w-0 flex-col items-start gap-0.5 text-left min-[360px]:flex-row min-[360px]:items-baseline min-[360px]:gap-1.5">
          <span className="text-[11.5px] font-medium leading-tight text-[var(--ink-secondary)] sm:text-[12.5px] [overflow-wrap:break-word]">
            {homeLabel}
          </span>
          <span
            className={`whitespace-nowrap font-bold leading-none text-[var(--ink-primary)] ${
              compact ? "text-sm" : "text-[15px] sm:text-[17px]"
            }`}
          >
            {homeDisplay}
          </span>
        </div>

        <div className="flex min-w-0 flex-col items-end gap-0.5 text-right min-[360px]:flex-row min-[360px]:items-baseline min-[360px]:justify-end min-[360px]:gap-1.5">
          <span className="text-[11.5px] font-medium leading-tight text-[var(--ink-secondary)] sm:text-[12.5px] [overflow-wrap:break-word]">
            {awayLabel}
          </span>
          <span
            className={`whitespace-nowrap font-bold leading-none text-[var(--ink-primary)] ${
              compact ? "text-sm" : "text-[15px] sm:text-[17px]"
            }`}
          >
            {awayDisplay}
          </span>
        </div>
      </div>

      <div
        role="img"
        aria-label={`Xác suất thắng: ${homeLabel} ${homeDisplay}, ${awayLabel} ${awayDisplay}`}
        className={`flex w-full gap-[2px] overflow-hidden rounded-full bg-[var(--bg-subtle)] ${
          compact ? "h-1.5" : "h-[7px]"
        }`}
      >
        {homeWidth > 0 && (
          <div
            style={{
              width: `${homeWidth}%`,
              ...(homeColor ? { backgroundColor: homeColor } : {}),
            }}
            className={`h-full rounded-l-full ${homeColor ? "" : "bg-[var(--bar-home)]"}`}
          />
        )}
        {awayWidth > 0 && (
          <div
            style={{
              width: `${awayWidth}%`,
              ...(awayColor ? { backgroundColor: awayColor } : {}),
            }}
            className={`h-full rounded-r-full ${awayColor ? "" : "bg-[var(--bar-away)]"}`}
          />
        )}
      </div>
    </div>
  );
}
