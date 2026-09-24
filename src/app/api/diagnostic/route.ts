import { z } from "zod";
import { route } from "@/lib/server/http";
import { gradeDiagnostic } from "@/lib/server/learning";

const Body = z.object({ answers: z.record(z.string().max(80), z.number().int().min(-1).max(10)) });
export const POST = route({ auth: "required", body: Body, limits: [{ name: "diagnostic", limit: 10, windowMs: 3600_000, by: "user" }] }, async ({ db, user, body }) => gradeDiagnostic(db, user!.id, body.answers));
