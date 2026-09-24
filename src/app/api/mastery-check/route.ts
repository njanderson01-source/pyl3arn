import { z } from "zod";
import { route } from "@/lib/server/http";
import { gradeMasteryCheck } from "@/lib/server/learning";

const Body = z.object({ lessonId: z.string().max(80), answers: z.record(z.string().max(80), z.number().int().min(0).max(10)) });
export const POST = route({ auth: "required", body: Body, limits: [{ name: "check", limit: 30, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => gradeMasteryCheck(db, user!.id, body.lessonId, body.answers));
