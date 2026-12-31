"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Markdown } from "./Markdown";
import { useApp } from "./AppProvider";
import { appendTutor, tutorLearnerContext } from "@/lib/learner/engine";
import { AskGrok } from "./AskGrok";
import type { GrokTask } from "@/lib/grokPrompt";
import { clearTutorToken, getTutorToken, onTutorTokenChange, setTutorToken } from "@/lib/tutorToken";

type Status = { state: "ready"; remainingToday: number; dailyLimit: number; poweredBy?: "grok" } | { state: "limit"; dailyLimit: number; message: string; poweredBy?: "grok" } | { state: "unavailable"; reason: string; message: string; poweredBy?: "grok" } | { state: "locked"; message: string; poweredBy?: "grok" };

export interface TutorSnapshot { code?: string; output?: string; error?: string }

const ACTIONS: { mode: string; label: string; needsError?: boolean }[] = [
  { mode: "hint", label: "Give me a hint" },
  { mode: "explain", label: "Explain the concept" },
  { mode: "predict", label: "Quiz me (predict)" },
  { mode: "review", label: "Review my code" },
  { mode: "traceback", label: "Explain my error", needsError: true },
  { mode: "why", label: "Why does it do this?" },
];

const OFFLINE_MSG = "You're offline. The AI tutor needs an internet connection; lessons, the editor, exercises and your progress all keep working offline.";

async function postJson<T>(url: string, body?: unknown, timeoutMs = 45_000): Promise<{ status: number; data: T | null }> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getTutorToken();
  if (token && url === "/api/tutor") headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
}

