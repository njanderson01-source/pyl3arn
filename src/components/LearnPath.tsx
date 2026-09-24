"use client";
import Link from "next/link";
import { useApp } from "./AppProvider";

interface Props {
  stages: { id: string; title: string; description: string }[];
  lessons: { id: string; stage: string; title: string; summary: string; minutes: number; prerequisites: string[] }[];
  projects: { id: string; title: string; summary: string; prerequisites: string[] }[];
}

export function LearnPath({ stages, lessons, projects }: Props) {
  const { state } = useApp();
  const progress = state.lessons;
  let n = 0;
  return (
    <div className="page page-narrow stack">
      <h1>Your learning path</h1>
      <p className="muted">Lessons build on each other. Everything is open, but following the order works best.</p>
      {stages.map((s) => {
        const ls = lessons.filter((l) => l.stage === s.id);
        const ps = projects.filter((p) => ls.some((l) => p.prerequisites.includes(l.id)));
        return (
          <section key={s.id} className="stack">
            <div><h2 style={{ marginBottom: 2 }}>{s.title}</h2><p className="muted small" style={{ margin: 0 }}>{s.description}</p></div>
            <div className="list">
              {ls.map((l) => {
                n++;
                const st = progress[l.id]?.status;
                const missing = l.prerequisites.filter((p) => progress[p]?.status !== "completed");
                return (
                  <Link key={l.id} href={`/learn/${l.id}`} className="lesson-row" data-testid={`lesson-${l.id}`}>
                    <span className={`lesson-status ${st ?? ""}`} aria-hidden>{st === "completed" ? "✓" : n}</span>
                    <span style={{ flex: 1 }}>
                      <strong>{l.title}</strong><br />
                      <span className="small muted">{l.summary}</span>
                      {missing.length > 0 && !st && <><br /><span className="small muted">Builds on: {missing.map((m) => lessons.find((x) => x.id === m)?.title).join(", ")}</span></>}
                    </span>
                    <span className="small muted">{st === "completed" ? "Done" : st === "in_progress" ? "In progress" : `${l.minutes} min`}</span>
                  </Link>
                );
              })}
              {ps.map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`} className="lesson-row">
                  <span className="lesson-status" aria-hidden>◆</span>
                  <span style={{ flex: 1 }}><strong>Project: {p.title}</strong><br /><span className="small muted">{p.summary}</span></span>
                  <span className="small muted">{state.projects[p.id]?.status === "completed" ? "Done" : state.projects[p.id] ? "In progress" : ""}</span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
