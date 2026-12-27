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

  const homeWidth = total > 0 ? (homePct / total) * 100 : 0;
  const drawWidth = total > 0 ? (drawPct / total) * 100 : 0;
  const awayWidth = total > 0 ? (awayPct / total) * 100 : 0;

  const segments = [
    {
      key: "home",
      label: "Chủ",
      prob: probHome,
      width: homeWidth,
      colorClass: "bg-[var(--bar-home)]",
      alignClass: "items-start text-left",
      inlineAlignClass: "justify-start",
    },
    {
      key: "draw",
      label: "Hòa",
      prob: probDraw,
      width: drawWidth,
      colorClass: "bg-[var(--bar-draw)]",
      alignClass: "items-center text-center",
      inlineAlignClass: "justify-center",
    },
    {
      key: "away",
      label: "Khách",
      prob: probAway,
      width: awayWidth,
      colorClass: "bg-[var(--bar-away)]",
      alignClass: "items-end text-right",
      inlineAlignClass: "justify-end",
    },
  ] as const;

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <div
        role="img"
        aria-label={`Xác suất 1X2: Chủ ${formatPercent(probHome)}, Hòa ${formatPercent(probDraw)}, Khách ${formatPercent(probAway)}`}
        className={`flex w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] ${
          compact ? "h-2" : "h-2.5"
        }`}
      >
        {segments.map((seg) => (
          <div
            key={seg.key}
            style={{ width: `${seg.width}%` }}
            className={seg.colorClass}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-x-2 gap-y-1 tabular-nums">
        {segments.map((seg) =>
          compact ? (
            <div
              key={seg.key}
              className={`flex flex-wrap items-baseline gap-x-1 gap-y-0.5 text-xs ${seg.inlineAlignClass}`}
            >
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[var(--ink-secondary)]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${seg.colorClass}`}
                />
                <span>{seg.label}</span>
              </span>
              <span className="whitespace-nowrap font-semibold text-[var(--ink-primary)]">
                {formatPercent(seg.prob)}
              </span>
            </div>
          ) : (
            <div
              key={seg.key}
              className={`flex flex-col gap-1 ${seg.alignClass}`}
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[var(--ink-secondary)]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${seg.colorClass}`}
                />
                <span>{seg.label}</span>
              </span>
              <span className="text-base font-bold leading-tight text-[var(--ink-primary)] sm:text-xl">
                {formatPercent(seg.prob)}
              </span>
            </div>
          )
        )}
      </div>
    </div>
  );
}
