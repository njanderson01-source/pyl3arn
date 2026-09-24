"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { PublicProject } from "@/lib/server/public-content";
import { api, ApiError } from "@/lib/client/api";
import { CodeLab } from "./CodeLab";
import { Markdown } from "./Markdown";

interface State { status: string; completed: string[]; decisions: Record<string, string>; reflections: Record<string, string> }

export function ProjectView({ project, initial }: { project: PublicProject; initial: State }) {
  const [st, setSt] = useState<State>(initial);
  const firstOpen = project.milestones.findIndex((m) => !st.completed.includes(m.id));
  const [idx, setIdx] = useState(firstOpen === -1 ? project.milestones.length - 1 : firstOpen);
  const [append, setAppend] = useState<{ id: number; text: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const m = project.milestones[idx];
  const unlocked = (j: number) => j === 0 || st.completed.includes(project.milestones[j - 1].id);
  const decisionMade = !m.decision || !!st.decisions[m.decision.id];
  const stubFirstLine = m.starter.split("\n").find((l) => l.trim().startsWith("def "))?.trim();
  const needsStub = idx > 0 && !!stubFirstLine && !code.includes(stubFirstLine.split("(")[0]);

  useEffect(() => { setErr(null); }, [idx]);

  const choose = async (optionId: string) => {
    try { setSt(await api<State>("/api/projects/decision", { body: { projectId: project.id, milestoneId: m.id, optionId } })); setErr(null); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Couldn't save your decision."); }
  };
  const saveReflection = async (key: string, text: string) => {
    try { setSt(await api<State>("/api/projects/reflection", { body: { projectId: project.id, key, text } })); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Couldn't save."); }
  };

  return (
    <div className="page stack">
      <Link href="/projects" className="small">← All projects</Link>
      <h1 style={{ margin: 0 }}>{project.title}</h1>
      <div className="card"><Markdown text={project.brief} /></div>
      <nav className="row" aria-label="Milestones">
        {project.milestones.map((ms, j) => (
          <button key={ms.id} className={`btn small ${j === idx ? "primary" : ""}`} disabled={!unlocked(j)} onClick={() => setIdx(j)} aria-current={j === idx ? "step" : undefined}>
            {st.completed.includes(ms.id) ? "✓ " : !unlocked(j) ? "🔒 " : ""}{j + 1}. {ms.title}
          </button>
        ))}
      </nav>
      {st.status === "completed" && <div className="banner banner-pass"><strong>Project complete! 🎉</strong></div>}
      <section className="card">
        <h2>Milestone {idx + 1}: {m.title}</h2>
        <Markdown text={m.instructions} />
        {m.decision && (
          <div className="card" style={{ background: "var(--surface-2)" }}>
            <h3>Design decision: {m.decision.question}</h3>
            <div className="choices">
              {m.decision.options.map((o) => {
                const chosen = st.decisions[m.decision!.id] === o.id;
                return (
                  <button key={o.id} className={`choice ${chosen ? "selected" : ""}`} aria-pressed={chosen} disabled={st.completed.includes(m.id)} onClick={() => choose(o.id)} data-testid={`decision-${o.id}`}>
                    <strong>{o.label}</strong><br /><span className="small muted">Trade-off: {o.tradeoff}</span>
                  </button>
                );
              })}
            </div>
            <p className="small muted">{st.completed.includes(m.id) ? "Locked in: this milestone is complete." : "The tests follow the option you choose."}</p>
          </div>
        )}
        {needsStub && <p><button className="btn small" onClick={() => setAppend({ id: Date.now(), text: m.starter })}>Add this milestone&apos;s starter code to my program</button></p>}
      </section>
      <CodeLab key={project.id} contextKey={`project:${project.id}`} starter={project.milestones[0].starter} files={m.files} stdin={m.stdin} tests={m.tests} itemId={m.id} decisions={st.decisions}
        concepts={project.concepts} title={`${project.title} code`} minLines={14} appendRequest={append} onCodeChange={setCode}
        checkDisabledReason={decisionMade ? null : "Choose a design decision above before checking."}
        onGraded={(a) => {
          if (a.passed) {
            setSt((s) => ({ ...s, completed: s.completed.includes(m.id) ? s.completed : [...s.completed, m.id], status: a.projectCompleted ? "completed" : "in_progress" }));
          }
        }} />
      {err && <p className="error-text" role="alert">{err}</p>}
      {st.completed.includes(m.id) && (
        <Reflection key={m.id} label="What did you learn in this milestone? What would you do differently?" initial={st.reflections[m.id] ?? ""} onSave={(t) => saveReflection(m.id, t)} />
      )}
      {st.status === "completed" && <Reflection key="final" label={project.reflection} initial={st.reflections.final ?? ""} onSave={(t) => saveReflection("final", t)} />}
      {st.completed.includes(m.id) && idx < project.milestones.length - 1 && <button className="btn primary" onClick={() => setIdx(idx + 1)}>Next milestone →</button>}
    </div>
  );
}

function Reflection({ label, initial, onSave }: { label: string; initial: string; onSave: (t: string) => Promise<void> }) {
  const [t, setT] = useState(initial);
  const [saved, setSaved] = useState(false);
  return (
    <div className="card">
      <label className="field"><span>Reflection</span><span className="small muted" style={{ fontWeight: 400 }}>{label}</span>
        <textarea rows={3} value={t} onChange={(e) => { setT(e.target.value); setSaved(false); }} maxLength={5000} /></label>
      <button className="btn small" disabled={!t.trim()} onClick={async () => { await onSave(t); setSaved(true); }}>{saved ? "Saved ✓" : "Save reflection"}</button>
    </div>
  );
}
