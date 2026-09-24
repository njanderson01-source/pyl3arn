import { z } from "zod";
import { route } from "@/lib/server/http";
import { resetProgress } from "@/lib/server/learning";

const Body = z.object({ confirm: z.literal("RESET") });
export const POST = route({ auth: "required", body: Body }, async ({ db, user }) => {
  await resetProgress(db, user!.id);
  return { ok: true };
});
