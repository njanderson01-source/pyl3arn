import { randomBytes, createHash } from "node:crypto";

export const newId = (bytes = 12) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const now = () => Date.now();
export const DAY = 24 * 60 * 60 * 1000;
/** UTC calendar day / month keys used for usage accounting. */
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const monthKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
export function parseJson<T>(s: unknown, fallback: T): T {
  if (typeof s !== "string") return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}
