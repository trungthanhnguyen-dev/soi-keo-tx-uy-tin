import { formatPercent } from "@/lib/format";

interface ProbabilityBarProps {
  probHome: number;
  probDraw: number;
  probAway: number;
  compact?: boolean;
}

function clampPercentage(prob: number): number {
  if (!Number.isFinite(prob) || prob < 0) return 0;
  if (prob > 1) return 100;
  return prob * 100;
}

export function ProbabilityBar({
  probHome,
  probDraw,
  probAway,
  compact = false,
}: ProbabilityBarProps) {
  const homePct = clampPercentage(probHome);
  const drawPct = clampPercentage(probDraw);
  const awayPct = clampPercentage(probAway);
  const total = homePct + drawPct + awayPct;

  const homeFlex = total > 0 ? (homePct / total) * 100 : 33.33;
  const drawFlex = total > 0 ? (drawPct / total) * 100 : 33.33;
  const awayFlex = total > 0 ? (awayPct / total) * 100 : 33.34;

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Xác suất 1X2: Chủ ${formatPercent(probHome)}, Hòa ${formatPercent(probDraw)}, Khách ${formatPercent(probAway)}`}
        className={`flex w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] ${
          compact ? "h-2" : "h-2.5"
        }`}
      >
        <div
          style={{ width: `${homeFlex}%` }}
          className="bg-[var(--accent-pitch)]"
        />
        <div
          style={{ width: `${drawFlex}%` }}
          className="bg-[var(--accent-draw)]"
        />
        <div
          style={{ width: `${awayFlex}%` }}
          className="bg-[var(--accent-away)]"
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent-pitch)]"
          />
          <span className="text-[var(--ink-muted)]">1</span>
          <span className="font-semibold text-[var(--ink-primary)]">
            {formatPercent(probHome)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent-draw)]"
          />
          <span className="text-[var(--ink-muted)]">X</span>
          <span className="font-semibold text-[var(--ink-primary)]">
            {formatPercent(probDraw)}
          </span>
        </div>

        <div className="flex items-center justify-end gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent-away)]"
          />
          <span className="text-[var(--ink-muted)]">2</span>
          <span className="font-semibold text-[var(--ink-primary)]">
            {formatPercent(probAway)}
          </span>
        </div>
      </div>
    </div>
  );
}
