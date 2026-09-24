import { route } from "@/lib/server/http";
import { reviewQueue } from "@/lib/server/learning";

export const GET = route({ auth: "required" }, async ({ db, user }) => ({ queue: await reviewQueue(db, user!.id) }));
