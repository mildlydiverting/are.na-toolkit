// are.na rate limits by account tier, from https://www.are.na/developers/explore
// Reads and writes have separate budgets; writes also have an hourly cap.
// Supporter is being renamed ("Plus Plus"): add the new API tier string here once it appears.
export const RATE_LIMITS = {
  guest: { reads: 30, writes: 0, writesPerHour: 0 }, // unauthenticated, per IP; cannot write
  free: { reads: 120, writes: 30, writesPerHour: 300 },
  premium: { reads: 300, writes: 60, writesPerHour: 1500 },
  supporter: { reads: 600, writes: 120, writesPerHour: 3000 },
};

// An unknown tier name gets the Free limits: slower, but never over budget.
export const DEFAULT_TIER = 'free';
export const MIN_GAP_MS = 150; // the toolkit's floor between requests
export const RATE_MARGIN_PCT = 110; // stay 10% under each limit
export const HOURLY_CAP_FRACTION = 0.95; // pause before the last 5% of the hourly write budget

export function limitsForTier(tier) {
  return RATE_LIMITS[tier] || RATE_LIMITS[DEFAULT_TIER];
}

// Milliseconds between requests that keeps `perMinute` requests a minute, with the margin. Integer maths avoids float drift.
export function gapFor(perMinute) {
  return Math.ceil((60_000 * RATE_MARGIN_PCT) / (100 * perMinute));
}

// { gap, writeGap, writesPerHour } for a tier. Guests can't write, so their writeGap is the Free one (the API refuses anyway).
export function gapsForTier(tier) {
  const l = limitsForTier(tier);
  const writes = l.writes || RATE_LIMITS[DEFAULT_TIER].writes;
  return {
    gap: Math.max(MIN_GAP_MS, gapFor(l.reads)),
    writeGap: gapFor(writes),
    writesPerHour: l.writesPerHour || RATE_LIMITS[DEFAULT_TIER].writesPerHour,
  };
}
