"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getRunner, type RunResult, type GradeResult, type TestSpec, type PyError } from "@/lib/runner/runner";
import { explainError } from "@/lib/client/errors";
import { recordAttempt, recordRunError, saveCode, EngineError, type AttemptResult } from "@/lib/learner/engine";
import { CodeEditor } from "./CodeEditor";
import { HintsPanel } from "./HintsPanel";
import { TutorPanel } from "./TutorPanel";
import { useApp } from "./AppProvider";

export type AttemptResponse = AttemptResult;

interface Props {
  /** Task text for tutoring context (shown elsewhere on the page). */
  instructions?: string;
  contextKey: string;
  starter: string;
  stdin?: string;
  files?: Record<string, string>;
  argv?: string[];
  tests?: TestSpec[];
  hints?: [string, string, string];
  solution?: { code: string; explanation: string };
  altSolutions?: Record<string, { code: string; explanation: string }>;
  decisionId?: string;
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
/** Splits an Arguments box like a shell would (spaces separate; "double" or 'single' quotes group). */
export function splitArgs(text: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.length < 50) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}
const joinArgs = (a: string[]) => a.map((x) => (/\s/.test(x) || x === "" ? `"${x}"` : x)).join(" ");
const LEVEL_NAMES = ["Not introduced", "Introduced", "Practiced", "Developing", "Proficient", "Mastered"];

function useRunnerState() {
  const r = getRunner();
  return useSyncExternalStore((cb) => r.subscribe(cb), () => r.state, () => "idle" as const);
}

export function CodeLab(props: Props) {
  const { contextKey, starter, tests, itemId, autosave = true } = props;
  const { settings, repo, catalog, state, status } = useApp();
  const runnerState = useRunnerState();
  const saved = autosave ? state.code[contextKey] : undefined;
  const [code, setCode] = useState(saved?.code ?? starter);
  const [stdin, setStdin] = useState(saved?.stdin || (props.stdin ?? ""));
  const [output, setOutput] = useState("");
  const [error, setError] = useState<PyError | null>(null);
  const [runInfo, setRunInfo] = useState<string>("");
  const [busy, setBusy] = useState<"run" | "grade" | null>(null);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [attempt, setAttempt] = useState<AttemptResponse | null>(null);
  const [attemptErr, setAttemptErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("code");
  const [helpTab, setHelpTab] = useState<"hints" | "tutor">("hints");
  const [savedOnce, setSavedOnce] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ code, stdin });
  latest.current = { code, stdin };
  const showStdin = props.stdin !== undefined || /\binput\s*\(/.test(code);
  const [argsText, setArgsText] = useState(joinArgs(props.argv ?? []));
  const showArgs = props.argv !== undefined || /\bsys\.argv\b|\bargparse\b/.test(code);
  const argv = showArgs ? splitArgs(argsText) : props.argv;

  useEffect(() => {
    if (props.appendRequest) onChange((latest.current.code.replace(/\s*$/, "\n") + "\n" + props.appendRequest.text).replace(/^\n+/, ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.appendRequest?.id]);

  const onCodeChangeRef = useRef(props.onCodeChange);
  onCodeChangeRef.current = props.onCodeChange;
  useEffect(() => { onCodeChangeRef.current?.(code); }, [code]);

  // Warm up Python as soon as a code lab is on screen.
  useEffect(() => { void getRunner().ensure().catch(() => {}); }, []);

  const save = useCallback(() => {
    if (!autosave || !settings.autosave) return;
    const { code: c, stdin: si } = latest.current;
    repo.mutate((d) => saveCode(d, contextKey, c, si));
    setSavedOnce(true);
  }, [autosave, settings.autosave, contextKey, repo]);

  const onChange = (v: string) => {
    setCode(v);
    if (!autosave || !settings.autosave) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(save, 800);
  };
  useEffect(() => () => { if (saveTimer.current) { clearTimeout(saveTimer.current); save(); } }, [save]);

  const run = async () => {
    setBusy("run"); setOutput(""); setError(null); setGrade(null); setRunInfo(""); setTab("output");
    const r = await getRunner().run({ code, stdin, files: props.files, argv }, (s) => setOutput((o) => (o + s).slice(-200_000)));
    setOutput(r.output); setError(r.error);
    setRunInfo(r.stopped ? "Stopped" : r.timedOut ? "Timed out" : `Finished in ${(r.ms / 1000).toFixed(2)}s${r.truncated ? " (output truncated)" : ""}`);
    setBusy(null);
    props.onRan?.(r);
    if (r.error && !["Stopped", "Timeout", "RuntimeUnavailable"].includes(r.error.type)) {
      const et = r.error.type;
      repo.mutate((d) => recordRunError(d, catalog, et, props.concepts ?? []));
    }
  };

  const check = async () => {
    if (!tests?.length || !itemId) return;
    setBusy("grade"); setAttempt(null); setAttemptErr(null); setError(null); setTab("tests");
    const g = await getRunner().grade({ code, tests, stdin, files: props.files, argv, decisions: props.decisions });
    setGrade(g); setOutput(g.output ?? ""); setError(g.error);
    if (g.error && (g.error.type === "Timeout" || g.error.type === "Stopped" || g.error.type === "RuntimeUnavailable")) { setBusy(null); return; }
    try {
      const results = tests.map((t) => ({ id: t.id, passed: !!g.results.find((x) => x.id === t.id)?.passed }));
      const firstFailMsg = g.results.find((x) => !x.passed)?.message ?? "";
      const errType = g.error?.type ?? (/hit (\w+Error)/.exec(firstFailMsg)?.[1] ?? null);
      const a = repo.mutate((d) => recordAttempt(d, catalog, { itemId, code, results, errorType: errType }));
      setAttempt(a);
      props.onGraded?.(a, g);
    } catch (e) {
      setAttemptErr(e instanceof EngineError ? e.message : "Couldn't record this attempt.");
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
          {runnerState === "loading" ? "Loading Python…" : runnerState === "error" ? "" : isRunning ? (busy === "grade" ? "Checking…" : "Running…") : !savedOnce ? "" : status.error ? "Not saved" : status.saving || status.dirty ? "Saving…" : "Saved"}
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
          {showArgs && (
            <label className="stdin">
              <span className="small">Arguments (simulated command line: <code>python main.py</code> + these)</span>
              <input type="text" value={argsText} onChange={(e) => setArgsText(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" data-testid="argv" />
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
                  {attempt.masteryChanges.filter((m) => m.to > m.from).map((m) => <div key={m.conceptId} className="small">Mastery up: {catalog.concepts.find((c) => c.id === m.conceptId)?.title ?? m.conceptId} → {LEVEL_NAMES[m.to]}</div>)}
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
              {hasTests && helpTab === "hints" && props.hints && props.solution
                ? <HintsPanel itemId={itemId!} hints={props.hints} solution={(props.decisionId && props.decisions?.[props.decisionId] && props.altSolutions?.[props.decisions[props.decisionId]]) || props.solution} onUseSolution={(c) => { onChange(c); setTab("code"); }} />
                : <TutorPanel contextKey={contextKey} itemId={itemId} lessonId={props.lessonId} snapshot={snapshot} task={{ instructions: props.instructions, tests: props.tests?.map((t) => ({ id: t.id, name: t.name })) }} />}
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
