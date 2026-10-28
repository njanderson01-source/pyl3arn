"use client";
import { useRef, useState } from "react";
import { useApp } from "./AppProvider";
import { buildGrokPrompt, grokLink, redactSecrets, type GrokSnapshot, type GrokTask } from "@/lib/grokPrompt";
import { getTutorToken } from "@/lib/tutorToken";

/**
 * Hands the current tutoring context to Grok (grok.com, the learner's own account). Works without the tutor
 * access code and when the in-app tutor is unavailable. Copies the prompt; if the Clipboard API fails (common
 * on some Android browsers) it shows the prompt in a read-only box with "Select all".
 */
export function AskGrok({ itemId, lessonId, task, snapshot, recommended = false, prompt: customPrompt, blurb }: {
  itemId?: string; lessonId?: string; task?: GrokTask; snapshot?: () => GrokSnapshot; recommended?: boolean;
  /** Builds a non-lesson prompt instead (e.g. an AI Terms card). Called with compact=true for the shorter URL version. */
  prompt?: (compact: boolean) => string;
  /** Replaces the one-line explanation next to the button. */
  blurb?: string;
}) {
  const { state, catalog } = useApp();
  const [prompt, setPrompt] = useState<string | null>(null);
  const [copied, setCopied] = useState<"yes" | "no" | "manual" | null>(null);
  const [prefilled, setPrefilled] = useState(false);
  const [showBox, setShowBox] = useState(false);
  const [offline, setOffline] = useState(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  const go = () => {
    const token = getTutorToken();
    let rawFull: string, rawCompact: string;
    if (customPrompt) { rawFull = customPrompt(false); rawCompact = customPrompt(true); }
    else {
      const args = { state, catalog, itemId, lessonId, task, snap: snapshot?.() ?? {} };
      rawFull = buildGrokPrompt(args); rawCompact = buildGrokPrompt({ ...args, compact: true });
    }
    const full = redactSecrets(rawFull, [token]);
    const compact = redactSecrets(rawCompact, [token]);
    const link = grokLink(full, compact);
    // Open synchronously inside the tap so popup blockers allow it.
    // Offline: grok.com can't load, so only copy the prompt and say so.
    const off = typeof navigator !== "undefined" && navigator.onLine === false;
    setOffline(off);
    if (!off) window.open(link.url, "_blank", "noopener,noreferrer");
    setPrompt(full); setPrefilled(link.prefilled); setCopied(null); setShowBox(false);
    const fail = () => { setCopied("no"); setShowBox(true); };
    try {
      if (!navigator.clipboard?.writeText) { fail(); return; }
      navigator.clipboard.writeText(full).then(() => setCopied("yes"), fail);
    } catch { fail(); }
  };

  const selectAll = () => {
    const el = boxRef.current;
    if (!el) return;
    el.focus(); el.select(); el.setSelectionRange(0, el.value.length);
    try { if (document.execCommand("copy")) setCopied("manual"); } catch { /* manual copy */ }
  };

  return (
    <div className={`askgrok ${recommended ? "askgrok-rec" : ""}`} data-testid="ask-grok">
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <button type="button" className={`btn ${recommended ? "" : "btn-ghost"} btn-sm`} onClick={go} data-testid="ask-grok-btn">Ask Grok ↗</button>
        <span className="small muted">{blurb ?? (recommended ? "Recommended: continue with Grok. Your code, error and lesson go into a ready-made tutoring prompt." : "Copies a tutoring prompt with your code, error and lesson, then opens grok.com.")}</span>
      </div>
      {prompt && (
        <div className="stack" style={{ marginTop: 8 }} data-testid="ask-grok-result">
          <p className="small" role="status" data-testid="ask-grok-status">
            {offline && <span data-testid="ask-grok-offline">You&apos;re offline, so Grok can&apos;t open right now. {copied === "yes" ? "The prompt is copied; paste it into grok.com when you're back online." : ""} </span>}
            {copied === "yes" && !offline && (prefilled ? "Prompt copied, and Grok opened with it filled in. Check it, then press Send there." : "Prompt copied. Paste it into Grok (it opened in a new tab).")}
            {copied === "no" && "Couldn't copy automatically. Tap “Select all”, copy, then paste it into Grok."}
            {copied === "manual" && "Copied. Paste it into Grok."}
            {copied === null && "Preparing…"}
          </p>
          {showBox && (
            <>
              <label className="sr-only" htmlFor="ask-grok-text">Tutoring prompt for Grok</label>
              <textarea id="ask-grok-text" ref={boxRef} readOnly value={prompt} rows={8} className="askgrok-text" data-testid="ask-grok-text" onFocus={(e) => e.currentTarget.select()} />
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={selectAll} data-testid="ask-grok-select">Select all</button>
                <a className="btn btn-ghost btn-sm" href="https://grok.com/" target="_blank" rel="noopener noreferrer">Open grok.com</a>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
