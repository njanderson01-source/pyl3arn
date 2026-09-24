import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { getPublicProject } from "@/lib/server/public-content";
import { projectState } from "@/lib/server/learning";
import { ProjectView } from "@/components/ProjectView";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const user = await requirePageUser();
  const project = getPublicProject(projectId);
  if (!project) notFound();
  const state = await projectState(await getDb(), user.id, projectId);
  return <ProjectView project={project} initial={state} />;
}
