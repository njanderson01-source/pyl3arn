import { notFound } from "next/navigation";
import { getProject } from "@content/index";
import { ProjectView } from "@/components/ProjectView";

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }) {
  return { title: getProject((await params).projectId)?.title ?? "Project" };
}
export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const project = getProject((await params).projectId);
  if (!project) notFound();
  return <ProjectView project={project} />;
}
