import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";
import { hashPassword } from "@/lib/server/auth/password";
import { usernameSchema, emailSchema, passwordSchema, isUnique } from "@/lib/server/users";
import { logActivity } from "@/lib/server/learning";

const Body = z.object({ username: usernameSchema, email: z.union([emailSchema, z.literal("")]).optional(), password: passwordSchema, displayName: z.string().trim().max(60).optional() });

/** Turns a guest account into a full account, keeping all progress. */
export const POST = route({ auth: "required", body: Body, limits: [{ name: "claim", limit: 10, windowMs: 3600_000 }] }, async ({ db, body, user }) => {
  if (!user!.isGuest) throw new HttpError(409, "not_guest", "This account already has a username and password.");
  try {
    await db.run(`UPDATE users SET username = ?, email = ?, password_hash = ?, is_guest = 0, display_name = ?, updated_at = ? WHERE id = ? AND is_guest = 1`,
      [body.username, body.email || null, await hashPassword(body.password), body.displayName || body.username, Date.now(), user!.id]);
  } catch (e) {
    if (isUnique(e)) throw new HttpError(409, "taken", "That username or email is already registered.");
    throw e;
  }
  await logActivity(db, user!.id, "account", "Saved progress to a full account");
  return { ok: true };
});
