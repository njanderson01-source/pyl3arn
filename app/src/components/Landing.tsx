"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "./AppProvider";

export function Landing() {
  const { state } = useApp();
  const router = useRouter();
  useEffect(() => { if (state.onboarded) router.replace("/dashboard"); }, [state.onboarded, router]);
  if (state.onboarded) return <div className="page"><p className="muted" role="status">Opening your dashboard…</p></div>;
  return (
    <div className="page page-narrow">
      <section className="landing-hero">
        <Image className="landing-logo" src="/brand/logo-mark.png" alt="" width={88} height={88} priority />
        <h1>PYL3ARN</h1>
        <p className="muted">Learn real Python by writing and running code on your phone or laptop, from your first <code>print()</code> to parsing model output and evaluating AI results.</p>
        <Link className="btn primary block" href="/onboarding" data-testid="start">Start learning</Link>
        <p className="small muted" style={{ marginTop: 10 }}>Already have a backup file? <Link href="/settings#backup">Restore it in Settings</Link>.</p>
      </section>
      <section className="features">
        <div className="card"><h3>Real Python, in your browser</h3><p className="muted small">Code runs in a sandbox on your device. No installs, no setup, no account.</p></div>
        <div className="card"><h3>Practice that adapts</h3><p className="muted small">Exercises with instant tests, progressive hints, debugging drills and spaced review.</p></div>
        <div className="card"><h3>Build AI-ready skills</h3><p className="muted small">APIs, JSON, files, command-line scripts, prompt templates, parsing model output and evaluation, plus 7 projects.</p></div>
      </section>
      <p className="small muted" style={{ textAlign: "center", marginTop: 24 }}>Free. Your progress is saved in this browser on this device. Use Settings → Backup to move it to another device.</p>
    </div>
  );
}
