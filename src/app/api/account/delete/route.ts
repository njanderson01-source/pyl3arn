import { z } from "zod";
import { route, json, HttpError } from "@/lib/server/http";
import { verifyPassword } from "@/lib/server/auth/password";
import { sessionCookie } from "@/lib/server/auth/session";

const Body = z.object({ confirm: z.literal("DELETE"), password: z.string().max(200).optional() });

export const POST = route({ auth: "required", body: Body }, async ({ db, body, user }) => {
  if (!user!.isGuest) {
    const row = await db.get<{ password_hash: string | null }>(`SELECT password_hash FROM users WHERE id = ?`, [user!.id]);
    if (!(await verifyPassword(body.password ?? "", row?.password_hash))) throw new HttpError(401, "bad_credentials", "Password is incorrect.");
  }
  await db.tx(async (t) => {
    for (const table of ["sessions", "settings", "lesson_progress", "attempts", "hint_usage", "code_saves", "projects", "mastery", "review_items", "mistakes", "activity", "tutor_messages"]) {
      await t.run(`DELETE FROM ${table} WHERE user_id = ?`, [user!.id]);
    }
    await t.run(`DELETE FROM users WHERE id = ?`, [user!.id]);
  });
  const res = json({ ok: true });
  res.cookies.set(sessionCookie("", 0));
  return res;
});
