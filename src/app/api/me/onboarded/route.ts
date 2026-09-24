import { route } from "@/lib/server/http";

export const POST = route({ auth: "required" }, async ({ db, user }) => {
  await db.run(`UPDATE users SET onboarded = 1, updated_at = ? WHERE id = ?`, [Date.now(), user!.id]);
  return { ok: true };
});
