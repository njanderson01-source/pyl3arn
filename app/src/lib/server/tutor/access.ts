import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Private tutor access (a single operator-chosen code, no accounts).
 *
 * - TUTOR_ACCESS_CODE: the code. If unset, the tutor is DISABLED (never open).
 * - TUTOR_TOKEN_SECRET: random server secret used to sign device tokens. If unset, the tutor is disabled too.
 *
 * Redeeming the code returns a signed token ("v1.<issuedAtSec>.<sig>") that the device keeps and sends as
 * `Authorization: Bearer …`. The signature covers a keyed fingerprint of the code, so rotating EITHER the
 * code or the secret invalidates every token. The raw code is never stored by the client.
 *
 * Brute-force protection (in memory, per server instance): 5 wrong codes from one IP within 15 minutes
 * locks that IP out of redeeming for 15 minutes; 50 wrong codes overall in an hour pauses redeeming for
 * everyone for the rest of that hour (already-issued tokens keep working). Every wrong code gets the same
 * answer, so nothing reveals how close a guess was.
 */
const TOKEN_TTL_SEC = 365 * 24 * 3600;
export const IP_MAX_FAILS = 5;
export const IP_WINDOW_MS = 15 * 60_000;
export const GLOBAL_MAX_FAILS = 50;
export const GLOBAL_WINDOW_MS = 60 * 60_000;

const ipFails = new Map<string, { at: number[]; lockedUntil: number }>();
let globalFails: number[] = [];
let globalLockedUntil = 0;

export function __resetAccess() { ipFails.clear(); globalFails = []; globalLockedUntil = 0; }

function secrets() {
  const code = process.env.TUTOR_ACCESS_CODE ?? "";
  const secret = process.env.TUTOR_TOKEN_SECRET ?? "";
  return code.length >= 4 && secret.length >= 32 ? { code, secret } : null;
}
export const accessConfigured = () => secrets() !== null;

const hmac = (key: string, msg: string) => createHmac("sha256", key).update(msg).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

function sign(secret: string, code: string, iat: number) {
  const fp = hmac(secret, `tutor-code|${code}`).toString("base64url");
  return hmac(secret, `tutor-token|v1|${iat}|${fp}`).toString("base64url");
}

export function verifyToken(token: string | null | undefined, now = Date.now()): boolean {
  const s = secrets();
  if (!s || !token || token.length > 200) return false;
  const m = /^v1\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return false;
  const iat = Number(m[1]);
  const nowSec = Math.floor(now / 1000);
  if (iat > nowSec + 300 || nowSec - iat > TOKEN_TTL_SEC) return false;
  return same(Buffer.from(m[2]), Buffer.from(sign(s.secret, s.code, iat)));
}

export function tokenFromRequest(req: NextRequest) {
  const h = req.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : null;
}

export type RedeemResult = { ok: true; token: string } | { ok: false; reason: "invalid" | "locked" | "disabled"; retryAfterSec?: number };

export function redeemCode(ip: string, code: unknown, now = Date.now()): RedeemResult {
  const s = secrets();
  if (!s) return { ok: false, reason: "disabled" };
  const rec = ipFails.get(ip) ?? { at: [], lockedUntil: 0 };
  rec.at = rec.at.filter((t) => now - t < IP_WINDOW_MS);
  globalFails = globalFails.filter((t) => now - t < GLOBAL_WINDOW_MS);
  const lockedUntil = Math.max(rec.lockedUntil, globalLockedUntil);
  if (lockedUntil > now) return { ok: false, reason: "locked", retryAfterSec: Math.ceil((lockedUntil - now) / 1000) };

  // Compare fixed-length keyed digests so timing doesn't depend on where (or whether) the strings differ.
  const given = typeof code === "string" ? code.trim().slice(0, 200) : "";
  const good = same(hmac(s.secret, `cmp|${given}`), hmac(s.secret, `cmp|${s.code}`));
  if (good) {
    ipFails.delete(ip);
    const iat = Math.floor(now / 1000);
    return { ok: true, token: `v1.${iat}.${sign(s.secret, s.code, iat)}` };
  }
  rec.at.push(now); globalFails.push(now);
  if (rec.at.length >= IP_MAX_FAILS) rec.lockedUntil = now + IP_WINDOW_MS;
  if (globalFails.length >= GLOBAL_MAX_FAILS) globalLockedUntil = Math.floor(now / GLOBAL_WINDOW_MS) * GLOBAL_WINDOW_MS + GLOBAL_WINDOW_MS;
  ipFails.set(ip, rec);
  if (ipFails.size > 5000) for (const [k, v] of ipFails) if (v.lockedUntil < now && !v.at.some((t) => now - t < IP_WINDOW_MS)) ipFails.delete(k);
  const l = Math.max(rec.lockedUntil, globalLockedUntil);
  return l > now ? { ok: false, reason: "locked", retryAfterSec: Math.ceil((l - now) / 1000) } : { ok: false, reason: "invalid" };
}
