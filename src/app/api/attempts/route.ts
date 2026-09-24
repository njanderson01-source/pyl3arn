import { z } from "zod";
import { route } from "@/lib/server/http";
import { recordAttempt } from "@/lib/server/learning";

const Body = z.object({
  itemId: z.string().max(80),
  code: z.string().max(100_000),
  results: z.array(z.object({ id: z.string().max(80), passed: z.boolean() })).max(50),
  errorType: z.string().max(60).nullish(),
});
export const POST = route({ auth: "required", body: Body, limits: [{ name: "attempts", limit: 60, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => recordAttempt(db, user!.id, body));
