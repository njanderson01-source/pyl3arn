"use client";
import { useState } from "react";
import { glossaryMarkdown } from "@content/glossary";

/** Copies the whole glossary as Markdown (to paste into another chat app); falls back to opening the .md file. */
export function CopyMarkdown() {
  const [msg, setMsg] = useState<string | null>(null);
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(glossaryMarkdown());
      setMsg("Copied all terms as Markdown.");
    } catch {
      setMsg("Couldn't copy automatically. Open the Markdown file below and copy it from there.");
    }
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="small muted" style={{ margin: 0 }}>The whole list as one Markdown text, for pasting into another app.</p>
      <div className="row">
        <button type="button" className="btn ghost small" onClick={copy} data-testid="copy-markdown">Copy all as Markdown</button>
        <a href="/ai-terms.md" className="small" target="_blank" rel="noopener">Open as a Markdown file</a>
      </div>
      {msg && <p className="small" role="status" data-testid="copy-markdown-status">{msg}</p>}
    </div>
  );
}
