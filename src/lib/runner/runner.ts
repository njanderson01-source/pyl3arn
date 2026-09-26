"use client";
import { PYODIDE_VERSION } from "./pyodide-version";
/** Bump when public/py/*.py or the worker protocol changes, so browsers fetch fresh copies. */
const RUNNER_REV = 3;

export interface PyError { type: string; message: string; line: number | null; traceback: string }
export interface RunResult { output: string; error: PyError | null; truncated: boolean; stopped?: boolean; timedOut?: boolean; ms: number }
export interface TestResult { id: string; name: string; passed: boolean; message: string }
export interface GradeResult extends RunResult { results: TestResult[] }
export interface TestSpec { id: string; name: string; code: string }
export type RunnerState = "idle" | "loading" | "ready" | "running" | "error";

const LOAD_TIMEOUT = 90_000;
export const RUN_TIMEOUT = 10_000;
export const GRADE_TIMEOUT = 20_000;

type Pending = { resolve: (v: unknown) => void; kind: "run" | "grade" | "probe"; output: string; onOutput?: (s: string) => void; started: number; timer: ReturnType<typeof setTimeout> };

/** Owns the Python worker. Only one program runs at a time; stopping or timing out terminates and respawns the worker. */
class PythonRunner {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private pending = new Map<number, Pending>();
  private seq = 0;
  state: RunnerState = "idle";
  lastError: string | null = null;
  private listeners = new Set<(s: RunnerState) => void>();

  subscribe(fn: (s: RunnerState) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private set(s: RunnerState) { this.state = s; for (const l of this.listeners) l(s); }

  ensure(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.set("loading");
    this.lastError = null;
    const w = new Worker(`/runner-worker.js?v=${PYODIDE_VERSION}&r=${RUNNER_REV}`, { type: "module", name: "python-runner", credentials: "omit" });
    this.worker = w;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => { this.fail("Python took too long to load. Check your connection and try again."); reject(new Error("load timeout")); }, LOAD_TIMEOUT);
      w.onmessage = (ev: MessageEvent) => {
        const m = ev.data;
        if (m.type === "ready") { clearTimeout(t); this.set("ready"); resolve(); return; }
        if (m.type === "init-error") { clearTimeout(t); this.fail("Python couldn't start: " + m.message); reject(new Error(m.message)); return; }
        this.onMessage(m);
      };
      w.onerror = (e) => { clearTimeout(t); this.fail("The Python worker crashed" + (e.message ? `: ${e.message}` : ".")); reject(new Error("worker error")); };
    });
    this.readyPromise.catch(() => {});
    return this.readyPromise;
  }

  private fail(msg: string) {
    this.lastError = msg;
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
    this.set("error");
    this.settleAll({ type: "RuntimeUnavailable", message: msg, line: null, traceback: "" });
  }

  private onMessage(m: { type: string; id: number; text?: string; error?: PyError | null; truncated?: boolean; result?: GradeResult | null; [k: string]: unknown }) {
    const p = this.pending.get(m.id);
    if (!p) return;
    if (m.type === "out") { p.output += m.text ?? ""; p.onOutput?.(m.text ?? ""); return; }
    clearTimeout(p.timer);
    this.pending.delete(m.id);
    if (this.pending.size === 0 && this.state === "running") this.set("ready");
    const ms = Math.round(performance.now() - p.started);
    const internal = (m.type === "done" || m.type === "graded") && m.error?.type === "InternalError";
    const err = internal ? { type: "InternalError", message: "The Python sandbox hit an internal problem (a program may have changed part of Python itself), so it was restarted. Run your code again.", line: null, traceback: "" } : m.error ?? null;
    if (m.type === "done") p.resolve({ output: p.output, error: err, truncated: !!m.truncated, ms });
    else if (m.type === "graded") p.resolve(m.result ? { ...m.result, ms } : { output: "", error: err ?? { type: "InternalError", message: "Grading failed.", line: null, traceback: "" }, truncated: false, results: [], ms });
    else p.resolve(m);
    // Never keep using an interpreter whose sandbox layer failed: start a fresh one for the next run.
    if (internal) { this.worker?.terminate(); this.worker = null; this.readyPromise = null; this.set("idle"); void this.ensure().catch(() => {}); }
  }

  private settleAll(error: PyError, flags: Partial<RunResult> = {}) {
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer);
      const base = { output: p.output, error, truncated: false, ms: Math.round(performance.now() - p.started), ...flags };
      p.resolve(p.kind === "grade" ? { ...base, results: [] } : base);
      this.pending.delete(id);
    }
  }

  /** Kill the worker (the only reliable way to stop a CPU-bound Python loop) and start a fresh one. */
  private restart(error: PyError, flags: Partial<RunResult>) {
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
    this.settleAll(error, flags);
    this.set("idle");
    void this.ensure().catch(() => {});
  }

  stop() {
    if (this.pending.size === 0) return;
    this.restart({ type: "Stopped", message: "You stopped the program.", line: null, traceback: "" }, { stopped: true });
  }

  private async send<T>(kind: "run" | "grade" | "probe", payload: Record<string, unknown>, timeoutMs: number, onOutput?: (s: string) => void): Promise<T> {
    if (this.pending.size) this.stop();
    await this.ensure();
    const id = ++this.seq;
    this.set("running");
    return new Promise<T>((resolve) => {
      const timer = setTimeout(() => {
        const secs = Math.round(timeoutMs / 1000);
        this.restart({ type: "Timeout", message: `Your program ran for more than ${secs} seconds, so it was stopped. Is there a loop that never ends, or an input() waiting for more input lines?`, line: null, traceback: "" }, { timedOut: true });
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, kind, output: "", onOutput, started: performance.now(), timer });
      this.worker!.postMessage({ type: kind, id, ...payload });
    });
  }

  run(opts: { code: string; stdin?: string; files?: Record<string, string>; argv?: string[]; timeoutMs?: number }, onOutput?: (s: string) => void) {
    return this.send<RunResult>("run", { code: opts.code, stdin: opts.stdin ?? "", files: opts.files ?? {}, argv: opts.argv ?? [] }, opts.timeoutMs ?? RUN_TIMEOUT, onOutput);
  }

  grade(opts: { code: string; tests: TestSpec[]; stdin?: string; files?: Record<string, string>; argv?: string[]; decisions?: Record<string, string> }) {
    return this.send<GradeResult>("grade", { code: opts.code, tests: opts.tests, stdin: opts.stdin ?? "", files: opts.files ?? {}, argv: opts.argv ?? [], decisions: opts.decisions ?? {} }, GRADE_TIMEOUT);
  }

  probe() { return this.send<Record<string, string>>("probe", {}, 5000); }
}

let runner: PythonRunner | null = null;
export function getRunner() {
  if (!runner) runner = new PythonRunner();
  if (typeof window !== "undefined") (window as unknown as { __pyRunner?: PythonRunner }).__pyRunner = runner;
  return runner;
}
