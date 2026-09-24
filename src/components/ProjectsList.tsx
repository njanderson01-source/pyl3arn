"use client";
import Link from "next/link";
import { useApp } from "./AppProvider";

export function ProjectsList({ projects, lessonTitles }: { projects: { id: string; title: string; summary: string; prerequisites: string[]; milestones: number }[]; lessonTitles: Record<string, string> }) {
  const { state } = useApp();
  return (
    <div className="page page-narrow stack">
      <h1>Projects</h1>
      <p className="muted">Multi-step builds where you make real design decisions. Each one unlocks milestone by milestone.</p>
      <div className="list">
        {projects.map((p) => {
          const st = state.projects[p.id];
          const ready = p.prerequisites.every((l) => state.lessons[l]?.status === "completed");
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="card card-link" data-testid={`project-${p.id}`}>
              <div className="row spread"><h2 style={{ margin: 0 }}>{p.title}</h2>
                <span className={`pill ${st?.status === "completed" ? "ok" : st ? "info" : ""}`}>{st?.status === "completed" ? "Completed" : st ? `${st.completed.length} of ${p.milestones} milestones` : ready ? "Ready" : "Recommended later"}</span>
              </div>
              <p className="muted small">{p.summary}</p>
              {!ready && !st && <p className="small muted">Best after: {p.prerequisites.map((l) => lessonTitles[l]).join(", ")}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
