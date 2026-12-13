/**
 * A basic limit on AI calls per visitor, kept in the worker's memory.
 *
 * Be honest about what this is: memory is lost whenever the worker restarts, and
 * Cloudflare runs many copies of a worker at once, each with its own memory. So this
 * stops one browser from hammering the AI by accident; it is not a firm daily limit.
 * A real limit would need shared storage, which the owner can decide on later.
 */

export const AI_CALLS_PER_HOUR = 30;
const HOUR_MS = 60 * 60 * 1000;
/** Forget the oldest visitors once this many are tracked, so memory stays small. */
const MAX_TRACKED = 5_000;

export interface RateLimiter {
  /** Records one call for `key`. Returns false, and records nothing, when over the limit. */
  take(key: string): boolean;
}

export function createRateLimiter({
  max = AI_CALLS_PER_HOUR,
  windowMs = HOUR_MS,
  now = Date.now,
  maxTracked = MAX_TRACKED,
}: { max?: number; windowMs?: number; now?: () => number; maxTracked?: number } = {}): RateLimiter {
  const calls = new Map<string, number[]>();
  return {
    take(key) {
      const time = now();
      const recent = (calls.get(key) ?? []).filter((at) => time - at < windowMs);
      if (recent.length >= max) {
        calls.set(key, recent);
        return false;
      }
      recent.push(time);
      // Delete and set again so the Map keeps the most recently seen visitors last.
      calls.delete(key);
      calls.set(key, recent);
      while (calls.size > maxTracked) {
        const oldest = calls.keys().next().value;
        if (oldest === undefined) break;
        calls.delete(oldest);
      }
      return true;
    },
  };
}

/** One limiter for the whole worker. */
export const ipLimiter = createRateLimiter();
