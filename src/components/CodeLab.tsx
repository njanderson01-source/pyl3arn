"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getRunner, type RunResult, type GradeResult, type TestSpec, type PyError } from "@/lib/runner/runner";
import { api, ApiError } from "@/lib/client/api";
import { explainError } from "@/lib/client/errors";
import { CodeEditor } from "./CodeEditor";
import { HintsPanel } from "./HintsPanel";
import { TutorPanel } from "./TutorPanel";
import { useApp } from "./AppProvider";
import { concepts } from "@content/curriculum"; // concept names only; no answers live in this module

export interface AttemptResponse {
  passed: boolean; testsPassed: number; testsTotal: number; hintsUsed: number; solutionViewed: boolean;
  masteryChanges: { conceptId: string; from: number; to: number }[]; lessonCompleted: boolean; projectCompleted: boolean; events: string[];
}

interface Props {
  contextKey: string;
  starter: string;
  stdin?: string;
  files?: Record<string, string>;
  tests?: TestSpec[];
  itemId?: string;
  decisions?: Record<string, string>;
  lessonId?: string;
  concepts?: string[];
  title?: string;
  autosave?: boolean;
  minLines?: number;
  showHelp?: boolean;
  checkDisabledReason?: string | null;
  onGraded?: (r: AttemptResponse, g: GradeResult) => void;
  onRan?: (r: RunResult) => void;
  onCodeChange?: (code: string) => void;
  /** Imperatively append text to the buffer (e.g. a project milestone stub). */
  appendRequest?: { id: number; text: string } | null;
}

type Tab = "code" | "output" | "tests" | "help";
const LEVEL_NAMES = ["Not introduced", "Introduced", "Practiced", "Developing", "Proficient", "Mastered"];

function useRunnerState() {
  const r = getRunner();
  return useSyncExternalStore((cb) => r.subscribe(cb), () => r.state, () => "idle" as const);
}

