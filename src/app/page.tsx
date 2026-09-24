import Link from "next/link";
import { redirect } from "next/navigation";
import { pageUser } from "@/lib/server/page";
import { GuestButton } from "@/components/AuthForms";

export default async function Landing() {
  if (await pageUser()) redirect("/dashboard");
  return (
    <div className="page page-narrow">
      <section className="landing-hero">
        <h1>🐍 Python for AI</h1>
        <p className="muted">Learn real Python by writing and running code on your phone or laptop, from your first <code>print()</code> to parsing model output and evaluating AI results.</p>
        <div className="stack">
          <GuestButton className="btn primary block" />
          <div className="row" style={{ justifyContent: "center" }}>
            <Link className="btn" href="/signup">Create account</Link>
            <Link className="btn ghost" href="/login">Log in</Link>
          </div>
        </div>
      </section>
      <section className="features">
        <div className="card"><h3>Real Python, in your browser</h3><p className="muted small">Code runs in a sandbox on your device. No installs, no setup.</p></div>
        <div className="card"><h3>Practice that adapts</h3><p className="muted small">Exercises with instant tests, progressive hints, debugging drills and spaced review.</p></div>
        <div className="card"><h3>Build AI-ready skills</h3><p className="muted small">APIs, JSON, files, prompt templates, parsing messy model output and evaluation, plus 7 projects.</p></div>
      </section>
      <p className="small muted" style={{ textAlign: "center", marginTop: 24 }}>Free to use. Guest progress is saved on our server; add a username and password any time to keep it.</p>
    </div>
  );
}
