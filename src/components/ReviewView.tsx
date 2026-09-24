"use client";
import { useMemo, useState } from "react";
import type { ReviewItem } from "@content/schema";
import { useApp } from "./AppProvider";
import { reviewQueue, masteryList } from "@/lib/learner/engine";
import { CodeLab } from "./CodeLab";
import { Markdown } from "./Markdown";
import { Level } from "./ui";

const REASONS: Record<string, string> = { struggled: "You found this tricky", solution: "You revealed a solution", mistake: "A recurring mistake", spaced: "Spaced review" };

export function ReviewView({ items }: { items: ReviewItem[] }) {
  const { state, catalog } = useApp();
  const [active, setActive] = useState<string | null>(null);
  const q = useMemo(() => reviewQueue(state, catalog), [state, catalog]);
  const mastery = useMemo(() => masteryList(state, catalog), [state, catalog]);
  const item = items.find((i) => i.id === active);
  const due = q.filter((x) => x.due);
  const upcoming = q.filter((x) => !x.due);
  if (item) {
    return (
      <div className="page stack">
        <button className="btn ghost small" onClick={() => setActive(null)}>← Back to review queue</button>
        <h1 style={{ margin: 0 }}>Review: {mastery.find((m) => m.conceptId === item.concept)?.title}</h1>
        <div className="card"><h3>{item.title}</h3><Markdown text={item.instructions} /></div>
        <CodeLab key={item.id} contextKey={`review:${item.id}`} starter={item.starter} stdin={item.stdin} files={item.files} argv={item.argv} tests={item.tests} itemId={item.id} concepts={item.concepts}
          hints={item.hints} solution={item.solution} title="Review exercise" instructions={item.instructions} />
      </div>
    );
  }
  return (
    <div className="page page-narrow stack">
      <h1>Review</h1>
      <section className="card">
        <h2>Due now ({due.length})</h2>
        {due.length === 0 ? <p className="muted">Nothing due. Nice work! Reviews come back after 1, 3, 7 and 14 days.</p> : (
          <div className="list">
            {due.map((x) => (
              <button key={x.conceptId} className="lesson-row" style={{ textAlign: "left", width: "100%", font: "inherit" }} onClick={() => x.itemId && setActive(x.itemId)} data-testid={`review-${x.conceptId}`}>
                <span className="lesson-status" aria-hidden>↻</span>
                <span style={{ flex: 1 }}><strong>{x.conceptTitle}</strong><br /><span className="small muted">{REASONS[x.reason] ?? x.reason}</span></span>
              </button>
            ))}
          </div>
        )}
      </section>
      {upcoming.length > 0 && (
        <section className="card">
          <h2>Coming up</h2>
          <ul className="small">{upcoming.map((x) => <li key={x.conceptId}>{x.conceptTitle}: {new Date(x.dueAt).toLocaleDateString()} ({REASONS[x.reason] ?? x.reason})</li>)}</ul>
        </section>
      )}
      <section className="card">
        <h2>Practise any concept</h2>
        <p className="muted small">Extra practice counts toward mastery. Review problems use new situations, not the lesson&apos;s own examples, so you practise applying the idea.</p>
        <div className="list">
          {items.map((it) => {
            const m = mastery.find((x) => x.conceptId === it.concept);
            return (
              <button key={it.id} className="lesson-row" style={{ textAlign: "left", width: "100%", font: "inherit" }} onClick={() => setActive(it.id)}>
                <span style={{ flex: 1 }}><strong>{m?.title ?? it.concept}</strong><br /><span className="small muted">{it.title}</span></span>
                {m && <Level level={m.level} />}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