export function TutorPanel({ contextKey, itemId, lessonId, snapshot, task }: { contextKey: string; itemId?: string; lessonId?: string; snapshot: () => TutorSnapshot; task?: GrokTask }) {
  const { settings, state, repo, catalog } = useApp();
  const [status, setStatus] = useState<Status | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messages = state.tutor[contextKey] ?? [];

  const load = useCallback(async () => {
    try {
      const r = await postJson<{ status: Status }>("/api/tutor", undefined, 15_000);
      if (r.data?.status) { setStatus(r.data.status); setErr(null); } else setErr("Couldn't reach the tutor.");
    } catch { setErr(navigator.onLine ? "Couldn't reach the tutor. Check your connection." : OFFLINE_MSG); }
  }, []);
  useEffect(() => { if (settings.tutorEnabled) void load(); }, [load, settings.tutorEnabled]);
  useEffect(() => onTutorTokenChange(() => { void load(); }), [load]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length, busy]);

  const grok = (recommended: boolean) => <AskGrok itemId={itemId} lessonId={lessonId} task={task} snapshot={snapshot} recommended={recommended} />;
  if (!settings.tutorEnabled) return <div className="panel-pad"><p className="muted">The AI Tutor is turned off in Settings.</p>{grok(true)}</div>;

  const ask = async (mode: string, message = "") => {
    setBusy(true); setErr(null);
    const snap = snapshot();
    const label = message || ACTIONS.find((a) => a.mode === mode)?.label || message;
    setPending(label);
    const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    try {
      const r = await postJson<{ ok: boolean; reply?: string; status?: Status; error?: string }>("/api/tutor", {
        contextKey, mode, message, itemId, lessonId,
        code: snap.code?.slice(0, 20_000), output: snap.output?.slice(-8000), error: snap.error?.slice(-8000),
        history, learner: tutorLearnerContext(state, catalog, itemId, lessonId),
      });
      if (r.status === 401) clearTutorToken();
      if (r.data?.status) setStatus(r.data.status);
      if (r.data?.ok && r.data.reply) {
        const reply = r.data.reply;
        repo.mutate((s) => appendTutor(s, contextKey, [{ role: "user", content: label }, { role: "assistant", content: reply }]));
        setText("");
      } else if (!r.data?.status) {
        setErr(r.data?.error ?? "The tutor couldn't answer.");
      }
    } catch {
      setErr(navigator.onLine ? "The tutor couldn't answer (network problem or timeout). Please try again." : OFFLINE_MSG);
    } finally { setBusy(false); setPending(null); }
  };

  const hasError = !!snapshot().error;
  const ready = status?.state === "ready";
  return (
    <div className="tutor panel-pad" data-testid="tutor-panel">
      <div className="tutor-head">
        <div>
          <strong>AI Tutor</strong>
          {status?.poweredBy === "grok" && <div className="muted small" data-testid="tutor-powered-by">Powered by Grok (xAI)</div>}
        </div>
        {status?.state === "ready" && <span className="muted small">{status.remainingToday} of {status.dailyLimit} messages left today</span>}
      </div>
      {status?.state === "locked" && <AccessCodeForm message={status.message} />}
      {status && status.state !== "ready" && status.state !== "locked" && (
        <div className={`notice ${status.state === "limit" ? "notice-warn" : "notice-info"}`} role="status" data-testid="tutor-status">
          <strong>{status.state === "limit" ? "Daily tutor limit reached" : "AI Tutor unavailable"}</strong>
          <p>{status.message}</p>
          {status.state === "unavailable" && <button className="btn btn-ghost btn-sm" onClick={() => void load()}>Check again</button>}
          {grok(true)}
        </div>
      )}
      <div className="tutor-msgs" aria-live="polite">
        {messages.length === 0 && ready && !pending && <p className="muted small">Ask about this exercise. The tutor sees your code, output and progress, and will guide you rather than hand you the answer. Conversations are saved only on this device.</p>}
        {messages.map((m, i) => (
          <div key={`${m.at}-${i}`} className={`msg msg-${m.role}`} data-testid={m.role === "assistant" ? "tutor-reply" : undefined}>{m.role === "assistant" ? <Markdown text={m.content} /> : <p>{m.content}</p>}</div>
        ))}
        {pending && <div className="msg msg-user"><p>{pending}</p></div>}
        {busy && <div className="msg msg-assistant muted">Thinking…</div>}
        <div ref={endRef} />
      </div>
      {ready && (
        <>
          <div className="chips">
            {ACTIONS.filter((a) => !a.needsError || hasError).map((a) => (
              <button key={a.mode} className="chip" disabled={busy} onClick={() => ask(a.mode)}>{a.label}</button>
            ))}
          </div>
          <form className="tutor-form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void ask("free", text.trim()); }}>
            <label className="sr-only" htmlFor={`tutor-${contextKey}`}>Ask the tutor</label>
            <textarea id={`tutor-${contextKey}`} value={text} maxLength={2000} rows={2} placeholder="Ask a question…" onChange={(e) => setText(e.target.value)} />
            <button className="btn" disabled={busy || !text.trim()}>Send</button>
          </form>
        </>
      )}
      {err && <p className="error-text" role="alert">{err}</p>}
      {err && !status && <button className="btn btn-ghost btn-sm" data-testid="tutor-retry" onClick={() => void load()}>Try again</button>}
      {(!status || status.state === "ready" || status.state === "locked") && grok(false)}
    </div>
  );
}

/** One-time per device: exchanges the private access code for a signed token. The code itself isn't kept. */
function AccessCodeForm({ message }: { message: string }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await postJson<{ ok: boolean; token?: string; error?: string }>("/api/tutor/access", { code }, 15_000);
      if (r.data?.ok && r.data.token) { setCode(""); setTutorToken(r.data.token); return; }
      setErr(r.data?.error ?? "That access code isn't valid.");
    } catch { setErr(navigator.onLine ? "Couldn't reach the server. Check your connection." : OFFLINE_MSG); }
    finally { setBusy(false); }
  };
  return (
    <div className="notice notice-info" data-testid="tutor-access">
      <strong>Enter tutor access code</strong>
      <p>{message}</p>
      <form className="tutor-form" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void submit(); }}>
        <label className="sr-only" htmlFor="tutor-access-code">Tutor access code</label>
        <input id="tutor-access-code" data-testid="tutor-access-code" type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={200} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code" />
        <button className="btn" disabled={busy || !code.trim()} data-testid="tutor-access-submit">{busy ? "Checking…" : "Unlock"}</button>
      </form>
      {err && <p className="error-text" role="alert" data-testid="tutor-access-error">{err}</p>}
    </div>
  );
}
