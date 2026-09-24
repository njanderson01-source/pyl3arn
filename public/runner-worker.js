// Python runner: a dedicated module Web Worker that hosts Pyodide (CPython compiled to WebAssembly).
// Learner code never runs on the main thread or the server. Stop/timeout = the page terminates this worker.
//
// Network isolation (defence in depth):
//  1. This worker's own Content-Security-Policy (sent by proxy.ts) only allows connections to /pyodide/ and /py/.
//  2. After start-up, every network-capable API is deleted from the worker global scope.
//  3. Python-side, js/pyodide bridge modules are blocked from import.
// Workers have no access to document.cookie, and the session cookie is httpOnly anyway.

const params = new URL(self.location.href).searchParams;
const VERSION = /^[0-9.]+$/.test(params.get("v") || "") ? params.get("v") : null;
const REV = /^[0-9]{1,4}$/.test(params.get("r") || "") ? params.get("r") : "0";

let py = null;
const post = (msg) => self.postMessage(msg);

function lockDown() {
  const names = [
    "fetch", "XMLHttpRequest", "WebSocket", "WebSocketStream", "EventSource", "importScripts", "Worker", "SharedWorker",
    "BroadcastChannel", "WebTransport", "RTCPeerConnection", "indexedDB", "caches", "Request", "Response",
    "navigator.sendBeacon",
  ];
  for (const n of names) {
    try {
      if (n.includes(".")) { const [o, p] = n.split("."); if (self[o]) self[o][p] = undefined; continue; }
      const proto = Object.getPrototypeOf(self);
      try { delete self[n]; } catch {}
      for (let p = proto; p; p = Object.getPrototypeOf(p)) { try { delete p[n]; } catch {} }
      try { Object.defineProperty(self, n, { value: undefined, configurable: false, writable: false }); } catch {}
    } catch {}
  }
}

async function init() {
  if (!VERSION) throw new Error("Missing runtime version");
  const base = `/pyodide/${VERSION}/`;
  const { loadPyodide } = await import(`${base}pyodide.mjs`);
  py = await loadPyodide({ indexURL: base, fullStdLib: false, stdout: () => {}, stderr: () => {} });
  const [sandbox, requests, mockAi] = await Promise.all(["sandbox", "requests", "mock_ai"].map(async (n) => {
    const r = await fetch(`/py/${n}.py?v=${VERSION}&r=${REV}`, { credentials: "omit" });
    if (!r.ok) throw new Error(`Could not load ${n}.py`);
    return r.text();
  }));
  lockDown();
  py.runPython(sandbox);
  py.globals.get("sandbox_install_practice_modules")(JSON.stringify({ requests, mock_ai: mockAi }));
  py.globals.get("sandbox_lockdown")();
}

function makeEmitter(id) {
  let buf = "", last = performance.now();
  const flush = () => { if (buf) { post({ type: "out", id, text: buf }); buf = ""; } last = performance.now(); };
  const emit = (_stream, s) => {
    buf += s;
    if (buf.length > 4096 || performance.now() - last > 50) flush();
  };
  return { emit, flush };
}

const ready = init().then(
  () => post({ type: "ready" }),
  (e) => post({ type: "init-error", message: String(e && e.message || e) }),
);

self.onmessage = async (ev) => {
  await ready;
  const m = ev.data || {};
  if (!py) return post({ type: "done", id: m.id, error: { type: "RuntimeUnavailable", message: "Python failed to load.", line: null, traceback: "" }, truncated: false });
  try {
    if (m.type === "run") {
      const { emit, flush } = makeEmitter(m.id);
      py.globals.get("sandbox_set_argv")(JSON.stringify(m.argv || []));
      const fn = py.globals.get("sandbox_run");
      const res = JSON.parse(fn(String(m.code), String(m.stdin || ""), JSON.stringify(m.files || {}), emit));
      fn.destroy();
      flush();
      post({ type: "done", id: m.id, ...res });
    } else if (m.type === "grade") {
      py.globals.get("sandbox_set_argv")(JSON.stringify(m.argv || []));
      const fn = py.globals.get("sandbox_grade");
      const res = JSON.parse(fn(String(m.code), String(m.stdin || ""), JSON.stringify(m.files || {}), JSON.stringify(m.tests || []), JSON.stringify(m.decisions || {})));
      fn.destroy();
      post({ type: "graded", id: m.id, result: res });
    } else if (m.type === "probe") {
      // Used by security tests: reports which network APIs remain reachable.
      post({ type: "probe", id: m.id, fetch: typeof self.fetch, xhr: typeof self.XMLHttpRequest, ws: typeof self.WebSocket, importScripts: typeof self.importScripts, cookie: typeof self.document });
    }
  } catch (e) {
    post({ type: m.type === "grade" ? "graded" : "done", id: m.id, error: { type: "InternalError", message: String(e && e.message || e), line: null, traceback: "" }, truncated: false, result: null });
  }
};
