import { z } from "zod";
import { route } from "@/lib/server/http";
import { saveReflection } from "@/lib/server/learning";

const Body = z.object({ projectId: z.string().max(80), key: z.string().max(80), text: z.string().max(5000) });
export const POST = route({ auth: "required", body: Body }, async ({ db, user, body }) => saveReflection(db, user!.id, body.projectId, body.key, body.text));
