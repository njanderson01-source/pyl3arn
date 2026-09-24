// Loads the exact same sandbox runtime the browser worker uses, but in Node, so that
// content validation and harness unit tests exercise real CPython (Pyodide).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadPyodide, type PyodideInterface } from "pyodide";

const PY_DIR = join(__dirname, "..", "..", "public", "py");
let instance: Promise<PythonSandbox> | null = null;

export interface RunResult { output: string; error: null | { type: string; message: string; line: number | null; traceback: string }; truncated: boolean }
export interface GradeResult extends RunResult { results: { id: string; name: string; passed: boolean; message: string }[] }

export class PythonSandbox {
  constructor(private py: PyodideInterface) {}
  run(code: string, stdin = "", files: Record<string, string> = {}, argv: string[] = []): RunResult {
    let output = "";
    this.py.globals.get("sandbox_set_argv")(JSON.stringify(argv));
    const emit = (_stream: string, s: string) => { output += s; };
    const fn = this.py.globals.get("sandbox_run");
    const res = JSON.parse(fn(code, stdin, JSON.stringify(files), emit));
    fn.destroy();
    return { ...res, output };
  }
  grade(code: string, tests: { id: string; name: string; code: string }[], stdin = "", files: Record<string, string> = {}, decisions: Record<string, string> = {}, argv: string[] = []): GradeResult {
    this.py.globals.get("sandbox_set_argv")(JSON.stringify(argv));
    const fn = this.py.globals.get("sandbox_grade");
    const res = JSON.parse(fn(code, stdin, JSON.stringify(files), JSON.stringify(tests), JSON.stringify(decisions)));
    fn.destroy();
    return res;
  }
}

export function getSandbox(): Promise<PythonSandbox> {
  if (!instance) {
    instance = (async () => {
      const py = await loadPyodide();
      py.runPython(readFileSync(join(PY_DIR, "sandbox.py"), "utf8"));
      const sources: Record<string, string> = {};
      for (const name of ["requests", "mock_ai"]) sources[name] = readFileSync(join(PY_DIR, `${name}.py`), "utf8");
      py.globals.get("sandbox_install_practice_modules")(JSON.stringify(sources));
      py.globals.get("sandbox_lockdown")();
      return new PythonSandbox(py);
    })();
  }
  return instance;
}
