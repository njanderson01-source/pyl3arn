import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Db } from "@/lib/db";
import { DAY, newId, now, sha256 } from "../util";

export const SESSION_COOKIE = "pt_session";
export const SESSION_TTL = 30 * DAY;
const TOUCH_EVERY = 60 * 60 * 1000;

export interface SessionUser {
  id: string;
  username: string | null;
  email: string | null;
  displayName: string;
  isGuest: boolean;
  onboarded: boolean;
  sessionId: string;
  csrfToken: string;
}

export function cookieSecure() {
  if (process.env.COOKIE_SECURE === "0") return false;
  if (process.env.COOKIE_SECURE === "1") return true;
  return process.env.NODE_ENV === "production";
}

export function sessionCookie(token: string, maxAgeMs = SESSION_TTL) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(),
    path: "/",
    maxAge: Math.floor(maxAgeMs / 1000),
  };
}

export async function createSession(db: Db, userId: string, userAgent?: string | null) {
  const token = randomBytes(32).toString("base64url");
  const t = now();
  const csrf = newId(24);
  await db.run(
    `INSERT INTO sessions (id, user_id, created_at, expires_at, last_seen_at, csrf_token, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [sha256(token), userId, t, t + SESSION_TTL, t, csrf, (userAgent ?? "").slice(0, 200)],
  );
  return { token, csrfToken: csrf };
}

interface Row { sid: string; expires_at: number; last_seen_at: number; csrf_token: string; id: string; username: string | null; email: string | null; display_name: string; is_guest: number; onboarded: number }

/** Resolves a raw cookie token to a user, extending the session (sliding expiry). */
export async function getSessionUser(db: Db, token: string | undefined | null): Promise<SessionUser | null> {
  if (!token || token.length > 200) return null;
  const sid = sha256(token);
  const r = await db.get<Row>(
    `SELECT s.id AS sid, s.expires_at, s.last_seen_at, s.csrf_token, u.id, u.username, u.email, u.display_name, u.is_guest, u.onboarded
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`, [sid]);
  if (!r) return null;
  const t = now();
  if (Number(r.expires_at) < t) {
    await db.run(`DELETE FROM sessions WHERE id = ?`, [sid]);
    return null;
  }
  if (t - Number(r.last_seen_at) > TOUCH_EVERY) {
    await db.run(`UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?`, [t, t + SESSION_TTL, sid]);
  }
  return {
    id: r.id, username: r.username, email: r.email, displayName: r.display_name,
    isGuest: !!Number(r.is_guest), onboarded: !!Number(r.onboarded), sessionId: sid, csrfToken: r.csrf_token,
  };
}

export async function destroySession(db: Db, sessionId: string) {
  await db.run(`DELETE FROM sessions WHERE id = ?`, [sessionId]);
}
export async function destroyAllSessions(db: Db, userId: string, exceptSessionId?: string) {
  if (exceptSessionId) await db.run(`DELETE FROM sessions WHERE user_id = ? AND id <> ?`, [userId, exceptSessionId]);
  else await db.run(`DELETE FROM sessions WHERE user_id = ?`, [userId]);
}

export function csrfMatches(expected: string, given: string | null) {
  if (!given) return false;
  const a = Buffer.from(expected), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
