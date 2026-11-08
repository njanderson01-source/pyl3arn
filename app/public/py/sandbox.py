"""Learner-code sandbox runtime for Python for AI Tutor.

Runs inside Pyodide (CPython on WebAssembly) in a dedicated Web Worker. It is also
loaded by the Node content-validation tests so grading behaves identically.

Responsibilities:
  * run learner code in a fresh namespace with a fresh in-memory working directory
  * capped stdout/stderr (output-size limit), prefilled stdin for input()
  * learner-friendly tracebacks (only frames from the learner's files)
  * behavioral test harness for exercises / drills / project milestones
  * block imports of browser-bridge modules (js, pyodide.http, ...) as defense in depth.
    The real network barrier is enforced in JavaScript (network APIs deleted from the
    worker) and by the worker's Content-Security-Policy.
"""
import sys, os, io, builtins, traceback, json, shutil, linecache, importlib.abc

__all__ = ["sandbox_run", "sandbox_grade", "sandbox_lockdown"]

MAX_OUTPUT_CHARS = 100_000
SANDBOX_DIR = "/sandbox"
MAIN_FILE = "main.py"
_BLOCKED_ROOTS = {"js", "pyodide_js", "pyodide", "_pyodide", "micropip", "pyodide_http", "pyodide_kernel", "_pyodide_core"}
_PRACTICE_MODULE_NAMES = ("requests", "mock_ai", "practice_data")


class OutputLimitExceeded(BaseException):
    """Raised when a program prints more than MAX_OUTPUT_CHARS characters."""


class _ImportBlocker(importlib.abc.MetaPathFinder):
    active = False

    def find_spec(self, fullname, path=None, target=None):
        if self.active and fullname.split(".")[0] in _BLOCKED_ROOTS:
            raise ImportError(
                f"The module '{fullname}' is not available in the learning sandbox "
                "(browser and network access are disabled for safety)."
            )
        return None


_blocker = _ImportBlocker()


class _CappedStream(io.TextIOBase):
    def __init__(self, name, state):
        self.name = name
        self._state = state

    def writable(self):
        return True

    def write(self, s):
        if not isinstance(s, str):
            raise TypeError(f"write() argument must be str, not {type(s).__name__}")
        st = self._state
        remaining = st["cap"] - st["count"]
        if len(s) > remaining:
            if remaining > 0:
                st["emit"](self.name, s[:remaining])
            st["count"] = st["cap"]
            st["truncated"] = True
            raise OutputLimitExceeded()
        st["count"] += len(s)
        st["emit"](self.name, s)
        return len(s)

    def flush(self):
        pass


class _Stdin(io.TextIOBase):
    def __init__(self, text):
        self._lines = text.splitlines(True) if text else []
        self.used = 0

    def readable(self):
        return True

    def readline(self, size=-1):
        if self.used >= len(self._lines):
            raise EOFError(
                "Your program asked for input, but there are no more lines in the Input box. "
                "Add one line to the Input box for each input() call."
            )
        line = self._lines[self.used]
        self.used += 1
        return line

    def read(self, size=-1):
        rest = "".join(self._lines[self.used:])
        self.used = len(self._lines)
        return rest


def _make_input(stdin, echo):
    def input(prompt=""):  # noqa: A001 - mirrors builtin
        prompt = str(prompt)
        if prompt:
            sys.stdout.write(prompt)
        line = stdin.readline()
        value = line[:-1] if line.endswith("\n") else line
        if echo:
            # Echo like a real terminal so the transcript reads naturally.
            sys.stdout.write(value + "\n")
        elif prompt:
            # Grading mode: keep prompts on their own line so tests can check result lines.
            sys.stdout.write("\n")
        return value
    return input


# ---------------------------------------------------------------- environment reset
_baseline_modules = None
_saved_builtins = None
_saved_recursion = sys.getrecursionlimit()
_practice_sources = {}


