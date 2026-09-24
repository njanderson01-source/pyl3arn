import { route } from "@/lib/server/http";
import { lessonProgressMap, masteryMap, projectState } from "@/lib/server/learning";
import { projects } from "@content/index";

export const GET = route({ auth: "required" }, async ({ db, user }) => ({
  lessons: await lessonProgressMap(db, user!.id),
  mastery: await masteryMap(db, user!.id),
  projects: Object.fromEntries(await Promise.all(projects.map(async (p) => [p.id, await projectState(db, user!.id, p.id)] as const))),
}));
