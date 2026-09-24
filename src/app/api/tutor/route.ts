import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";
import { askTutor, tutorHistory, tutorStatus, TUTOR_MODES } from "@/lib/server/tutor/tutor";

const Key = z.string().regex(/^[a-z]+:[a-z0-9:-]{1,100}$/);

export const GET = route({ auth: "required" }, async ({ db, user, req }) => {
  const key = Key.safeParse(req.nextUrl.searchParams.get("contextKey"));
  if (!key.success) throw new HttpError(400, "invalid", "Invalid context.");
  return { status: await tutorStatus(db, user!.id), messages: await tutorHistory(db, user!.id, key.data) };
});

const Body = z.object({
  contextKey: Key,
  mode: z.enum(TUTOR_MODES).default("free"),
  message: z.string().max(2000).default(""),
  itemId: z.string().max(80).optional(),
  lessonId: z.string().max(80).optional(),
  code: z.string().max(20_000).optional(),
  output: z.string().max(10_000).optional(),
  error: z.string().max(10_000).optional(),
});

export const POST = route({ auth: "required", body: Body, limits: [{ name: "tutor", limit: 8, windowMs: 60_000, by: "user" }] }, async ({ db, user, body }) => {
  if (body.mode === "free" && !body.message.trim()) throw new HttpError(400, "invalid", "Type a question first.");
  return askTutor(db, user!.id, body);
});