_module_snapshot = {}
_main_snapshot = {}
_sys_snapshot = {}


def _snapshot():
    """Remember the pristine interpreter so every run starts from it, even if the previous program
    monkeypatched a standard-library module (e.g. `json.dumps = ...` or `del os.listdir`)."""
    global _baseline_modules, _saved_builtins
    _baseline_modules = set(sys.modules)
    _saved_builtins = dict(builtins.__dict__)
    _module_snapshot.clear()
    for name, mod in list(sys.modules.items()):
        if mod is None or name in ("__main__", "sys", "builtins"):
            continue
        try:
            _module_snapshot[name] = (mod, dict(mod.__dict__))
        except Exception:  # pragma: no cover - exotic module objects
            pass
    main = sys.modules.get("__main__")
    if main is not None:
        _main_snapshot.clear()
        _main_snapshot.update({k: v for k, v in main.__dict__.items() if callable(v) or isinstance(v, type(sys))})
    _sys_snapshot.clear()
    _sys_snapshot.update({"meta_path": list(sys.meta_path), "path_hooks": list(sys.path_hooks), "path": list(sys.path),
                          "displayhook": sys.displayhook, "excepthook": sys.excepthook})


def _restore_modules(include_path=True):
    """Undo changes a program made to already-loaded modules (only attributes that differ are touched)."""
    for name, (mod, saved) in _module_snapshot.items():
        d = mod.__dict__
        for k, v in saved.items():
            if d.get(k, _MISSING) is not v:
                try:
                    d[k] = v
                except Exception:  # pragma: no cover
                    pass
        if sys.modules.get(name) is not mod:
            sys.modules[name] = mod
    main = sys.modules.get("__main__")
    if main is not None:
        for k, v in _main_snapshot.items():
            if main.__dict__.get(k, _MISSING) is not v:
                main.__dict__[k] = v
    if _sys_snapshot:
        sys.meta_path[:] = _sys_snapshot["meta_path"]
        sys.path_hooks[:] = _sys_snapshot["path_hooks"]
        if include_path:
            sys.path[:] = _sys_snapshot["path"]
        sys.displayhook = _sys_snapshot["displayhook"]
        sys.excepthook = _sys_snapshot["excepthook"]


_MISSING = object()


def _clear_dir(path):
    if os.path.isdir(path):
        for entry in os.listdir(path):
            p = os.path.join(path, entry)
            if os.path.isdir(p) and not os.path.islink(p):
                shutil.rmtree(p, ignore_errors=True)
            else:
                try:
                    os.remove(p)
                except OSError:
                    pass


def _safe_join(rel):
    rel = rel.replace("\\", "/").lstrip("/")
    full = os.path.normpath(os.path.join(SANDBOX_DIR, rel))
    if not (full == SANDBOX_DIR or full.startswith(SANDBOX_DIR + "/")):
        raise ValueError(f"Invalid sandbox file path: {rel}")
    return full


def _reset_environment(files):
    """Fresh working directory + fresh module state for every run."""
    # restore anything a previous run may have monkeypatched
    if _saved_builtins is not None:
        builtins.__dict__.clear()
        builtins.__dict__.update(_saved_builtins)
    _restore_modules()
    sys.setrecursionlimit(_saved_recursion)
    sys.stdout, sys.stderr, sys.stdin = sys.__stdout__, sys.__stderr__, sys.__stdin__
    if _baseline_modules is not None:
        for name in list(sys.modules):
            if name not in _baseline_modules:
                del sys.modules[name]
    for name in _PRACTICE_MODULE_NAMES:
        sys.modules.pop(name, None)
    os.makedirs(SANDBOX_DIR, exist_ok=True)
    os.chdir("/")
    _clear_dir(SANDBOX_DIR)
    _clear_dir("/tmp")
    for rel, content in (files or {}).items():
        full = _safe_join(rel)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8") as fh:
            fh.write(content)
    os.chdir(SANDBOX_DIR)
    if SANDBOX_DIR not in sys.path:
        sys.path.insert(0, SANDBOX_DIR)
    # practice modules (fake requests, mock AI client) are written as real files so
    # `import requests` works exactly like the real library, with no network.
    for name, src in _practice_sources.items():
        with open(os.path.join("/tmp", name + ".py"), "w", encoding="utf-8") as fh:
            fh.write(src)
    if "/tmp" not in sys.path:
        sys.path.insert(1, "/tmp")
    importlib.invalidate_caches()
    linecache.clearcache()


