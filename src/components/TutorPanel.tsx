"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { Markdown } from "./Markdown";
import { useApp } from "./AppProvider";

type Status = { state: "ready"; remainingToday: number; dailyLimit: number } | { state: "limit"; dailyLimit: number; message: string } | { state: "unavailable"; reason: string; message: string };
interface Msg { id: string; role: "user" | "assistant"; content: string }

export interface TutorSnapshot { code?: string; output?: string; error?: string }

const ACTIONS: { mode: string; label: string; needsError?: boolean }[] = [
  { mode: "hint", label: "Give me a hint" },
  { mode: "explain", label: "Explain the concept" },
  { mode: "review", label: "Review my code" },
  { mode: "traceback", label: "Explain my error", needsError: true },
  { mode: "why", label: "Why does it do this?" },
];

export function TutorPanel({ contextKey, itemId, lessonId, snapshot }: { contextKey: string; itemId?: string; lessonId?: string; snapshot: () => TutorSnapshot }) {
  const { settings } = useApp();
  const [status, setStatus] = useState<Status | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ status: Status; messages: Msg[] }>(`/api/tutor?contextKey=${encodeURIComponent(contextKey)}`);
      setStatus(r.status); setMessages(r.messages); setErr(null);
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Couldn't reach the tutor."); }
  }, [contextKey]);
  useEffect(() => { if (settings.tutorEnabled) void load(); }, [load, settings.tutorEnabled]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, busy]);

  if (!settings.tutorEnabled) return <div className="panel-pad muted">The AI Tutor is turned off in Settings.</div>;

  const ask = async (mode: string, message = "") => {
    setBusy(true); setErr(null);
    const snap = snapshot();
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", content: message || ACTIONS.find((a) => a.mode === mode)?.label || message }]);
    try {
      const r = await api<{ ok: boolean; reply?: string; status: Status; messages?: Msg[] }>("/api/tutor", {
        body: { contextKey, mode, message, itemId, lessonId, code: snap.code, output: snap.output?.slice(-8000), error: snap.error },
        timeoutMs: 45_000,
      });
      setStatus(r.status);
      if (r.ok && r.messages) { setMessages(r.messages); setText(""); }
      else setMessages((m) => m.slice(0, -1));
    } catch (e) {
      setMessages((m) => m.slice(0, -1));
      setErr(e instanceof ApiError ? e.message : "The tutor couldn't answer.");
    } finally { setBusy(false); }
  };

  const hasError = !!snapshot().error;
  const ready = status?.state === "ready";
  return (
    <div className="tutor panel-pad">
      <div className="tutor-head">
        <strong>AI Tutor</strong>
        {status?.state === "ready" && <span className="muted small">{status.remainingToday} of {status.dailyLimit} messages left today</span>}
      </div>
      {status && status.state !== "ready" && (
        <div className={`notice ${status.state === "limit" ? "notice-warn" : "notice-info"}`} role="status" data-testid="tutor-status">
          <strong>{status.state === "limit" ? "Daily tutor limit reached" : "AI Tutor unavailable"}</strong>
          <p>{status.message}</p>
        </div>
      )}
      <div className="tutor-msgs" aria-live="polite">
        {messages.length === 0 && ready && <p className="muted small">Ask about this exercise. The tutor sees your code, output and progress, and will guide you rather than hand you the answer.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`msg msg-${m.role}`}>{m.role === "assistant" ? <Markdown text={m.content} /> : <p>{m.content}</p>}</div>
        ))}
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
    </div>
  );
}
