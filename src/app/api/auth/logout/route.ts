import { route, json } from "@/lib/server/http";
import { destroySession, sessionCookie } from "@/lib/server/auth/session";

export const POST = route({}, async ({ db, user }) => {
  if (user) await destroySession(db, user.sessionId);
  const res = json({ ok: true });
  res.cookies.set(sessionCookie("", 0));
  return res;
});
