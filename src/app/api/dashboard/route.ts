import { route } from "@/lib/server/http";
import { dashboard } from "@/lib/server/learning";

export const GET = route({ auth: "required" }, async ({ db, user }) => dashboard(db, user!.id));
