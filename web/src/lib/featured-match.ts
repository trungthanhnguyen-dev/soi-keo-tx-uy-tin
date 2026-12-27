import type { MatchWithPrediction, Prediction } from "@/lib/types";

const PROB_1X2_SUM_TOLERANCE = 0.0001;

function isValidUnitProbability(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function isValid1x2Probabilities(
  probs: Pick<Prediction, "prob_home" | "prob_draw" | "prob_away">
): boolean {
  const { prob_home: home, prob_draw: draw, prob_away: away } = probs;
  if (
    !isValidUnitProbability(home) ||
    !isValidUnitProbability(draw) ||
    !isValidUnitProbability(away)
  ) {
    return false;
  }

  return Math.abs(home + draw + away - 1) <= PROB_1X2_SUM_TOLERANCE;
}

function hasValidFeaturedPrediction(match: MatchWithPrediction): boolean {
  const pred = match.prediction;
  if (!pred || !pred.is_current) {
    return false;
  }

  return isValid1x2Probabilities(pred);
}

/**
 * Picks at most one featured match from the given date group:
 * nearest strictly upcoming kickoff with a current, valid 1X2 prediction.
 * Ties on kickoff time are broken by the smaller match id.
 */
export function pickFeaturedMatch(
  matches: readonly MatchWithPrediction[],
  now: Date
): MatchWithPrediction | null {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs) || matches.length === 0) {
    return null;
  }

  let best: MatchWithPrediction | null = null;
  let bestKickoffMs = Number.POSITIVE_INFINITY;

  for (const match of matches) {
    if (!hasValidFeaturedPrediction(match)) {
      continue;
    }

    const kickoffMs = new Date(match.utc_date).getTime();
    if (!Number.isFinite(kickoffMs) || kickoffMs <= nowMs) {
      continue;
    }

    if (
      best === null ||
      kickoffMs < bestKickoffMs ||
      (kickoffMs === bestKickoffMs && match.id < best.id)
    ) {
      best = match;
      bestKickoffMs = kickoffMs;
    }
  }

  return best;
}
