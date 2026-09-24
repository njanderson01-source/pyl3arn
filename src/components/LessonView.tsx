"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Lesson } from "@content/schema";
import { CodeLab } from "./CodeLab";
import { useApp } from "./AppProvider";
import { errorTypeLabel } from "./ui";
import { touchLesson, recordMasteryCheck, saveCode, checkPassMark, EngineError } from "@/lib/learner/engine";
import { Markdown } from "./Markdown";
import { getRunner, type RunResult } from "@/lib/runner/runner";

const STEPS = [
  { id: "objective", label: "Goal" }, { id: "why", label: "Why it matters" }, { id: "explanation", label: "Learn" }, { id: "syntax", label: "Syntax" },
  { id: "example", label: "Example" }, { id: "reverse", label: "Reverse-engineer" }, { id: "prediction", label: "Predict" },
  { id: "experiment", label: "Experiment" }, { id: "exercise", label: "Exercise" }, { id: "drill", label: "Debug drill" },
  { id: "explain", label: "Explain it back" }, { id: "check", label: "Mastery check" },
] as const;

interface Props { lesson: Lesson; next: { id: string; title: string } | null; conceptTitles: Record<string, string> }

export function LessonView({ lesson, next, conceptTitles }: Props) {
  const { state, repo, catalog } = useApp();
  const lp = state.lessons[lesson.id];
  const [i, setI] = useState(() => {
    // ?step=… keeps your place across reloads; otherwise resume at the first step you haven't visited.
    const fromUrl = typeof window !== "undefined" ? STEPS.findIndex((s) => s.id === new URLSearchParams(window.location.search).get("step")) : -1;
    if (fromUrl >= 0) return fromUrl;
    const doneSteps = lp?.steps ?? [];
    const firstOpen = STEPS.findIndex((s) => !doneSteps.includes(s.id));
    return firstOpen === -1 ? 0 : firstOpen;
  });
  const done = new Set(lp?.steps ?? []);
  const completed = lp?.status === "completed";
  const step = STEPS[i];

  useEffect(() => {
    repo.mutate((d) => touchLesson(d, catalog, lesson.id, step.id));
    const url = new URL(window.location.href);
    if (url.searchParams.get("step") !== step.id) { url.searchParams.set("step", step.id); window.history.replaceState(window.history.state, "", url); }
    window.scrollTo({ top: 0 });
  }, [i, lesson.id, step.id, repo, catalog]);

  return (
    <div className="page page-narrow">
      <div className="row spread">
        <Link href="/learn" className="small">← All lessons</Link>
        <span className="small muted">Step {i + 1} of {STEPS.length}{completed ? " · ✓ Lesson complete" : ""}</span>
      </div>
      <h1 style={{ marginTop: 8 }}>{lesson.title}</h1>
      <nav className="stepper" aria-label="Lesson steps">
        {STEPS.map((s, j) => (
          <button key={s.id} className={j === i ? "current" : done.has(s.id) ? "done" : ""} aria-label={`${s.label}${done.has(s.id) ? " (visited)" : ""}`} aria-current={j === i ? "step" : undefined} onClick={() => setI(j)} />
        ))}
      </nav>
      <h2 data-testid="step-title">{step.label}</h2>
      <div className="stack">
        <StepBody lesson={lesson} step={step.id} conceptTitles={conceptTitles} next={next} />
      </div>
      <div className="step-nav">
        <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>← Back</button>
        {i < STEPS.length - 1 ? <button className="btn primary" onClick={() => setI(i + 1)} data-testid="next-step">Next: {STEPS[i + 1].label} →</button>
          : next ? <Link className="btn primary" href={`/learn/${next.id}`}>Next lesson →</Link> : <Link className="btn primary" href="/dashboard">Dashboard</Link>}
      </div>
    </div>
  );
}

