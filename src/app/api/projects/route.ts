import { route, HttpError } from "@/lib/server/http";
import { projectState } from "@/lib/server/learning";

export const GET = route({ auth: "required" }, async ({ db, user, req }) => {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) throw new HttpError(400, "invalid", "id is required.");
  return projectState(db, user!.id, id);
});
