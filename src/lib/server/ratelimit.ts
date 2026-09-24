import "server-only";
import type { Db } from "@/lib/db";

/** Fixed-window limiter stored in the database, so it works across serverless instances. */
export async function rateLimit(db: Db, key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfter: number }> {
  const t = Date.now();
  const cutoff = t - windowMs;
  const row = await db.get<{ count: number; window_start: number }>(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < ? THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < ? THEN ? ELSE rate_limits.window_start END
     RETURNING count, window_start`,
    [key, t, cutoff, cutoff, t],
  );
  const count = Number(row?.count ?? 1);
  const start = Number(row?.window_start ?? t);
  if (Math.random() < 0.01) await db.run(`DELETE FROM rate_limits WHERE window_start < ?`, [t - 7 * 24 * 3600 * 1000]);
  return { ok: count <= limit, retryAfter: Math.max(1, Math.ceil((start + windowMs - t) / 1000)) };
}
