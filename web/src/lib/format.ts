const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";
const MIN_FAIR_ODDS_PROB = 0.005;

const WEEKDAY_VI: Record<string, string> = {
  Sun: "Chủ Nhật",
  Mon: "Thứ Hai",
  Tue: "Thứ Ba",
  Wed: "Thứ Tư",
  Thu: "Thứ Năm",
  Fri: "Thứ Sáu",
  Sat: "Thứ Bảy",
};

const vnPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: VIETNAM_TIMEZONE,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function parseValidDate(utcIso: string | null | undefined): Date | null {
  if (!utcIso) return null;
  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function getVietnamDateParts(date: Date): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of vnPartsFormatter.formatToParts(date)) {
    if (part.type !== "literal") {
      parts[part.type] = part.value;
    }
  }
  return parts;
}

export function formatPercent(prob: number | null | undefined): string {
  if (prob == null || !Number.isFinite(prob) || prob < 0 || prob > 1) {
    return "—";
  }
  return `${(prob * 100).toFixed(1)}%`;
}

export function formatWholePercent(prob: number | null | undefined): string {
  if (prob == null || !Number.isFinite(prob) || prob < 0 || prob > 1) {
    return "—";
  }
  return `${Math.round(prob * 100)}%`;
}

/**
 * Rounds a valid probability tuple (summing to ~1) into integer percentages
 * using the largest-remainder method so displayed whole labels always sum to 100%.
 * Missing or invalid entries stay null (never coerced to 0).
 */
export function roundPercentagesToHundred(
  probs: ReadonlyArray<number | null | undefined>
): Array<number | null> {
  const validFlags = probs.map(
    (p): p is number =>
      p != null && Number.isFinite(p) && p >= 0 && p <= 1
  );

  if (probs.length === 0 || !validFlags.every(Boolean)) {
    return probs.map((p) =>
      p != null && Number.isFinite(p) && p >= 0 && p <= 1
        ? Math.round(p * 100)
        : null
    );
  }

  const values = probs as number[];
  const sum = values.reduce((acc, v) => acc + v, 0);
  if (Math.abs(sum - 1) > 0.002) {
    return values.map((v) => Math.round(v * 100));
  }

  const scaled = values.map((v) => v * 100);
  const floors = scaled.map((v) => Math.floor(v));
  let remainderUnits = 100 - floors.reduce((acc, v) => acc + v, 0);

  if (remainderUnits > 0) {
    const order = scaled
      .map((v, index) => ({
        index,
        fraction: v - floors[index],
        raw: values[index],
      }))
      .sort((a, b) => {
        if (Math.abs(b.fraction - a.fraction) > 1e-12) {
          return b.fraction - a.fraction;
        }
        if (b.raw !== a.raw) {
          return b.raw - a.raw;
        }
        return a.index - b.index;
      });

    for (let i = 0; i < order.length && remainderUnits > 0; i += 1) {
      floors[order[i].index] += 1;
      remainderUnits -= 1;
    }
  } else if (remainderUnits < 0) {
    const order = scaled
      .map((v, index) => ({
        index,
        fraction: v - floors[index],
        raw: values[index],
      }))
      .sort((a, b) => {
        if (Math.abs(a.fraction - b.fraction) > 1e-12) {
          return a.fraction - b.fraction;
        }
        if (a.raw !== b.raw) {
          return a.raw - b.raw;
        }
        return a.index - b.index;
      });

    for (let i = 0; i < order.length && remainderUnits < 0; i += 1) {
      if (floors[order[i].index] > 0) {
        floors[order[i].index] -= 1;
        remainderUnits += 1;
      }
    }
  }

  return floors;
}

export function formatFairOdds(prob: number | null | undefined): string {
  if (
    prob == null ||
    !Number.isFinite(prob) ||
    prob < MIN_FAIR_ODDS_PROB ||
    prob > 1
  ) {
    return "—";
  }
  return (1 / prob).toFixed(2);
}

export function formatVietnamTime(utcIso: string | null | undefined): string {
  const date = parseValidDate(utcIso);
  if (!date) return "—";
  const parts = getVietnamDateParts(date);
  return `${parts.hour}:${parts.minute}`;
}

export function formatVietnamDateGroup(
  utcIso: string | null | undefined
): string {
  const date = parseValidDate(utcIso);
  if (!date) return "—";
  const parts = getVietnamDateParts(date);
  const weekday = WEEKDAY_VI[parts.weekday] ?? parts.weekday;
  return `${weekday}, ${parts.day}/${parts.month}/${parts.year}`;
}

export function formatVietnamDateTime(
  utcIso: string | null | undefined
): string {
  const date = parseValidDate(utcIso);
  if (!date) return "—";
  const parts = getVietnamDateParts(date);
  return `${parts.day}/${parts.month} ${parts.hour}:${parts.minute}`;
}

export function formatExpectedGoals(xg: number | null | undefined): string {
  if (xg == null || !Number.isFinite(xg) || xg < 0) {
    return "—";
  }
  return xg.toFixed(2);
}

export function complementProb(
  prob: number | null | undefined
): number | null {
  if (prob == null || !Number.isFinite(prob) || prob < 0 || prob > 1) {
    return null;
  }
  return Math.min(1, Math.max(0, 1 - prob));
}

export function formatBrier(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(score) || score < 0) {
    return "—";
  }
  return score.toFixed(3);
}

export function getTop1x2Pick(pred: {
  prob_home: number;
  prob_draw: number;
  prob_away: number;
}): { code: "H" | "D" | "A"; label: string; prob: number } {
  if (pred.prob_home >= pred.prob_draw && pred.prob_home >= pred.prob_away) {
    return { code: "H", label: "Chủ", prob: pred.prob_home };
  }
  if (pred.prob_draw >= pred.prob_home && pred.prob_draw >= pred.prob_away) {
    return { code: "D", label: "Hòa", prob: pred.prob_draw };
  }
  return { code: "A", label: "Khách", prob: pred.prob_away };
}

export function getBinaryPick(
  probPositive: number | null | undefined,
  positiveLabel: string,
  negativeLabel: string
): { label: string; prob: number | null } {
  if (
    probPositive == null ||
    !Number.isFinite(probPositive) ||
    probPositive < 0 ||
    probPositive > 1
  ) {
    return { label: positiveLabel, prob: null };
  }
  if (probPositive >= 0.5) {
    return { label: positiveLabel, prob: probPositive };
  }
  return { label: negativeLabel, prob: complementProb(probPositive) };
}

export function formatExpectedScore(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(score) || score < 0) {
    return "—";
  }
  return score.toFixed(1);
}

export function formatSpreadLine(line: number | null | undefined): string {
  if (line == null || !Number.isFinite(line)) {
    return "—";
  }
  const rounded = Number(line.toFixed(1));
  if (rounded === 0) {
    return "0.0";
  }
  return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1);
}

export function formatSignedPoints(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val)) {
    return "—";
  }
  if (Number.isInteger(val)) {
    if (val === 0) return "0";
    return val > 0 ? `+${val}` : `${val}`;
  }
  const rounded = Number(val.toFixed(1));
  if (rounded === 0) {
    return "0.0";
  }
  return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1);
}

export function formatMae(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val) || val < 0) {
    return "—";
  }
  return `${val.toFixed(1)} điểm`;
}
