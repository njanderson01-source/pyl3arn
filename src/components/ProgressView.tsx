"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useApp } from "./AppProvider";
import { dashboard, masteryList } from "@/lib/learner/engine";
import { Level, LEVEL_NAMES } from "./ui";

export function ProgressView() {
  const { state, catalog } = useApp();
  const mastery = useMemo(() => masteryList(state, catalog), [state, catalog]);
  const d = useMemo(() => dashboard(state, catalog), [state, catalog]);
  const stageOf = (id: string) => catalog.stages.find((s) => s.id === id)?.title ?? id;
  const currentStage = d.currentLesson ? stageOf(catalog.lessons.find((l) => l.id === d.currentLesson!.id)!.stage)
    : (() => { const next = catalog.lessons.find((l) => state.lessons[l.id]?.status !== "completed"); return next ? stageOf(next.stage) : "All stages complete"; })();
  const mastered = mastery.filter((m) => m.level === 5);
  const c = d.counts;
  return (
    <div className="page stack">
      <h1>Progress &amp; mastery</h1>
      <section className="grid grid-2">
        <div className="card">
          <h2>Where you are</h2>
          <ul className="plain">
            <li>Current stage: <strong>{currentStage}</strong></li>
            <li>Recommended next: <strong>{d.next.title}</strong></li>
            <li>{c.lessonsCompleted} of {c.totalLessons} lessons completed</li>
            <li>{c.exercisesPassed} of {c.totalExercises} exercises and {c.drillsPassed} of {c.totalDrills} debugging drills passed</li>
            <li>{c.projectsCompleted} of {c.totalProjects} projects completed{d.activeProjects.length ? `, ${d.activeProjects.length} in progress` : ""}</li>
          </ul>
        </div>
        <div className="card">
          <h2>Mastered concepts</h2>
          {mastered.length === 0 ? <p className="muted">None yet. &quot;Mastered&quot; needs clean passes over time, including a review at least a day later.</p>
            : <div className="levels">{mastered.map((m) => <Level key={m.conceptId} level={5} title={m.title} />)}</div>}
          <h2 style={{ marginTop: 12 }}>Needs review</h2>
          {d.needsReview.length === 0 ? <p className="muted">Nothing flagged.</p> : <div className="levels">{d.needsReview.map((m) => <Level key={m.conceptId} level={m.level} needsReview title={m.title} />)}</div>}
          {d.needsReview.length > 0 && <Link href="/review" className="btn small">Go to review</Link>}
        </div>
      </section>
      <div className="card small">
        <strong>How mastery works.</strong> It&apos;s calculated from what you actually did, never from time spent:
        <ol>
          <li><b>Introduced</b>: you started the lesson.</li>
          <li><b>Practiced</b>: you attempted an exercise or drill.</li>
          <li><b>Developing</b>: you passed something without revealing the solution.</li>
          <li><b>Proficient</b>: 2+ different items passed with ≤1 hint, the lesson check passed, and most recent attempts pass.</li>
          <li><b>Mastered</b>: 3+ clean passes, a review passed at least a day later, and hint-free passes in two kinds of practice.</li>
        </ol>
        Revealing a solution or failing several times in a row marks a concept for review.
      </div>
      {catalog.stages.map((s) => (
        <section key={s.id} className="card">
          <h2>{s.title}</h2>
          <table className="table">
            <thead><tr><th>Concept</th><th>Level</th><th className="small">Evidence</th></tr></thead>
            <tbody>
              {mastery.filter((m) => m.stage === s.id).map((m) => {
                const ev = m.evidence as { attempts?: number; cleanItems?: number; checkPassed?: boolean; reasons?: string[] };
                return (
                  <tr key={m.conceptId}>
                    <td>{m.title}</td>
                    <td><Level level={m.level} needsReview={m.needsReview} /></td>
                    <td className="small muted">
                      {ev.attempts ? `${ev.attempts} attempts · ${ev.cleanItems ?? 0} items passed cleanly${ev.checkPassed ? " · check passed" : ""}` : "No attempts yet"}
                      {ev.reasons?.length ? <div>Next: {ev.reasons[0]}</div> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="small muted">Lessons: {catalog.lessons.filter((l) => l.stage === s.id).map((l) => `${l.title}${state.lessons[l.id]?.status === "completed" ? " ✓" : ""}`).join(" · ")}</p>
        </section>
      ))}
      <p className="small muted">Levels: {LEVEL_NAMES.join(" → ")}</p>
    </div>
  );
}
