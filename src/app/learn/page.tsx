import { LearnPath } from "@/components/LearnPath";
import { lessons, stages, projects } from "@content/index";

export const metadata = { title: "Learn" };
export default function Learn() {
  return <LearnPath
    stages={stages.map((s) => ({ id: s.id, title: s.title, description: s.description }))}
    lessons={lessons.map((l) => ({ id: l.id, stage: l.stage, title: l.title, summary: l.summary, minutes: l.minutes, prerequisites: l.prerequisites }))}
    projects={projects.map((p) => ({ id: p.id, title: p.title, summary: p.summary, prerequisites: p.prerequisites }))} />;
}
