import { route, json, HttpError } from "@/lib/server/http";
import { createSession, sessionCookie } from "@/lib/server/auth/session";
import { createUser } from "@/lib/server/users";

export const POST = route({ limits: [{ name: "guest", limit: 20, windowMs: 3600_000 }] }, async ({ db, user, req }) => {
  if (user) throw new HttpError(409, "signed_in", "You're already signed in.");
  const id = await createUser(db, { username: null, email: null, passwordHash: null, displayName: "Guest", isGuest: true });
  const s = await createSession(db, id, req.headers.get("user-agent"));
  const res = json({ ok: true, csrfToken: s.csrfToken });
  res.cookies.set(sessionCookie(s.token));
  return res;
});