function StepBody({ lesson, step, conceptTitles, next }: { lesson: Lesson; step: string; conceptTitles: Record<string, string>; next: Props["next"] }) {
  switch (step) {
    case "objective":
      return (
        <>
          <div className="card"><h3>By the end you can</h3><p>{lesson.objective}</p><p className="small muted">About {lesson.minutes} minutes · Concepts: {lesson.concepts.map((c) => conceptTitles[c] ?? c).join(", ")}</p></div>
        </>
      );
    case "why":
      return <div className="card"><Markdown text={lesson.whyItMatters} /></div>;
    case "explanation":
      return <div className="card"><Markdown text={lesson.explanation} /></div>;
    case "syntax":
      return <div className="card"><pre className="md-code"><code>{lesson.syntax.code}</code></pre><Markdown text={lesson.syntax.notes} /></div>;
    case "example":
      return (
        <>
          <p>Run the example and compare the output with the walkthrough.</p>
          <CodeLab contextKey={`lesson:${lesson.id}:example`} starter={lesson.example.code} stdin={lesson.example.stdin} files={lesson.example.files} argv={lesson.example.argv} autosave={false} showHelp={false} title="Example" />
          <div className="card"><h3>Walkthrough</h3><Markdown text={lesson.example.walkthrough} /></div>
        </>
      );
    case "reverse":
      return (
        <>
          <p>{lesson.reverseEngineering.prompt}</p>
          <pre className="md-code"><code>{lesson.example.code}</code></pre>
          {lesson.reverseEngineering.questions.map((q, j) => (
            <details key={j} className="reveal"><summary>{q.q}</summary><p>{q.a}</p></details>
          ))}
          <p className="small muted">Try to answer each in your head before opening it.</p>
        </>
      );
    case "prediction":
      return <Prediction lesson={lesson} />;
    case "experiment":
      return (
        <>
          <div className="card"><Markdown text={lesson.experiment.instructions} />
            {lesson.experiment.infinite && <p className="notice notice-warn small">This program never ends on its own. Run it, watch it, then press <strong>■ Stop</strong>.</p>}
            <h3>Try this</h3><ul>{lesson.experiment.tryThis.map((t, j) => <li key={j}>{t}</li>)}</ul></div>
          <CodeLab contextKey={`lesson:${lesson.id}:experiment`} starter={lesson.experiment.code} stdin={lesson.experiment.stdin} files={lesson.experiment.files} argv={lesson.experiment.argv} lessonId={lesson.id} concepts={lesson.concepts} title="Experiment" instructions={lesson.experiment.instructions} />
        </>
      );
    case "exercise":
      return (
        <>
          <div className="card"><h3>{lesson.exercise.title}</h3><Markdown text={lesson.exercise.instructions} /></div>
          <CodeLab contextKey={`ex:${lesson.exercise.id}`} starter={lesson.exercise.starter} stdin={lesson.exercise.stdin} files={lesson.exercise.files} argv={lesson.exercise.argv} tests={lesson.exercise.tests} itemId={lesson.exercise.id} lessonId={lesson.id} concepts={lesson.exercise.concepts} hints={lesson.exercise.hints} solution={lesson.exercise.solution} title="Exercise" instructions={lesson.exercise.instructions} />
        </>
      );
    case "drill":
      return <Drill lesson={lesson} />;
    case "explain":
      return <ExplainBack lesson={lesson} />;
    case "check":
      return <MasteryCheck lesson={lesson} next={next} />;
  }
  return null;
}

function Prediction({ lesson }: { lesson: Lesson }) {
  const p = lesson.prediction;
  const [choice, setChoice] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [run, setRun] = useState<RunResult | null>(null);
  return (
    <>
      <p>{p.question}</p>
      <pre className="md-code"><code>{p.code}</code></pre>
      {p.stdin && <p className="small muted">Input lines: <code>{p.stdin.trim().split("\n").join(" ⏎ ")}</code></p>}
      <div className="choices" role="radiogroup" aria-label="Your prediction">
        {p.choices.map((c, j) => {
          const cls = locked ? (j === p.answer ? "correct" : j === choice ? "wrong" : "") : j === choice ? "selected" : "";
          return <button key={j} role="radio" aria-checked={choice === j} className={`choice ${cls}`} disabled={locked} onClick={() => setChoice(j)}><code>{c}</code></button>;
        })}
      </div>
      {!locked ? <button className="btn primary" disabled={choice === null} onClick={() => setLocked(true)}>Lock in my prediction</button> : (
        <div className="card" role="status">
          <strong>{choice === p.answer ? "Correct! ✓" : "Not quite."}</strong>
          <Markdown text={p.explanation} />
          <button className="btn small" onClick={async () => setRun(await getRunner().run({ code: p.code, stdin: p.stdin, files: p.files, argv: p.argv }))}>▶ Run it to see for real</button>
          {run && <pre className="output" style={{ marginTop: 8 }}>{run.output}{run.error ? `\n${run.error.type}: ${run.error.message}` : ""}</pre>}
        </div>
      )}
    </>
  );
}

function Drill({ lesson }: { lesson: Lesson }) {
  const d = lesson.drill;
  const [tries, setTries] = useState(0);
  const [passed, setPassed] = useState(false);
  return (
    <>
      <div className="card">
        <p><span className="pill warn">{errorTypeLabel(d.errorType)}</span></p>
        <Markdown text={d.scenario} />
        <p className="small muted">This code has a bug. Run it, read what happens, find the cause, and fix it so the tests pass.</p>
      </div>
      <CodeLab contextKey={`drill:${d.id}`} starter={d.buggyCode} stdin={d.stdin} files={d.files} argv={d.argv} tests={d.tests} itemId={d.id} lessonId={lesson.id} concepts={d.concepts} hints={d.hints} solution={d.solution} title="Debug drill" instructions={d.scenario}
        onRan={() => setTries((t) => t + 1)} onGraded={(a) => { setTries((t) => t + 1); if (a.passed) setPassed(true); }} />
      <div className="card">
        <h3>Debugging guide</h3>
        <details className="reveal"><summary>1. What happened?</summary><Markdown text={d.what} /></details>
        <details className="reveal"><summary>2. Where to look</summary><Markdown text={d.where} /></details>
        <details className="reveal"><summary>3. How to diagnose it</summary><Markdown text={d.diagnose} /></details>
        {tries > 0 || passed ? (
          <>
            <details className="reveal"><summary>4. Why it happens</summary><Markdown text={d.why} /></details>
            <details className="reveal"><summary>5. The fix</summary><Markdown text={d.fix} /></details>
            <details className="reveal" open={passed}><summary>6. How to prevent it next time</summary><Markdown text={d.prevent} /></details>
          </>
        ) : <p className="small muted">Run the code once to unlock the rest of the guide.</p>}
      </div>
    </>
  );
}