# ---------------------------------------------------------------- tracebacks
def _is_learner_file(filename):
    return filename == MAIN_FILE or filename.startswith(SANDBOX_DIR + "/")


def _format_exception(exc):
    te = traceback.TracebackException.from_exception(exc, capture_locals=False)
    te.stack = traceback.StackSummary.from_list(
        [f for f in te.stack if _is_learner_file(f.filename)]
    )
    line = None
    for f in te.stack:
        if f.filename == MAIN_FILE:
            line = f.lineno
    if isinstance(exc, SyntaxError) and exc.filename == MAIN_FILE:
        line = exc.lineno
    text = "".join(te.format())
    return {
        "type": type(exc).__name__,
        "message": str(exc),
        "line": line,
        "traceback": text,
    }


def _register_source(code):
    linecache.cache[MAIN_FILE] = (len(code), None, code.splitlines(True), MAIN_FILE)


# ---------------------------------------------------------------- execution core
_current_argv = []


def sandbox_set_argv(argv_json="[]"):
    """Command-line arguments for the next run (simulated: there is no real shell in the browser)."""
    global _current_argv
    try:
        val = json.loads(argv_json) if argv_json else []
    except ValueError:
        val = []
    _current_argv = [str(a) for a in val][:50] if isinstance(val, list) else []


def _execute(code, stdin_text, emit, cap=MAX_OUTPUT_CHARS, echo_input=False, argv=None):
    """Run code once. Returns (namespace, error_dict_or_None, state)."""
    state = {"count": 0, "cap": cap, "truncated": False, "emit": emit}
    out = _CappedStream("stdout", state)
    err = _CappedStream("stderr", state)
    stdin = _Stdin(stdin_text or "")
    ns = {"__name__": "__main__", "__file__": MAIN_FILE, "__builtins__": builtins}
    _register_source(code)
    error = None
    old = sys.stdout, sys.stderr, sys.stdin
    old_input = builtins.input
    old_argv = sys.argv
    sys.argv = ["main.py"] + list(_current_argv if argv is None else argv)
    sys.stdout, sys.stderr, sys.stdin = out, err, stdin
    builtins.input = _make_input(stdin, echo_input)
    _blocker.active = True
    try:
        compiled = compile(code, MAIN_FILE, "exec")
        exec(compiled, ns)
    except OutputLimitExceeded:
        error = {
            "type": "OutputLimitExceeded",
            "message": f"Your program printed more than {cap:,} characters, so it was stopped. "
                       "Is a loop printing more than you expect?",
            "line": None,
            "traceback": "",
        }
    except SystemExit as e:
        if e.code not in (None, 0):
            error = {"type": "SystemExit", "message": f"Program exited with code {e.code}",
                     "line": None, "traceback": ""}
    except BaseException as e:  # noqa: BLE001 - learner code may raise anything
        try:
            error = _format_exception(e)
        except BaseException:  # pragma: no cover
            error = {"type": type(e).__name__, "message": str(e), "line": None, "traceback": ""}
    finally:
        _blocker.active = False
        sys.stdout, sys.stderr, sys.stdin = old
        sys.argv = old_argv
        builtins.input = old_input
        _restore_modules(include_path=False)
    return ns, error, state


