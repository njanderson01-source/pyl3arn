import { z } from "zod";
import { route } from "@/lib/server/http";
import { normaliseError, recordMistake } from "@/lib/server/learning";
import { getConcept } from "@content/index";

/** Records errors hit during free runs (not graded) so the dashboard can surface recurring mistakes. */
const Body = z.object({ type: z.literal("run_error"), errorType: z.string().max(60), concepts: z.array(z.string().max(60)).max(6).default([]) });
export const POST = route({ auth: "required", body: Body, limits: [{ name: "events", limit: 60, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => {
  const err = normaliseError(body.errorType);
  if (err && err !== "Other") await recordMistake(db, user!.id, err, body.concepts.filter((c) => getConcept(c)));
  return { ok: true };
});
