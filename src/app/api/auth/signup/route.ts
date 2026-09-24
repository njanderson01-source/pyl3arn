import { z } from "zod";
import { route, json, HttpError } from "@/lib/server/http";
import { hashPassword } from "@/lib/server/auth/password";
import { createSession, sessionCookie } from "@/lib/server/auth/session";
import { createUser, usernameSchema, emailSchema, passwordSchema } from "@/lib/server/users";

const Body = z.object({
  username: usernameSchema,
  email: z.union([emailSchema, z.literal("")]).optional(),
  password: passwordSchema,
  displayName: z.string().trim().max(60).optional(),
});

export const POST = route({ body: Body, limits: [{ name: "signup", limit: 10, windowMs: 3600_000 }] }, async ({ db, body, user, req }) => {
  if (user) throw new HttpError(409, "signed_in", "You're already signed in. Sign out first, or use “Save my progress” to claim a guest account.");
  const id = await createUser(db, { username: body.username, email: body.email || null, passwordHash: await hashPassword(body.password), displayName: body.displayName || body.username, isGuest: false });
  const s = await createSession(db, id, req.headers.get("user-agent"));
  const res = json({ ok: true, csrfToken: s.csrfToken });
  res.cookies.set(sessionCookie(s.token));
  return res;
});
