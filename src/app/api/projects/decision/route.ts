import { z } from "zod";
import { route } from "@/lib/server/http";
import { chooseDecision } from "@/lib/server/learning";

const Body = z.object({ projectId: z.string().max(80), milestoneId: z.string().max(80), optionId: z.string().max(80) });
export const POST = route({ auth: "required", body: Body }, async ({ db, user, body }) => chooseDecision(db, user!.id, body.projectId, body.milestoneId, body.optionId));
