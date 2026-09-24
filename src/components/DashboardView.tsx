"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useApp } from "./AppProvider";
import { dashboard } from "@/lib/learner/engine";
import { Level, relTime } from "./ui";

export function DashboardView() {
  const { state, catalog } = useApp();
  const d = useMemo(() => dashboard(state, catalog), [state, catalog]);
  const href = d.next.type === "lesson" ? `/learn/${d.next.id}` : d.next.type === "project" ? `/projects/${d.next.id}` : "/review";
  const c = d.counts;
  return (
    <div className="page stack">
      <section className="hero" data-testid="next-step">
        <p className="small" style={{ margin: 0, opacity: .9 }}>Recommended next</p>
        <h1 style={{ margin: "6px 0" }}>{d.next.title}</h1>
        <p style={{ marginTop: 0 }}>{d.next.reason}</p>
        <Link className="btn" href={href}>{d.isNew ? "Start →" : "Continue →"}</Link>
      </section>
      {!state.onboarded && (
        <div className="notice notice-info">New here? <Link href="/onboarding">Take the 1-minute tour</Link> and run your first program.</div>
      )}

      <section className="grid grid-2">
        <div className="card" data-testid="current-lesson">
          <h2>Current lesson</h2>
          {d.currentLesson ? (
            <>
              <p><strong>{d.currentLesson.title}</strong></p>
              <p className="small muted">{d.currentLesson.stepsDone} of {d.currentLesson.stepsTotal} steps visited</p>
              <Link className="btn small primary" href={`/learn/${d.currentLesson.id}`}>Resume</Link>
            </>
          ) : <p className="muted">No lesson in progress. {c.lessonsCompleted ? "Pick the next one from your path." : "Your first lesson is waiting."} <Link href="/learn">Open the path</Link></p>}
        </div>
        <div className="card" data-testid="exercise-progress">
          <h2>Exercise progress</h2>
          {c.exercisesAttempted === 0 && c.drillsPassed === 0 ? <p className="muted">No exercises tried yet. Each lesson has one exercise and one debugging drill.</p> : (
            <ul className="plain">
              <li><strong>{c.exercisesPassed}</strong> of {c.totalExercises} lesson exercises passed{c.exercisesAttempted > c.exercisesPassed ? ` (${c.exercisesAttempted - c.exercisesPassed} started, not passed yet)` : ""}</li>
              <li><strong>{c.drillsPassed}</strong> of {c.totalDrills} debugging drills fixed</li>
              <li><strong>{c.lessonsCompleted}</strong> of {c.totalLessons} lessons completed</li>
            </ul>
          )}
        </div>
      </section>

      <section className="grid grid-2">
        <div className="card" data-testid="needs-review">
          <h2>Concepts needing review</h2>
          {d.needsReview.length === 0 ? <p className="muted">Nothing needs review right now. Concepts show up here after repeated struggles, a revealed solution, or when a spaced review is due.</p> : (
            <>
              <div className="levels">{d.needsReview.map((m) => <Level key={m.conceptId} level={m.level} needsReview title={m.title} />)}</div>
              <p><Link className="btn small" href="/review">Review now ({d.dueReviews} due)</Link></p>
            </>
          )}
          {d.mistakes.length > 0 && (
            <>
              <h3 className="small muted">Recurring errors</h3>
              <ul className="small">{d.mistakes.slice(0, 3).map((m, i) => <li key={i}><code>{m.errorType}</code> ×{m.count}{m.conceptTitle ? ` in ${m.conceptTitle}` : ""}</li>)}</ul>
              <Link href="/gym" className="btn small ghost">Debugging gym</Link>
            </>
          )}
        </div>
        <div className="card" data-testid="active-projects">
          <h2>Active projects</h2>
          {d.activeProjects.length === 0 ? <p className="muted">No project in progress. {c.projectsCompleted ? `${c.projectsCompleted} completed so far.` : "Projects unlock naturally as you finish lessons, but you can open any of them."} <Link href="/projects">See projects</Link></p> : (
            <ul className="plain">{d.activeProjects.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`}>{p.title}</Link> <span className="small muted">· milestone {Math.min(p.done + 1, p.total)} of {p.total}</span></li>)}</ul>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Recent activity</h2>
        {d.activity.length === 0 ? <p className="muted">Nothing yet. Your activity will show up here.</p> : (
          <ul className="small">{d.activity.slice(0, 6).map((a, i) => <li key={i}>{a.summary} <span className="muted">· {relTime(a.at)}</span></li>)}</ul>
        )}
      </section>

      <section className="card">
        <div className="row spread"><h2 style={{ margin: 0 }}>Concept mastery</h2><Link href="/progress" className="small">How it&apos;s measured →</Link></div>
        {d.stages.map((s) => (
          <div key={s.id} style={{ marginTop: 12 }}>
            <h3 className="small muted" style={{ marginBottom: 6 }}>{s.title}</h3>
            <div className="levels">{s.concepts.map((x) => <Level key={x.id} level={x.level} needsReview={x.needsReview} title={x.title} />)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
