"use client";
import { useState } from "react";
import type { Drill } from "@content/schema";
import { useApp } from "./AppProvider";
import { errorTypeLabel } from "./ui";
import { CodeLab } from "./CodeLab";
import { Markdown } from "./Markdown";

type D = Drill & { lessonId: string | null };
const label = errorTypeLabel;

export function GymView({ drills }: { drills: D[] }) {
  const [active, setActive] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [filter, setFilter] = useState("all");
  const { state } = useApp();
  const passed = (id: string) => state.attempts.some((a) => a.itemId === id && a.passed);
  const d = drills.find((x) => x.id === active);
  const types = [...new Set(drills.map((x) => x.errorType))];
  if (d) {
    return (
      <div className="page stack">
        <button className="btn ghost small" onClick={() => { setActive(null); setTries(0); }}>← All drills</button>
        <h1 style={{ margin: 0 }}>{d.title}</h1>
        <div className="card"><span className="pill warn">{label(d.errorType)}</span><Markdown text={d.scenario} /></div>
        <CodeLab key={d.id} contextKey={`drill:${d.id}`} starter={d.buggyCode} stdin={d.stdin} files={d.files} argv={d.argv} tests={d.tests} itemId={d.id} lessonId={d.lessonId ?? undefined} concepts={d.concepts} hints={d.hints} solution={d.solution} title="Debug drill" instructions={d.scenario} onRan={() => setTries((t) => t + 1)} onGraded={() => setTries((t) => t + 1)} />
        <div className="card">
          <h3>Debugging guide</h3>
          <details className="reveal"><summary>What happened?</summary><Markdown text={d.what} /></details>
          <details className="reveal"><summary>Where to look</summary><Markdown text={d.where} /></details>
          <details className="reveal"><summary>How to diagnose it</summary><Markdown text={d.diagnose} /></details>
          {tries > 0 ? (<>
            <details className="reveal"><summary>Why it happens</summary><Markdown text={d.why} /></details>
            <details className="reveal"><summary>The fix</summary><Markdown text={d.fix} /></details>
            <details className="reveal"><summary>Prevent it next time</summary><Markdown text={d.prevent} /></details>
          </>) : <p className="small muted">Run the code once to unlock the rest.</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="page page-narrow stack">
      <h1>Debugging Gym</h1>
      <p className="muted">Real bugs, real error messages. Practise the loop: read the error → find the line → form a hypothesis → fix → re-run.</p>
      <div className="chips" role="group" aria-label="Filter by error type">
        {["all", ...types].map((t) => <button key={t} className="chip" aria-pressed={filter === t} style={filter === t ? { borderColor: "var(--primary)", color: "var(--primary)" } : undefined} onClick={() => setFilter(t)}>{t === "all" ? "All" : label(t)}</button>)}
      </div>
      <div className="list">
        {drills.filter((x) => filter === "all" || x.errorType === filter).map((x) => (
          <button key={x.id} className="lesson-row" style={{ textAlign: "left", width: "100%", font: "inherit" }} onClick={() => setActive(x.id)}>
            <span style={{ flex: 1 }}><strong>{x.title}</strong><br /><span className="small muted">{x.scenario.split("\n")[0].slice(0, 120)}</span></span>
            <span className="pill warn">{label(x.errorType)}</span>{passed(x.id) && <span className="pill ok">Fixed ✓</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
