"use client";
import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/client/api";

interface Q { id: string; prompt: string; code?: string; choices: string[] }
interface Result { score: number; total: number; recommendedLesson: string; results: { id: string; correct: boolean; answer: number; explanation: string }[] }

export function Diagnostic({ questions, lessonTitles }: { questions: Q[]; lessonTitles: Record<string, string> }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr(null);
    try { setRes(await api<Result>("/api/diagnostic", { body: { answers } })); window.scrollTo({ top: 0 }); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Couldn't submit."); }
    finally { setBusy(false); }
  };
  return (
    <div className="page page-narrow stack">
      <h1>Quick diagnostic</h1>
      {!res && <p className="muted">Answer what you can; &quot;I don&apos;t know&quot; is a fine answer. This only suggests where to start.</p>}
      {res && (
        <div className="card" role="status">
          <h2>{res.score} / {res.total} correct</h2>
          <p>We suggest starting at <strong>{lessonTitles[res.recommendedLesson]}</strong>. Earlier lessons stay open if you want a refresher.</p>
          <Link className="btn primary" href={`/learn/${res.recommendedLesson}`}>Start there</Link>{" "}
          <Link className="btn ghost" href="/dashboard">Dashboard</Link>
        </div>
      )}
      {questions.map((q, qi) => {
        const r = res?.results.find((x) => x.id === q.id);
        return (
          <fieldset key={q.id} className="card">
            <legend className="sr-only">Question {qi + 1}</legend>
            <p><strong>{qi + 1}.</strong> {q.prompt}</p>
            {q.code && <pre className="md-code"><code>{q.code}</code></pre>}
            <div className="choices">
              {[...q.choices, "I don't know"].map((c, i) => {
                const idx = i === q.choices.length ? -1 : i;
                const cls = r ? (idx === r.answer ? "correct" : answers[q.id] === idx ? "wrong" : "") : answers[q.id] === idx ? "selected" : "";
                return <button key={i} type="button" className={`choice ${cls}`} aria-pressed={answers[q.id] === idx} disabled={!!res} onClick={() => setAnswers((a) => ({ ...a, [q.id]: idx }))}>{c}</button>;
              })}
            </div>
            {r && <p className="small muted">{r.explanation}</p>}
          </fieldset>
        );
      })}
      {!res && <button className="btn primary block" disabled={busy} onClick={submit}>{busy ? "Checking…" : "See my starting point"}</button>}
      {err && <p className="error-text" role="alert">{err}</p>}
    </div>
  );
}
