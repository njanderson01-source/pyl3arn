"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Project } from "@content/schema";
import { CodeLab } from "./CodeLab";
import { useApp } from "./AppProvider";
import { chooseDecision, saveReflection as saveReflectionFn, projectState, EngineError } from "@/lib/learner/engine";
import { Markdown } from "./Markdown";

export function ProjectView({ project }: { project: Project }) {
  const { state, repo, catalog } = useApp();
  const st = projectState(state, project.id);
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

  const choose = (optionId: string) => {
    try { repo.mutate((d) => chooseDecision(d, catalog, project.id, m.id, optionId, m.decision?.options.map((o) => o.id) ?? [])); setErr(null); }
    catch (e) { setErr(e instanceof EngineError ? e.message : "Couldn't save your decision."); }
  };
  const saveReflection = async (key: string, text: string) => {
    try { repo.mutate((d) => saveReflectionFn(d, catalog, project.id, key, text)); await repo.flush(); }
    catch (e) { setErr(e instanceof EngineError ? e.message : "Couldn't save."); throw e; }
  };

  return (
    <div className="page stack">
      <Link href="/projects" className="small">← All projects</Link>
      <h1 style={{ margin: 0 }}>{project.title}</h1>
      <div className="card"><Markdown text={project.brief} /></div>
      <nav className="row" aria-label="Milestones">
        {project.milestones.map((ms, j) => (
          <button key={ms.id} className={`btn small ${j === idx ? "primary" : ""}`} disabled={!unlocked(j)} onClick={() => setIdx(j)} aria-current={j === idx ? "step" : undefined}>
            {st.completed.includes(ms.id) ? "✓ " : !unlocked(j) ? "[locked] " : ""}{j + 1}. {ms.title}
          </button>
        ))}
      </nav>
      {st.status === "completed" && <div className="banner banner-pass"><strong>Project complete.</strong></div>}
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
      <CodeLab key={project.id} contextKey={`project:${project.id}`} starter={project.milestones[0].starter} files={m.files} stdin={m.stdin} argv={m.argv} tests={m.tests} itemId={m.id} decisions={st.decisions}
        hints={m.hints} solution={m.solution} altSolutions={m.altSolutions} decisionId={m.decision?.id}
        concepts={project.concepts} title={`${project.title} code`} instructions={m.instructions} minLines={14} appendRequest={append} onCodeChange={setCode}
        checkDisabledReason={decisionMade ? null : "Choose a design decision above before checking."} />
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
      <button className="btn small" disabled={!t.trim()} onClick={async () => { try { await onSave(t); setSaved(true); } catch { /* error shown above */ } }}>{saved ? "Saved ✓" : "Save reflection"}</button>
    </div>
  );
}
