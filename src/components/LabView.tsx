"use client";
import { CodeLab } from "./CodeLab";

const STARTER = `# Code Lab: your scratchpad. Anything goes.
# Tip: the practice API and mock AI work here too:
#   import requests; print(requests.get("https://api.practice.dev/users/1").json())

def greet(name):
    return f"Hello, {name}!"

print(greet("world"))
`;

export function LabView() {
  return (
    <div className="page stack">
      <div className="row spread"><h1 style={{ margin: 0 }}>Code Lab</h1><span className="small muted">Autosaved in this browser</span></div>
      <CodeLab contextKey="lab:scratch" starter={STARTER} showHelp title="Code Lab" minLines={14} />
      <p className="small muted">Programs stop automatically after 10 seconds. Use the Input box for <code>input()</code>. Files you create exist only during one run. Scripts that read <code>sys.argv</code> get the arguments from the Arguments box.</p>
    </div>
  );
}
