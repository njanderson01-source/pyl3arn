"use client";
import { useState } from "react";
import { CodeLab } from "./CodeLab";
import { api } from "@/lib/client/api";

const FIRST = `# Your first Python program. Press Run!
print("Hello, world!")
name = "future AI engineer"
print("Hi,", name)
`;

export function Onboarding({ firstLessonId }: { firstLessonId: string }) {
  const [step, setStep] = useState(0);
  const [ran, setRan] = useState(false);
  const finish = async (to: string) => {
    await api("/api/me/onboarded", { body: {} }).catch(() => {});
    window.location.assign(to);
  };
  return (
    <div className="page page-narrow stack">
      {step === 0 && (
        <div className="card stack">
          <h1>Welcome! 👋</h1>
          <p>You&apos;ll learn Python by <strong>doing</strong>: short explanations, then real code you run yourself, with tests that tell you instantly whether it works.</p>
          <ul>
            <li>Each lesson: explanation → example → predict → experiment → exercise → debugging drill → quick check.</li>
            <li>Stuck? Hints unlock one step at a time, and an AI tutor can guide you (it won&apos;t just hand you answers).</li>
            <li>Your mastery of each concept is tracked from what you actually do, and reviews come back at the right time.</li>
          </ul>
          <button className="btn primary" onClick={() => setStep(1)}>Write my first program</button>
        </div>
      )}
      {step === 1 && (
        <>
          <div className="card"><h2>Your first program</h2><p>Press <strong>▶ Run</strong>. Then change the text in quotes and run it again.</p></div>
          <CodeLab contextKey="lab:onboarding" starter={FIRST} autosave={false} minLines={5} showHelp={false} onRan={(r) => { if (!r.error) setRan(true); }} title="First program" />
          <button className="btn primary block" disabled={!ran} onClick={() => setStep(2)}>{ran ? "Nice! Continue" : "Run the program to continue"}</button>
        </>
      )}
      {step === 2 && (
        <div className="card stack">
          <h2>Where should you start?</h2>
          <p>New to Python? Start at the beginning. Written some code before? A 2-minute diagnostic suggests a starting lesson. It never marks anything as mastered.</p>
          <button className="btn primary block" onClick={() => finish(`/learn/${firstLessonId}`)}>I&apos;m new: start lesson 1</button>
          <button className="btn block" onClick={() => finish("/diagnostic")}>I know some Python: take the diagnostic</button>
          <button className="btn ghost block" onClick={() => finish("/dashboard")}>Skip to my dashboard</button>
        </div>
      )}
    </div>
  );
}
