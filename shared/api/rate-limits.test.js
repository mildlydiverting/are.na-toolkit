import { describe, it, expect } from 'vitest';
import { RATE_LIMITS, gapFor, gapsForTier, limitsForTier } from './rate-limits.js';

describe('rate limits', () => {
  it('matches the published tiers', () => {
    expect(RATE_LIMITS.free).toEqual({ reads: 120, writes: 30, writesPerHour: 300 });
    expect(RATE_LIMITS.premium).toEqual({ reads: 300, writes: 60, writesPerHour: 1500 });
    expect(RATE_LIMITS.supporter).toEqual({ reads: 600, writes: 120, writesPerHour: 3000 });
  });

  it('gapFor keeps a 10% margin without float drift', () => {
    expect(gapFor(30)).toBe(2200);
    expect(gapFor(60)).toBe(1100);
    expect(gapFor(120)).toBe(550);
  });

  it('gapsForTier: read gap has a 150 ms floor', () => {
    expect(gapsForTier('free')).toMatchObject({ gap: 550, writeGap: 2200, writesPerHour: 300 });
    expect(gapsForTier('premium')).toMatchObject({ gap: 220, writeGap: 1100 });
    expect(gapsForTier('supporter')).toMatchObject({ gap: 150, writeGap: 550, writesPerHour: 3000 });
  });

  it('unknown or missing tiers get the Free limits', () => {
    expect(limitsForTier('plus-plus')).toBe(RATE_LIMITS.free);
    expect(gapsForTier(undefined)).toEqual(gapsForTier('free'));
  });

  it('guests read at 30/min and borrow the Free write gap', () => {
    expect(gapsForTier('guest')).toMatchObject({ gap: 2200, writeGap: 2200 });
  });
});
