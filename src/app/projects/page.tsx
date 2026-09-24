import { ProjectsList } from "@/components/ProjectsList";
import { projects, lessons } from "@content/index";

export const metadata = { title: "Projects" };
export default function Page() {
  return <ProjectsList projects={projects.map((p) => ({ id: p.id, title: p.title, summary: p.summary, prerequisites: p.prerequisites, milestones: p.milestones.length }))}
    lessonTitles={Object.fromEntries(lessons.map((l) => [l.id, l.title]))} />;
}