export function CodeLab(props: Props) {
  const { contextKey, starter, tests, itemId, autosave = true } = props;
  const { settings } = useApp();
  const runnerState = useRunnerState();
  const [code, setCode] = useState(starter);
  const [stdin, setStdin] = useState(props.stdin ?? "");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<PyError | null>(null);
  const [runInfo, setRunInfo] = useState<string>("");
  const [busy, setBusy] = useState<"run" | "grade" | null>(null);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [attempt, setAttempt] = useState<AttemptResponse | null>(null);
  const [attemptErr, setAttemptErr] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [tab, setTab] = useState<Tab>("code");
  const [helpTab, setHelpTab] = useState<"hints" | "tutor">("hints");
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "error">("");
  const loaded = useRef(!autosave);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ code, stdin });
  latest.current = { code, stdin };
  const showStdin = props.stdin !== undefined || /\binput\s*\(/.test(code);

  useEffect(() => {
    if (props.appendRequest) onChange((latest.current.code.replace(/\s*$/, "\n") + "\n" + props.appendRequest.text).replace(/^\n+/, ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.appendRequest?.id]);

  const onCodeChangeRef = useRef(props.onCodeChange);
  onCodeChangeRef.current = props.onCodeChange;
  useEffect(() => { onCodeChangeRef.current?.(code); }, [code]);

  // Warm up Python as soon as a code lab is on screen.
  useEffect(() => { void getRunner().ensure().catch(() => {}); }, []);

  useEffect(() => {
    if (!autosave) return;
    let cancelled = false;
    api<{ code: string | null; stdin?: string }>(`/api/code?key=${encodeURIComponent(contextKey)}`)
      .then((r) => { if (!cancelled && r.code !== null) { setCode(r.code); if (r.stdin) setStdin(r.stdin); } })
      .catch(() => {})
      .finally(() => { loaded.current = true; });
    return () => { cancelled = true; };
  }, [contextKey, autosave]);

  const save = useCallback(async () => {
    if (!autosave || !settings.autosave || !loaded.current) return;
    setSaveState("saving");
    try { await api("/api/code", { method: "PUT", body: { key: contextKey, code: latest.current.code, stdin: latest.current.stdin } }); setSaveState("saved"); }
    catch { setSaveState("error"); }
  }, [autosave, settings.autosave, contextKey]);

  const onChange = (v: string) => {
    setCode(v);
    if (!autosave || !settings.autosave) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), 1200);
  };
  useEffect(() => () => { if (saveTimer.current) { clearTimeout(saveTimer.current); void save(); } }, [save]);

  const run = async () => {
    setBusy("run"); setOutput(""); setError(null); setGrade(null); setRunInfo(""); setTab("output");
    const r = await getRunner().run({ code, stdin, files: props.files }, (s) => setOutput((o) => (o + s).slice(-200_000)));
    setOutput(r.output); setError(r.error);
    setRunInfo(r.stopped ? "Stopped" : r.timedOut ? "Timed out" : `Finished in ${(r.ms / 1000).toFixed(2)}s${r.truncated ? " (output truncated)" : ""}`);
    setBusy(null);
    props.onRan?.(r);
    if (r.error && !["Stopped", "Timeout", "RuntimeUnavailable"].includes(r.error.type)) {
      void api("/api/events", { body: { type: "run_error", errorType: r.error.type, concepts: props.concepts ?? [] } }).catch(() => {});
    }
  };

  const check = async () => {
    if (!tests?.length || !itemId) return;
    setBusy("grade"); setAttempt(null); setAttemptErr(null); setError(null); setTab("tests");
    const g = await getRunner().grade({ code, tests, stdin, files: props.files, decisions: props.decisions });
    setGrade(g); setOutput(g.output ?? ""); setError(g.error);
    if (g.error && (g.error.type === "Timeout" || g.error.type === "Stopped" || g.error.type === "RuntimeUnavailable")) { setBusy(null); return; }
    try {
      const results = tests.map((t) => ({ id: t.id, passed: !!g.results.find((x) => x.id === t.id)?.passed }));
      const firstFailMsg = g.results.find((x) => !x.passed)?.message ?? "";
      const errType = g.error?.type ?? (/hit (\w+Error)/.exec(firstFailMsg)?.[1] ?? null);
      const a = await api<AttemptResponse>("/api/attempts", { body: { itemId, code, results, errorType: errType } });
      setAttempt(a); setAttempts((n) => n + 1);
      props.onGraded?.(a, g);
    } catch (e) {
      setAttemptErr(e instanceof ApiError ? e.message : "Couldn't save this attempt.");
    } finally { setBusy(null); }
  };

  const reset = () => { if (confirm("Reset the code to the starting version? Your current code will be replaced.")) onChange(starter); };
  const snapshot = () => ({ code, output: output.slice(-6000), error: error ? `${error.traceback || ""}\n${error.type}: ${error.message}`.trim() : undefined });
  const isRunning = runnerState === "running" || busy !== null;
  const passedCount = grade?.results.filter((r) => r.passed).length ?? 0;

  const hasTests = !!tests?.length && !!itemId;
  const hasHelp = props.showHelp === true || (props.showHelp !== false && (hasTests || !!props.lessonId));
  const tabs: { id: Tab; label: string }[] = [
    { id: "code", label: "Code" }, { id: "output", label: "Output" },
    ...(hasTests ? [{ id: "tests" as Tab, label: grade ? `Tests ${passedCount}/${grade.results.length}` : "Tests" }] : []),
    ...(hasHelp ? [{ id: "help" as Tab, label: "Help" }] : []),
  ];
  const rightTab: Tab = tab === "code" ? "output" : tab;

  return (
    <section className="lab" aria-label={props.title ?? "Code lab"} data-context={contextKey}>
      <div className="lab-toolbar">
        <button className="btn run" onClick={run} disabled={isRunning || runnerState === "loading"} data-testid="run">▶ Run</button>
        <button className="btn danger" onClick={() => getRunner().stop()} disabled={!isRunning} data-testid="stop">■ Stop</button>
        {hasTests && <button className="btn primary" onClick={check} disabled={isRunning || runnerState === "loading" || !!props.checkDisabledReason} data-testid="check" title={props.checkDisabledReason ?? undefined}>✓ Check</button>}
        <button className="btn ghost small" onClick={reset} disabled={isRunning}>Reset</button>
        <span className="lab-status muted small" aria-live="polite" data-testid="runner-status">
          {runnerState === "loading" ? "Loading Python…" : runnerState === "error" ? "" : isRunning ? (busy === "grade" ? "Checking…" : "Running…") : saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : saveState === "error" ? "Not saved (offline?)" : ""}
        </span>
      </div>
      {props.checkDisabledReason && <p className="muted small lab-note">{props.checkDisabledReason}</p>}
      {runnerState === "error" && (
        <div className="notice notice-error" role="alert">
          <strong>Python couldn&apos;t load.</strong> <span>{getRunner().lastError}</span>{" "}
          <button className="btn small" onClick={() => void getRunner().ensure().catch(() => {})}>Retry</button>
        </div>
      )}
      <div className="lab-tabs" role="tablist" aria-label="Code lab panels">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`lab-tab ${t.id === "code" ? "mobile-only" : ""} ${tab === t.id || (t.id === rightTab && tab === "code") ? "active" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <div className="lab-body">
        <div className={`lab-pane lab-code ${tab === "code" ? "show" : ""}`}>
          <CodeEditor value={code} onChange={onChange} label={`${props.title ?? "Python"} code editor`} extraKeys={settings.extraKeys} minLines={props.minLines ?? 8} errorLine={error?.line ?? null} />
          {showStdin && (
            <label className="stdin">
              <span className="small">Input (one line per <code>input()</code> call)</span>
              <textarea value={stdin} rows={2} onChange={(e) => setStdin(e.target.value)} spellCheck={false} data-testid="stdin" />
            </label>
          )}
        </div>
        <div className={`lab-pane lab-side ${tab !== "code" ? "show" : ""}`}>
          {rightTab === "output" && (
            <div className="output-wrap">
              <pre className="output" data-testid="output" aria-live="polite" tabIndex={0}>{output || (isRunning ? "" : <span className="muted">Output appears here. Press Run.</span>)}</pre>
              {error && <ErrorBox error={error} />}
              {runInfo && <p className="muted small">{runInfo}</p>}
            </div>
          )}
          {rightTab === "tests" && hasTests && (
            <div className="tests panel-pad" data-testid="tests-panel">
              {!grade && !isRunning && <p className="muted">Press <strong>Check</strong> to run the tests on your code.</p>}
              {busy === "grade" && <p className="muted">Running tests…</p>}
              {attempt && (
                <div className={`banner ${attempt.passed ? "banner-pass" : "banner-fail"}`} role="status" data-testid="grade-banner">
                  {attempt.passed ? <strong>All tests passed! 🎉</strong> : <strong>{attempt.testsPassed} of {attempt.testsTotal} tests passed. Keep going.</strong>}
                  {attempt.masteryChanges.filter((m) => m.to > m.from).map((m) => <div key={m.conceptId} className="small">Mastery up: {concepts.find((c) => c.id === m.conceptId)?.title ?? m.conceptId} → {LEVEL_NAMES[m.to]}</div>)}
                  {attempt.lessonCompleted && <div className="small">Lesson complete!</div>}
                  {attempt.projectCompleted && <div className="small">Project complete!</div>}
                  {attempt.events.includes("review_scheduled") && <div className="small">This concept was added to your review queue.</div>}
                </div>
              )}
              {attemptErr && <p className="error-text" role="alert">{attemptErr}</p>}
              {grade && (
                <ul className="test-list">
                  {grade.results.map((r) => (
                    <li key={r.id} className={r.passed ? "pass" : "fail"}>
                      <span aria-hidden>{r.passed ? "✓" : "✗"}</span> <span>{r.name}</span>
                      {!r.passed && r.message && <div className="small test-msg">{r.message}</div>}
                    </li>
                  ))}
                </ul>
              )}
              {grade?.error && <ErrorBox error={grade.error} />}
            </div>
          )}
          {rightTab === "help" && hasHelp && (
            <div className="help">
              <div className="seg" role="tablist" aria-label="Help type">
                {hasTests && <button role="tab" aria-selected={helpTab === "hints"} className={helpTab === "hints" ? "active" : ""} onClick={() => setHelpTab("hints")}>Hints</button>}
                <button role="tab" aria-selected={helpTab === "tutor" || !hasTests} className={helpTab === "tutor" || !hasTests ? "active" : ""} onClick={() => setHelpTab("tutor")}>AI Tutor</button>
              </div>
              {hasTests && helpTab === "hints" ? <HintsPanel itemId={itemId!} attemptsKnown={attempts} onUseSolution={(c) => { onChange(c); setTab("code"); }} />
                : <TutorPanel contextKey={contextKey} itemId={itemId} lessonId={props.lessonId} snapshot={snapshot} />}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function ErrorBox({ error }: { error: PyError }) {
  const ex = explainError(error.type);
  return (
    <div className="errorbox" role="alert" data-testid="error-box">
      <div className="errorbox-head"><strong>{error.type}</strong>{error.line ? <span> on line {error.line}</span> : null}</div>
      <p className="errorbox-msg">{error.message}</p>
      <details open={error.type === "Timeout" || error.type === "EOFError"}>
        <summary>{ex.title}: what this means</summary>
        <p>{ex.text}</p>
      </details>
      {error.traceback && <details><summary>Full traceback</summary><pre className="tb">{error.traceback}</pre></details>}
    </div>
  );
}
