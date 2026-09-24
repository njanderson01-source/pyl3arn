import "server-only";
/**
 * In-memory fixed-window counters (no database). They apply per server instance: on Vercel a single
 * low-traffic app is usually served by one warm instance, but a cold start or a second instance starts
 * with fresh counters. That's why the hard money guarantees do NOT rely on these (see tutor/README):
 * they are abuse throttles; the AI Gateway's own credit balance and the free-credit ceiling are the real caps.
 */
const buckets = new Map<string, { windowStart: number; count: number }>();

export function scale() {
  const n = Number(process.env.RATE_LIMIT_SCALE ?? 1);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Counts one hit; returns whether it was allowed plus what's left. */
export function hit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const start = Math.floor(now / windowMs) * windowMs;
  const b = buckets.get(key);
  const cur = b && b.windowStart === start ? b : { windowStart: start, count: 0 };
  if (cur.count >= limit) { buckets.set(key, cur); return { ok: false, remaining: 0, resetAt: start + windowMs }; }
  cur.count += 1;
  buckets.set(key, cur);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.windowStart < start - windowMs) buckets.delete(k);
  return { ok: true, remaining: limit - cur.count, resetAt: start + windowMs };
}

/** Reads without counting. */
export function peek(key: string, limit: number, windowMs: number, now = Date.now()) {
  const start = Math.floor(now / windowMs) * windowMs;
  const b = buckets.get(key);
  const used = b && b.windowStart === start ? b.count : 0;
  return { remaining: Math.max(0, limit - used), used };
}

/** Gives a hit back (e.g. when the upstream call failed and shouldn't count). */
export function refund(key: string, windowMs: number, now = Date.now()) {
  const start = Math.floor(now / windowMs) * windowMs;
  const b = buckets.get(key);
  if (b && b.windowStart === start && b.count > 0) b.count -= 1;
}

export function __resetLimits() { buckets.clear(); }
