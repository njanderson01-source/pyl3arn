import Link from "next/link";
import { requirePageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { projectState, lessonProgressMap } from "@/lib/server/learning";
import { projects, lessons } from "@content/index";

export const metadata = { title: "Projects" };
export default async function Projects() {
  const user = await requirePageUser();
  const db = await getDb();
  const lp = await lessonProgressMap(db, user.id);
  const states = await Promise.all(projects.map((p) => projectState(db, user.id, p.id)));
  return (
    <div className="page page-narrow stack">
      <h1>Projects</h1>
      <p className="muted">Multi-step builds where you make real design decisions. Each one unlocks milestone by milestone.</p>
      <div className="list">
        {projects.map((p, i) => {
          const st = states[i];
          const ready = p.prerequisites.every((l) => lp[l]?.status === "completed");
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="card card-link" data-testid={`project-${p.id}`}>
              <div className="row spread"><h2 style={{ margin: 0 }}>{p.title}</h2>
                <span className={`pill ${st.status === "completed" ? "ok" : st.status === "in_progress" ? "info" : ""}`}>{st.status === "completed" ? "Completed" : st.status === "in_progress" ? `${st.completed.length}/${p.milestones.length} milestones` : ready ? "Ready" : "Recommended later"}</span>
              </div>
              <p className="muted small">{p.summary}</p>
              {!ready && <p className="small muted">Best after: {p.prerequisites.map((l) => lessons.find((x) => x.id === l)?.title).join(", ")}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
