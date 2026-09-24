"use client";
import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/client/api";

export function GuestButton({ className = "btn primary" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button className={className} disabled={busy} data-testid="guest" onClick={async () => {
        setBusy(true); setErr(null);
        try { await api("/api/auth/guest", { body: {} }); window.location.assign("/onboarding"); }
        catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong."); setBusy(false); }
      }}>{busy ? "Starting…" : "Try it now, no account needed"}</button>
      {err && <p className="error-text" role="alert">{err}</p>}
    </>
  );
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr(null);
    try {
      if (mode === "login") {
        await api("/api/auth/login", { body: { login: f.get("login"), password: f.get("password") } });
        window.location.assign("/dashboard");
      } else {
        if (f.get("password") !== f.get("confirm")) throw new ApiError(400, "mismatch", "The passwords don't match.");
        await api("/api/auth/signup", { body: { username: f.get("username"), email: f.get("email") || "", password: f.get("password") } });
        window.location.assign("/onboarding");
      }
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : "Something went wrong.");
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="card" noValidate={false}>
      {mode === "login" ? (
        <>
          <label className="field"><span>Username or email</span><input name="login" type="text" autoComplete="username" required autoCapitalize="off" /></label>
          <label className="field"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        </>
      ) : (
        <>
          <label className="field"><span>Username</span><input name="username" type="text" autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_]{3,32}" autoCapitalize="off" /><div className="hint-text">3–32 letters, numbers or underscores.</div></label>
          <label className="field"><span>Email (optional)</span><input name="email" type="email" autoComplete="email" /></label>
          <label className="field"><span>Password</span><input name="password" type="password" autoComplete="new-password" required minLength={8} /><div className="hint-text">At least 8 characters.</div></label>
          <label className="field"><span>Confirm password</span><input name="confirm" type="password" autoComplete="new-password" required minLength={8} /></label>
        </>
      )}
      {err && <p className="error-text" role="alert">{err}</p>}
      <button className="btn primary block" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
      <p className="small muted">
        {mode === "login" ? <>New here? <Link href="/signup">Create an account</Link></> : <>Already have an account? <Link href="/login">Log in</Link></>}
      </p>
    </form>
  );
}
