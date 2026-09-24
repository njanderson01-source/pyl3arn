import { z } from "zod";
import { route, json, HttpError } from "@/lib/server/http";
import { verifyPassword, burnPasswordCheck } from "@/lib/server/auth/password";
import { createSession, sessionCookie, destroySession } from "@/lib/server/auth/session";
import { findByLogin } from "@/lib/server/users";
import { rateLimit } from "@/lib/server/ratelimit";

const Body = z.object({ login: z.string().trim().min(1).max(254), password: z.string().min(1).max(200) });

export const POST = route({ body: Body, limits: [{ name: "login-ip", limit: 20, windowMs: 15 * 60_000 }] }, async ({ db, body, user, req }) => {
  const perAccount = await rateLimit(db, `login-acct:${body.login.toLowerCase()}`, 8, 15 * 60_000);
  if (!perAccount.ok) throw new HttpError(429, "rate_limited", `Too many sign-in attempts for this account. Try again in ${perAccount.retryAfter} seconds.`, { retryAfter: perAccount.retryAfter });
  const row = await findByLogin(db, body.login);
  if (!row) { await burnPasswordCheck(body.password); throw new HttpError(401, "bad_credentials", "Username/email or password is incorrect."); }
  if (!(await verifyPassword(body.password, row.password_hash))) throw new HttpError(401, "bad_credentials", "Username/email or password is incorrect.");
  if (user) await destroySession(db, user.sessionId);
  const s = await createSession(db, row.id, req.headers.get("user-agent"));
  const res = json({ ok: true, csrfToken: s.csrfToken });
  res.cookies.set(sessionCookie(s.token));
  return res;
});
