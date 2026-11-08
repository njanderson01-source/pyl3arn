"use client";
import { useState } from "react";
import { Markdown } from "./Markdown";
import { useApp } from "./AppProvider";
import { attemptCount, canUnlock, hintLevel, unlockHint, EngineError } from "@/lib/learner/engine";

const LABELS = ["Hint 1: the idea", "Hint 2: more specific", "Hint 3: the approach"];

/** Progressive hints: one at a time; the solution only after all three hints, one attempt, and a confirmation. */
export function HintsPanel({ itemId, hints, solution, onUseSolution }: { itemId: string; hints: [string, string, string]; solution: { code: string; explanation: string }; onUseSolution?: (code: string) => void }) {
  const { state, repo, catalog } = useApp();
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const level = hintLevel(state, itemId);
  const canReveal = level >= 3 && canUnlock(state, itemId, 4).ok;

  const unlock = (lv: number) => {
    try { repo.mutate((d) => unlockHint(d, catalog, itemId, lv)); setErr(null); setConfirm(false); }
    catch (e) { setErr(e instanceof EngineError ? e.message : "Couldn't unlock the hint."); }
  };

  return (
    <div className="hints panel-pad" aria-live="polite" data-testid="hints-panel">
      <p className="muted small">Hints unlock one at a time. Using fewer hints counts more toward mastery, but getting unstuck matters most.</p>
      <ol className="hint-list">
        {hints.slice(0, Math.min(level, 3)).map((h, i) => <li key={i} className="hint"><strong>{LABELS[i]}</strong><Markdown text={h} /></li>)}
      </ol>
      {level < 3 && <button className="btn" onClick={() => unlock(level + 1)}>{`Show ${LABELS[level]}`}</button>}
      {level === 3 && (
        <div className="solution-gate">
          {!canReveal ? <p className="muted small">Run the tests at least once to unlock the solution ({attemptCount(state, itemId)} attempts so far).</p>
            : confirm ? (
              <div className="confirm">
                <p>Revealing the solution schedules this concept for review and won&apos;t count as an independent pass. Sure?</p>
                <button className="btn danger" onClick={() => unlock(4)}>Yes, show the solution</button>{" "}
                <button className="btn ghost" onClick={() => setConfirm(false)}>Keep trying</button>
              </div>
            ) : <button className="btn ghost" onClick={() => setConfirm(true)}>Reveal solution</button>}
        </div>
      )}
      {level >= 4 && (
        <div className="solution" data-testid="solution">
          <h4>Solution</h4>
          <pre className="md-code"><code>{solution.code}</code></pre>
          <Markdown text={solution.explanation} />
          {onUseSolution && <button className="btn ghost small" onClick={() => onUseSolution(solution.code)}>Copy into editor</button>}
          <p className="muted small">Tip: close it, then re-type the solution from memory. That&apos;s what makes it stick.</p>
        </div>
      )}
      {err && <p className="error-text" role="alert">{err}</p>}
    </div>
  );
}
