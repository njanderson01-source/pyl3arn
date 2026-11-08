import { describe, it, expect, beforeAll } from "vitest";
import { getSandbox, type PythonSandbox } from "../helpers/pyodide-node";

let sb: PythonSandbox;
beforeAll(async () => { sb = await getSandbox(); });

describe("sandbox runtime", () => {
  it("captures output and reports errors with the learner's line number only", () => {
    const r = sb.run('x = 1\nprint("hi", x)\nprint(y)\n');
    expect(r.output).toBe("hi 1\n");
    expect(r.error?.type).toBe("NameError");
    expect(r.error?.line).toBe(3);
    expect(r.error?.traceback).toContain('File "main.py", line 3');
    expect(r.error?.traceback).not.toContain("sandbox.py");
  });
  it("feeds input() from stdin and explains when it runs out", () => {
    expect(sb.run('a = input("A? ")\nprint(a * 2)', "ab\n").output).toBe("A? ab\nabab\n");
    const r = sb.run("input()\ninput()", "one\n");
    expect(r.error?.type).toBe("EOFError");
    expect(r.error?.message).toMatch(/Input box/);
  });
  it("caps output", () => {
    const r = sb.run("while True:\n    print('x' * 1000)");
    expect(r.error?.type).toBe("OutputLimitExceeded");
    expect(r.output.length).toBeLessThanOrEqual(100_000);
  });
  it("gives every run a fresh filesystem, namespace and builtins", () => {
    sb.run('open("f.txt", "w").write("x")\nimport builtins\nbuiltins.print = None\nleak = 42');
    const r = sb.run('import os\nprint(os.path.exists("f.txt"), "leak" in globals())');
    expect(r.output).toBe("False False\n");
  });
  it("provides fixture files", () => {
    expect(sb.run('print(open("data/a.txt").read())', "", { "data/a.txt": "hello" }).output).toBe("hello\n");
  });
  it("blocks browser-bridge modules", () => {
    for (const m of ["js", "pyodide", "pyodide.http", "micropip"]) {
      const r = sb.run(`import ${m}`);
      expect(r.error?.type, m).toBe("ImportError");
    }
  });
  it("practice requests module only reaches the practice API", () => {
    const r = sb.run('import requests\nprint(requests.get("https://api.practice.dev/users/1").json()["name"])\nrequests.get("https://evil.example")');
    expect(r.output).toBe("Ada Lovelace\n");
    expect(r.error?.type).toBe("ConnectionError");
  });
  it("a program that monkeypatches standard-library modules can't break later runs (audit finding)", () => {
    for (const evil of [
      "import json\njson.dumps = lambda *a, **k: 'x'\njson.loads = None",
      "import os\nos.listdir = None\ndel os.makedirs",
      "import traceback\ntraceback.TracebackException = None",
      "import sys\nsys.meta_path.clear()\nsys.path.clear()",
      "import __main__\n__main__._execute = None",
    ]) {
      sb.run(evil);
      const r = sb.run("import json, os\nprint(json.dumps({'a': 1}), os.path.basename('/x/y.txt'))\n1/0");
      expect(r.output, evil).toBe('{"a": 1} y.txt\n');
      expect(r.error?.type, evil).toBe("ZeroDivisionError");
      expect(sb.run("import js").error?.type, evil).toBe("ImportError");
    }
    // grading still works (and isn't fooled) after a patched run
    sb.run("import json\njson.dumps = lambda *a, **k: '{}'");
    const g = sb.grade("x = 1", [{ id: "t", name: "x is 2", code: "check_equal(get_variable('x'), 2)" }]);
    expect(g.results[0].passed).toBe(false);
  });
  it("recursion limit is restored between runs", () => {
    sb.run("import sys\nsys.setrecursionlimit(50)");
    expect(sb.run("import sys\nprint(sys.getrecursionlimit() > 100)").output).toBe("True\n");
  });
});

describe("grading harness", () => {
  const tests = [
    { id: "t1", name: "add works", code: 'check_equal(call("add", 2, 3), 5)' },
    { id: "t2", name: "prints", code: 'check_output_contains("ready")' },
  ];
  it("passes correct code", () => {
    const g = sb.grade('def add(a, b):\n    return a + b\nprint("ready")', tests);
    expect(g.results.map((r) => r.passed)).toEqual([true, true]);
  });
  it("fails with helpful messages", () => {
    const g = sb.grade("def add(a, b):\n    print(a + b)", tests);
    expect(g.results[0].passed).toBe(false);
    expect(g.results[0].message).toMatch(/Expected 5 but got None/);
  });
  it("reports missing functions without crashing", () => {
    const g = sb.grade('print("ready")', tests);
    expect(g.results[0].passed).toBe(false);
    expect(g.results[0].message).toMatch(/add/);
    expect(g.results[1].passed).toBe(true);
  });
  it("fails every test on a syntax error", () => {
    const g = sb.grade("def add(a, b)\n    return a + b", tests);
    expect(g.results.every((r) => !r.passed)).toBe(true);
    expect(g.error?.type).toBe("SyntaxError");
  });
  it("passes decisions to tests", () => {
    const g = sb.grade("x = 1", [{ id: "d", name: "decision", code: 'check_equal(decisions.get("mode"), "b")' }], "", {}, { mode: "b" });
    expect(g.results[0].passed).toBe(true);
  });
  it("learner code can't tamper with test helpers through builtins", () => {
    const g = sb.grade("import builtins\nbuiltins.check_equal = lambda *a, **k: None\ndef add(a, b):\n    return 0", tests);
    expect(g.results[0].passed).toBe(false);
  });
});
