import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { dashboard } from "@/lib/server/learning";
import { Level, relTime } from "@/components/ui";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requirePageUser();
  if (!user.onboarded) redirect("/onboarding");
  const d = await dashboard(await getDb(), user.id);
  const href = d.next.type === "lesson" ? `/learn/${d.next.id}` : d.next.type === "project" ? `/projects/${d.next.id}` : "/review";
  return (
    <div className="page stack">
      <section className="hero" data-testid="next-step">
        <p className="small" style={{ margin: 0, opacity: .9 }}>Hi {user.displayName}{d.streakDays ? ` · 🔥 ${d.streakDays}-day streak` : ""}</p>
        <h1 style={{ margin: "6px 0" }}>Next: {d.next.title}</h1>
        <p style={{ marginTop: 0 }}>{d.next.reason}</p>
        <Link className="btn" href={href}>Continue →</Link>
      </section>
      {user.isGuest && (
        <div className="notice notice-info"><strong>You&apos;re learning as a guest.</strong> <Link href="/settings#account">Add a username and password</Link> to keep your progress and log in from other devices.</div>
      )}
      <section className="grid grid-3">
        <div className="card"><div className="stat">{d.stats.lessonsCompleted}/{d.stats.totalLessons}</div><div className="muted small">lessons completed</div><div className="progress" aria-hidden><div style={{ width: `${(100 * d.stats.lessonsCompleted) / d.stats.totalLessons}%` }} /></div></div>
        <div className="card"><div className="stat">{d.stats.conceptsProficient}/{d.stats.totalConcepts}</div><div className="muted small">concepts proficient or mastered</div></div>
        <div className="card"><div className="stat">{d.dueReviews}</div><div className="muted small">reviews due · <Link href="/review">open queue</Link></div></div>
      </section>
      <section className="grid grid-2">
        <div className="card">
          <h2>Focus areas</h2>
          {d.weaknesses.length === 0 && d.mistakes.length === 0 ? <p className="muted">No weak spots detected yet. Keep practising!</p> : (
            <ul>
              {d.weaknesses.map((w) => <li key={w.conceptId}><strong>{w.title}</strong>: needs review</li>)}
              {d.mistakes.slice(0, 3).map((m, i) => <li key={i}><code>{m.errorType}</code> ×{m.count}{m.conceptTitle ? ` in ${m.conceptTitle}` : ""}</li>)}
            </ul>
          )}
          <Link href="/gym" className="btn small">Debugging gym</Link>
        </div>
        <div className="card">
          <h2>Recent activity</h2>
          {d.activity.length === 0 ? <p className="muted">Nothing yet. Your first lesson is waiting.</p> : (
            <ul className="small">{d.activity.slice(0, 6).map((a, i) => <li key={i}>{a.summary} <span className="muted">· {relTime(a.at)}</span></li>)}</ul>
          )}
        </div>
      </section>
      <section className="card">
        <div className="row spread"><h2 style={{ margin: 0 }}>Mastery</h2><Link href="/progress" className="small">Details →</Link></div>
        {d.stages.map((s) => (
          <div key={s.id} style={{ marginTop: 12 }}>
            <h3 className="small muted" style={{ marginBottom: 6 }}>{s.title}</h3>
            <div className="levels">{s.concepts.map((c) => <Level key={c.id} level={c.level} needsReview={c.needsReview} title={c.title} />)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