def sandbox_run(code, stdin_text="", files_json="{}", emit=None):
    files = json.loads(files_json) if files_json else {}
    _reset_environment(files)
    if emit is None:
        chunks = []
        emit = lambda stream, s: chunks.append(s)  # noqa: E731
    _, error, state = _execute(code, stdin_text, emit, echo_input=True)
    return json.dumps({"error": error, "truncated": state["truncated"]})


# ---------------------------------------------------------------- grading harness
class TestFailure(AssertionError):
    pass


def _short(v, limit=300):
    r = repr(v)
    return r if len(r) <= limit else r[:limit] + "…"


class _Harness:
    """Helpers available to hidden test code (kept deliberately small)."""

    def __init__(self, code, stdin_text, files, decisions):
        self.code = code
        self.stdin = stdin_text
        self.files = files
        self.decisions = decisions or {}
        buf = []
        self.ns, self.error, self.state = _execute(code, stdin_text, lambda s, t: buf.append(t))
        self.output = "".join(buf)

    # -- helpers exposed to tests
    def get_function(self, name):
        if self.error and name not in self.ns:
            raise TestFailure(
                f"Your program stopped with {self.error['type']} before `{name}` was defined."
            )
        fn = self.ns.get(name)
        if fn is None:
            raise TestFailure(f"I couldn't find a function named `{name}`. Did you define it with `def {name}(...):`?")
        if not callable(fn):
            raise TestFailure(f"`{name}` exists but is not a function (it is a {type(fn).__name__}).")
        return fn

    def get_variable(self, name):
        if name not in self.ns:
            if self.error:
                raise TestFailure(f"Your program stopped with {self.error['type']} before `{name}` was created.")
            raise TestFailure(f"I couldn't find a variable named `{name}`.")
        return self.ns[name]

    def call(self, name, *args, **kwargs):
        fn = self.get_function(name)
        buf = []
        state = {"count": 0, "cap": MAX_OUTPUT_CHARS, "truncated": False, "emit": lambda s, t: buf.append(t)}
        old = sys.stdout
        sys.stdout = _CappedStream("stdout", state)
        _blocker.active = True
        try:
            return fn(*args, **kwargs)
        except TestFailure:
            raise
        except OutputLimitExceeded:
            raise TestFailure(f"`{name}` printed too much output.")
        except Exception as e:  # noqa: BLE001
            arg_text = ", ".join([_short(a, 60) for a in args] + [f"{k}={_short(v, 60)}" for k, v in kwargs.items()])
            raise TestFailure(f"Calling {name}({arg_text}) raised {type(e).__name__}: {e}")
        finally:
            _blocker.active = False
            sys.stdout = old

    def run_program(self, stdin_text=None, files=None, argv=None):
        """Run the learner's whole program again (fresh namespace) and return its output.
        `argv` simulates command-line arguments (a list of strings)."""
        if files is not None:
            _reset_environment(files)
        buf = []
        _, error, _ = _execute(self.code, self.stdin if stdin_text is None else stdin_text,
                               lambda s, t: buf.append(t), argv=argv)
        out = "".join(buf)
        if error:
            raise TestFailure(f"With that input your program stopped with {error['type']}: {error['message']}")
        return out

    def run_variant(self, new_source, stdin_text=None):
        """Run a modified copy of the learner's program (e.g. with different input values).
        Returns (namespace, output)."""
        buf = []
        ns, error, _ = _execute(new_source, self.stdin if stdin_text is None else stdin_text,
                                lambda s, t: buf.append(t))
        if error:
            raise TestFailure(f"With different starting values your program stopped with {error['type']}: {error['message']}")
        return ns, "".join(buf)

    def check(self, condition, message="That check did not pass."):
        if not condition:
            raise TestFailure(message)

    def check_equal(self, actual, expected, message=None):
        if actual != expected:
            base = f"Expected {_short(expected)} but got {_short(actual)}."
            raise TestFailure(f"{message} {base}" if message else base)

    def check_close(self, actual, expected, tol=1e-6, message=None):
        try:
            ok = abs(actual - expected) <= tol
        except TypeError:
            ok = False
        if not ok:
            base = f"Expected about {_short(expected)} but got {_short(actual)}."
            raise TestFailure(f"{message} {base}" if message else base)

    def check_output_contains(self, text, message=None, output=None):
        out = self.output if output is None else output
        if text not in out:
            base = f"Expected the output to contain {_short(text)}."
            raise TestFailure(f"{message} {base}" if message else base)

    def output_lines(self, output=None):
        out = self.output if output is None else output
        return [l.rstrip() for l in out.strip().splitlines()]

    def read_file(self, rel):
        full = _safe_join(rel)
        if not os.path.exists(full):
            raise TestFailure(f"Expected your program to create the file `{rel}`, but it doesn't exist.")
        with open(full, encoding="utf-8") as fh:
            return fh.read()


