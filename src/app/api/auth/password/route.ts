import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";
import { hashPassword, verifyPassword } from "@/lib/server/auth/password";
import { destroyAllSessions } from "@/lib/server/auth/session";
import { passwordSchema } from "@/lib/server/users";

const Body = z.object({ current: z.string().min(1).max(200), next: passwordSchema });

export const POST = route({ auth: "required", body: Body, limits: [{ name: "password", limit: 10, windowMs: 3600_000, by: "user" }] }, async ({ db, body, user }) => {
  const row = await db.get<{ password_hash: string | null }>(`SELECT password_hash FROM users WHERE id = ?`, [user!.id]);
  if (!(await verifyPassword(body.current, row?.password_hash))) throw new HttpError(401, "bad_credentials", "Your current password is incorrect.");
  await db.run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [await hashPassword(body.next), Date.now(), user!.id]);
  await destroyAllSessions(db, user!.id, user!.sessionId);
  return { ok: true };
});
