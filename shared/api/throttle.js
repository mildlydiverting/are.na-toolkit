// Polite pacing for are.na: spacing between requests, and on 429 back off [2, 4, 8] s,
// honouring Retry-After. Wraps a function that returns a fetch Response.
//
// Pacing follows the account's tier (see rate-limits.js), including the hourly write cap. The tier is
// learned for free: every response says it in X-RateLimit-Tier, and createArenaClient's getCurrentUser()
// passes on /me's tier. Pass `tier` to pin one (tests, or a tool that knows better); that switches the
// learning off. Until a tier is known the pace is a fixed 150 ms, so the first request goes out at that pace.
// Guests are not adopted from the header: unauthenticated reads stay at 150 ms (decision pending).
import { gapsForTier, HOURLY_CAP_FRACTION, MIN_GAP_MS } from './rate-limits.js';

export const THROTTLE_GAP_MS = MIN_GAP_MS;
export const THROTTLE_BACKOFF_S = [2, 4, 8];
const HOUR_MS = 3_600_000;

// onWait(seconds, attempt) is called before each backoff sleep, so the UI can say so.
// gap / writeGap override the tier's spacing; writeGap defaults to gap.
// Call throttled(doFetch, { write: true }) for writes; everything else is a read.
export function createThrottle({
  tier = null,
  gap = null,
  writeGap = null,
  backoff = THROTTLE_BACKOFF_S,
  sleep = ms => new Promise(r => setTimeout(r, ms)),
  now = () => Date.now(),
  onWait = null,
} = {}) {
  let nextSlot = 0;
  let lastReported = null;
  let current = tier ? gapsForTier(tier) : null;
  const pinned = Boolean(tier);
  const writeLog = []; // start times of writes in the last hour

  const readSpacing = () => gap ?? current?.gap ?? THROTTLE_GAP_MS;
  const writeSpacing = () => writeGap ?? current?.writeGap ?? readSpacing();

  // Moves a write's start past the hourly cap if it would break it.
  function applyHourlyCap(start) {
    if (!current) return start;
    const cap = Math.floor(current.writesPerHour * HOURLY_CAP_FRACTION);
    const prune = at => { while (writeLog.length && writeLog[0] <= at - HOUR_MS) writeLog.shift(); };
    prune(start);
    if (writeLog.length >= cap) {
      start = writeLog[writeLog.length - cap] + HOUR_MS + 1000;
      prune(start);
    }
    writeLog.push(start);
    return start;
  }

  // Adopts the tier the API reports for this account, unless one was pinned.
  function learnTier(res) {
    if (pinned) return;
    const reported = String(res.headers?.get?.('x-ratelimit-tier') || '').toLowerCase();
    if (reported && reported !== 'guest' && reported !== lastReported) {
      lastReported = reported;
      current = gapsForTier(reported);
    }
  }

  // Reserve the next start time synchronously, so concurrent callers queue up in order.
  async function takeSlot(write) {
    let start = Math.max(now(), nextSlot);
    if (write) start = applyHourlyCap(start);
    nextSlot = start + (write ? writeSpacing() : readSpacing());
    const wait = start - now();
    if (wait > 0) await sleep(wait);
  }

  async function throttled(doFetch, { write = false } = {}) {
    for (let attempt = 0; ; attempt++) {
      await takeSlot(write);
      const res = await doFetch();
      learnTier(res);
      if (res.status !== 429 || attempt >= backoff.length) return res;
      const retryAfter = Number(res.headers?.get?.('retry-after'));
      const seconds = retryAfter > 0 ? retryAfter : backoff[attempt];
      if (onWait) onWait(seconds, attempt + 1);
      await sleep(seconds * 1000);
    }
  }

  throttled.setTier = t => { current = t ? gapsForTier(t) : null; lastReported = null; };
  return throttled;
}
