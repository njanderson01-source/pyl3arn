"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { Markdown } from "./Markdown";

interface HintState { level: number; hints: string[]; solution: { code: string; explanation: string } | null; canRevealSolution: boolean; attempts: number }
const LABELS = ["Hint 1: the idea", "Hint 2: more specific", "Hint 3: the approach"];

export function HintsPanel({ itemId, attemptsKnown, onUseSolution }: { itemId: string; attemptsKnown: number; onUseSolution?: (code: string) => void }) {
  const [st, setSt] = useState<HintState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(async () => {
    try { setSt(await api<HintState>(`/api/hints?itemId=${encodeURIComponent(itemId)}`)); setErr(null); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Couldn't load hints."); }
  }, [itemId]);
  useEffect(() => { void load(); }, [load, attemptsKnown]);

  const unlock = async (level: number) => {
    setBusy(true);
    try { setSt(await api<HintState>("/api/hints", { body: { itemId, level } })); setErr(null); setConfirm(false); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Couldn't unlock the hint."); }
    finally { setBusy(false); }
  };

  if (!st) return <div className="panel-pad muted">{err ?? "Loading hints…"}</div>;
  return (
    <div className="hints panel-pad" aria-live="polite">
      <p className="muted small">Hints unlock one at a time. Using fewer hints counts more toward mastery, but getting unstuck matters most.</p>
      <ol className="hint-list">
        {st.hints.map((h, i) => <li key={i} className="hint"><strong>{LABELS[i]}</strong><Markdown text={h} /></li>)}
      </ol>
      {st.level < 3 && <button className="btn" disabled={busy} onClick={() => unlock(st.level + 1)}>{busy ? "Unlocking…" : `Show ${LABELS[st.level]}`}</button>}
      {st.level === 3 && !st.solution && (
        <div className="solution-gate">
          {!st.canRevealSolution ? <p className="muted small">Run the tests at least once to unlock the solution.</p>
            : confirm ? (
              <div className="confirm">
                <p>Revealing the solution schedules this concept for review and won&apos;t count as an independent pass. Sure?</p>
                <button className="btn danger" disabled={busy} onClick={() => unlock(4)}>Yes, show the solution</button>{" "}
                <button className="btn ghost" onClick={() => setConfirm(false)}>Keep trying</button>
              </div>
            ) : <button className="btn ghost" onClick={() => setConfirm(true)}>Reveal solution</button>}
        </div>
      )}
      {st.solution && (
        <div className="solution">
          <h4>Solution</h4>
          <pre className="md-code"><code>{st.solution.code}</code></pre>
          <Markdown text={st.solution.explanation} />
          {onUseSolution && <button className="btn ghost small" onClick={() => onUseSolution(st.solution!.code)}>Copy into editor</button>}
          <p className="muted small">Tip: close it, then re-type the solution from memory. That&apos;s what makes it stick.</p>
        </div>
      )}
      {err && <p className="error-text" role="alert">{err}</p>}
    </div>
  );
}