function ExplainBack({ lesson }: { lesson: Lesson }) {
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const key = `explain:${lesson.id}`;
  const { state, repo } = useApp();
  const saved = state.code[key]?.code;
  useEffect(() => { if (saved) { setText(saved); setShown(true); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { setShown(true); repo.mutate((d) => saveCode(d, key, text, "")); };
  return (
    <>
      <div className="card"><Markdown text={lesson.explainBack.prompt} /></div>
      <label className="field"><span>Your explanation</span><textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Explain it as if to a friend…" /></label>
      <button className="btn primary" disabled={text.trim().length < 20} onClick={save}>Compare with key points</button>
      {text.trim().length < 20 && <p className="small muted">Write at least a sentence or two first.</p>}
      {shown && (
        <div className="card">
          <h3>Did you mention…</h3>
          {lesson.explainBack.keyPoints.map((k, j) => (
            <label key={j} className="row" style={{ alignItems: "flex-start", marginBottom: 6 }}>
              <input type="checkbox" checked={checked.has(j)} onChange={() => setChecked((c) => { const n = new Set(c); if (n.has(j)) n.delete(j); else n.add(j); return n; })} style={{ width: 22, height: 22 }} />
              <span>{k}</span>
            </label>
          ))}
          <p className="small muted">Missed one? Add it to your explanation. Explaining in your own words is one of the most effective ways to remember.</p>
        </div>
      )}
    </>
  );
}

interface CheckResult { passed: boolean; correct: number; total: number; needed: number; results: { id: string; correct: boolean; answer: number; explanation: string }[]; lessonCompleted: boolean }
function MasteryCheck({ lesson, next }: { lesson: Lesson; next: Props["next"] }) {
  const { repo, catalog } = useApp();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [res, setRes] = useState<CheckResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const busy = false;
  const submit = () => {
    setErr(null);
    const results = lesson.masteryCheck.map((q) => ({ id: q.id, correct: answers[q.id] === q.answer, answer: q.answer, explanation: q.explanation }));
    try {
      const r = repo.mutate((d) => recordMasteryCheck(d, catalog, lesson.id, results));
      setRes({ ...r, results });
    } catch (e) { setErr(e instanceof EngineError ? e.message : "Couldn't record your answers."); }
  };
  return (
    <>
      <p className="muted">Answer without looking back. You need {checkPassMark(lesson.masteryCheck.length)} of {lesson.masteryCheck.length}.</p>
      {lesson.masteryCheck.map((q, qi) => {
        const r = res?.results.find((x) => x.id === q.id);
        return (
          <fieldset key={q.id} className="card">
            <legend className="sr-only">Question {qi + 1}</legend>
            <Markdown text={`**${qi + 1}.** ${q.prompt}`} />
            {q.code && <pre className="md-code"><code>{q.code}</code></pre>}
            <div className="choices">
              {q.choices.map((c, j) => {
                const cls = r ? (j === r.answer ? "correct" : answers[q.id] === j ? "wrong" : "") : answers[q.id] === j ? "selected" : "";
                return <button key={j} className={`choice ${cls}`} aria-pressed={answers[q.id] === j} disabled={!!res} onClick={() => setAnswers((a) => ({ ...a, [q.id]: j }))}>{c}</button>;
              })}
            </div>
            {r && <p className="small">{r.correct ? "✓ " : "✗ "}{r.explanation}</p>}
          </fieldset>
        );
      })}
      {!res && <button className="btn primary block" data-testid="submit-check" disabled={busy || Object.keys(answers).length < lesson.masteryCheck.length} onClick={submit}>{busy ? "Checking…" : "Submit answers"}</button>}
      {res && (
        <div className={`banner ${res.passed ? "banner-pass" : "banner-fail"}`} role="status">
          <strong>{res.correct}/{res.total} correct. {res.passed ? "Check passed!" : "Not yet. Review the explanations and try again."}</strong>
          {res.passed && !res.lessonCompleted && <div className="small">Pass the exercise too to complete the lesson.</div>}
          {res.lessonCompleted && <div className="small">Lesson complete! {next ? <Link href={`/learn/${next.id}`}>Next: {next.title} →</Link> : null}</div>}
          {!res.passed && <div><button className="btn small" onClick={() => { setRes(null); setAnswers({}); }}>Try again</button></div>}
        </div>
      )}
      {err && <p className="error-text" role="alert">{err}</p>}
    </>
  );
}
