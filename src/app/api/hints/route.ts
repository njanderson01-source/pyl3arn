import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";
import { hintState, unlockHint } from "@/lib/server/learning";

export const GET = route({ auth: "required" }, async ({ db, user, req }) => {
  const itemId = req.nextUrl.searchParams.get("itemId");
  if (!itemId) throw new HttpError(400, "invalid", "itemId is required.");
  return hintState(db, user!.id, itemId);
});
const Body = z.object({ itemId: z.string().max(80), level: z.number().int().min(1).max(4) });
export const POST = route({ auth: "required", body: Body, limits: [{ name: "hints", limit: 60, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => unlockHint(db, user!.id, body.itemId, body.level));
