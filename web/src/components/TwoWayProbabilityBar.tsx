import { formatPercent } from "@/lib/format";

interface TwoWayProbabilityBarProps {
  homeLabel: string;
  awayLabel: string;
  probHome: number;
  probAway: number;
  compact?: boolean;
}

function clampPercentage(prob: number): number {
  if (!Number.isFinite(prob) || prob < 0) return 0;
  if (prob > 1) return 100;
  return prob * 100;
}

export function TwoWayProbabilityBar({
  homeLabel,
  awayLabel,
  probHome,
  probAway,
  compact = false,
}: TwoWayProbabilityBarProps) {
  const homePct = clampPercentage(probHome);
  const awayPct = clampPercentage(probAway);
  const total = homePct + awayPct;

  const homeWidth = total > 0 ? (homePct / total) * 100 : 0;
  const awayWidth = total > 0 ? (awayPct / total) * 100 : 0;

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <div
        role="img"
        aria-label={`Xác suất thắng: ${homeLabel} ${formatPercent(probHome)}, ${awayLabel} ${formatPercent(probAway)}`}
        className={`flex w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] ${
          compact ? "h-2" : "h-2.5"
        }`}
      >
        <div style={{ width: `${homeWidth}%` }} className="bg-[var(--bar-home)]" />
        <div style={{ width: `${awayWidth}%` }} className="bg-[var(--bar-away)]" />
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
        {compact ? (
          <>
            <div className="flex flex-wrap items-baseline justify-start gap-x-1 gap-y-0.5 text-xs">
              <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--bar-home)]"
                />
                <span className="[overflow-wrap:break-word]">{homeLabel}</span>
              </span>
              <span className="whitespace-nowrap font-semibold text-[var(--ink-primary)]">
                {formatPercent(probHome)}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-end gap-x-1 gap-y-0.5 text-right text-xs">
              <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--bar-away)]"
                />
                <span className="[overflow-wrap:break-word]">{awayLabel}</span>
              </span>
              <span className="whitespace-nowrap font-semibold text-[var(--ink-primary)]">
                {formatPercent(probAway)}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col items-start gap-1 text-left">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--bar-home)]"
                />
                <span className="[overflow-wrap:break-word]">{homeLabel}</span>
              </span>
              <span className="text-lg font-bold leading-tight text-[var(--ink-primary)] sm:text-xl">
                {formatPercent(probHome)}
              </span>
            </div>

            <div className="flex flex-col items-end gap-1 text-right">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--bar-away)]"
                />
                <span className="[overflow-wrap:break-word]">{awayLabel}</span>
              </span>
              <span className="text-lg font-bold leading-tight text-[var(--ink-primary)] sm:text-xl">
                {formatPercent(probAway)}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
