import { z } from "zod";
import { route } from "@/lib/server/http";
import { touchLesson, LESSON_STEPS } from "@/lib/server/learning";

const Body = z.object({ lessonId: z.string().max(80), step: z.enum(LESSON_STEPS).optional() });
export const POST = route({ auth: "required", body: Body, limits: [{ name: "progress", limit: 240, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => {
  await touchLesson(db, user!.id, body.lessonId, body.step);
  return { ok: true };
});
