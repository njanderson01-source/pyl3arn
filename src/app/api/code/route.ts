import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";

const Key = z.string().regex(/^[a-z]+:[a-z0-9:-]{1,100}$/, "invalid key");
export const GET = route({ auth: "required" }, async ({ db, user, req }) => {
  const key = Key.safeParse(req.nextUrl.searchParams.get("key"));
  if (!key.success) throw new HttpError(400, "invalid", "Invalid key.");
  const r = await db.get<{ code: string; stdin: string; updated_at: number }>(`SELECT code, stdin, updated_at FROM code_saves WHERE user_id = ? AND context_key = ?`, [user!.id, key.data]);
  return r ? { code: r.code, stdin: r.stdin, updatedAt: Number(r.updated_at) } : { code: null };
});
const Body = z.object({ key: Key, code: z.string().max(100_000), stdin: z.string().max(10_000).default("") });
export const PUT = route({ auth: "required", body: Body, limits: [{ name: "code", limit: 120, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => {
  const t = Date.now();
  await db.run(`INSERT INTO code_saves (user_id, context_key, code, stdin, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, context_key) DO UPDATE SET code = excluded.code, stdin = excluded.stdin, updated_at = excluded.updated_at`, [user!.id, body.key, body.code, body.stdin, t]);
  return { ok: true, updatedAt: t };
});
