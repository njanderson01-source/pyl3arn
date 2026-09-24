import { route, json } from "@/lib/server/http";
import { destroyAllSessions, sessionCookie } from "@/lib/server/auth/session";

export const POST = route({ auth: "required" }, async ({ db, user }) => {
  await destroyAllSessions(db, user!.id);
  const res = json({ ok: true });
  res.cookies.set(sessionCookie("", 0));
  return res;
});