def sandbox_grade(code, stdin_text, files_json, tests_json, decisions_json="{}"):
    files = json.loads(files_json) if files_json else {}
    tests = json.loads(tests_json)
    decisions = json.loads(decisions_json) if decisions_json else {}
    _reset_environment(files)
    try:
        compile(code, MAIN_FILE, "exec")
    except SyntaxError as e:
        err = _format_exception(e)
        msg = f"Your code has a {err['type']} on line {err['line']}, so it can't run yet. Fix that first."
        return json.dumps({
            "output": "", "error": err, "truncated": False,
            "results": [{"id": t["id"], "name": t["name"], "passed": False, "message": msg} for t in tests],
        })
    h = _Harness(code, stdin_text, files, decisions)
    results = []
    for t in tests:
        env = {
            "__builtins__": builtins,
            "ns": h.ns, "output": h.output, "source": h.code, "error": h.error,
            "decisions": h.decisions,
            "get_function": h.get_function, "get_variable": h.get_variable, "call": h.call,
            "run_program": h.run_program, "run_variant": h.run_variant, "check": h.check, "check_equal": h.check_equal,
            "check_close": h.check_close, "check_output_contains": h.check_output_contains,
            "output_lines": h.output_lines, "read_file": h.read_file, "TestFailure": TestFailure,
        }
        try:
            exec(compile(t["code"], f"<test {t['id']}>", "exec"), env)
            results.append({"id": t["id"], "name": t["name"], "passed": True, "message": ""})
        except TestFailure as e:
            results.append({"id": t["id"], "name": t["name"], "passed": False, "message": str(e) or t.get("failMessage", "Not quite.")})
        except AssertionError as e:
            results.append({"id": t["id"], "name": t["name"], "passed": False, "message": str(e) or t.get("failMessage", "Not quite yet.")})
        except OutputLimitExceeded:
            results.append({"id": t["id"], "name": t["name"], "passed": False, "message": "Your program printed too much output."})
        except BaseException as e:  # noqa: BLE001
            if h.error:
                msg = f"Your program stopped with {h.error['type']}: {h.error['message']}"
            else:
                msg = t.get("failMessage") or f"The check hit {type(e).__name__}: {e}"
            results.append({"id": t["id"], "name": t["name"], "passed": False, "message": msg})
    return json.dumps({"output": h.output, "error": h.error, "truncated": h.state["truncated"], "results": results})


# ---------------------------------------------------------------- setup
def sandbox_install_practice_modules(sources_json):
    _practice_sources.clear()
    _practice_sources.update(json.loads(sources_json))


def sandbox_lockdown():
    """Hide browser-bridge modules from learner imports and take the baseline snapshot."""
    if _blocker not in sys.meta_path:
        sys.meta_path.insert(0, _blocker)
    for name in list(sys.modules):
        if name.split(".")[0] in _BLOCKED_ROOTS:
            del sys.modules[name]
    _snapshot()
