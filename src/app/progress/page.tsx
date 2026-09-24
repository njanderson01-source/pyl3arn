import { requirePageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { masteryMap, lessonProgressMap } from "@/lib/server/learning";
import { stages, lessons } from "@content/index";
import { Level, LEVEL_NAMES } from "@/components/ui";

export const metadata = { title: "Progress" };
export default async function Progress() {
  const user = await requirePageUser();
  const db = await getDb();
  const [mastery, lp] = await Promise.all([masteryMap(db, user.id), lessonProgressMap(db, user.id)]);
  return (
    <div className="page stack">
      <h1>Progress & mastery</h1>
      <div className="card small">
        <strong>How mastery works.</strong> It&apos;s calculated on the server from what you actually did:
        <ol>
          <li><b>Introduced</b>: you started the lesson.</li>
          <li><b>Practiced</b>: you attempted an exercise or drill.</li>
          <li><b>Developing</b>: you passed something without revealing the solution.</li>
          <li><b>Proficient</b>: 2+ different items passed with ≤1 hint, the lesson check passed, and most recent attempts pass.</li>
          <li><b>Mastered</b>: 3+ clean passes, a review passed at least a day later, and hint-free passes in two kinds of practice.</li>
        </ol>
        Revealing a solution or failing several times in a row marks a concept for review.
      </div>
      {stages.map((s) => (
        <section key={s.id} className="card">
          <h2>{s.title}</h2>
          <table className="table">
            <thead><tr><th>Concept</th><th>Level</th><th className="small">Evidence</th></tr></thead>
            <tbody>
              {mastery.filter((m) => m.stage === s.id).map((m) => {
                const ev = m.evidence as { attempts?: number; cleanItems?: number; checkPassed?: boolean; reasons?: string[] };
                return (
                  <tr key={m.conceptId}>
                    <td>{m.title}</td>
                    <td><Level level={m.level} needsReview={m.needsReview} /></td>
                    <td className="small muted">
                      {ev.attempts ? `${ev.attempts} attempts · ${ev.cleanItems ?? 0} clean items${ev.checkPassed ? " · check passed" : ""}` : "—"}
                      {ev.reasons?.length ? <div>Next: {ev.reasons[0]}</div> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="small muted">Lessons: {lessons.filter((l) => l.stage === s.id).map((l) => `${l.title}${lp[l.id]?.status === "completed" ? " ✓" : ""}`).join(" · ")}</p>
        </section>
      ))}
      <p className="small muted">Levels: {LEVEL_NAMES.join(" → ")}</p>
    </div>
  );
}
