"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { useApp, type ClientSettings } from "./AppProvider";

function useAction() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true); setMsg(null);
    try { const t = await fn(); if (t) setMsg({ ok: true, text: t }); }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : "Something went wrong." }); }
    finally { setBusy(false); }
  };
  return { msg, busy, run };
}
const Msg = ({ m }: { m: { ok: boolean; text: string } | null }) => m ? <p className={m.ok ? "small" : "error-text"} role={m.ok ? "status" : "alert"}>{m.text}</p> : null;

export function SettingsView() {
  const { user, settings, setSettings } = useApp();
  const pref = useAction();
  const update = (patch: Partial<ClientSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void pref.run(async () => { await api("/api/settings", { method: "PUT", body: next }); return "Saved"; });
  };
  if (!user) return null;
  return (
    <div className="page page-narrow stack">
      <h1>Settings</h1>
      <section className="card" aria-labelledby="prefs">
        <h2 id="prefs">Preferences</h2>
        <label className="field"><span>Theme</span>
          <select value={settings.theme} onChange={(e) => update({ theme: e.target.value as ClientSettings["theme"] })} data-testid="theme">
            <option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option>
          </select></label>
        <label className="field"><span>Code font size: {settings.fontSize}px</span>
          <input type="range" min={12} max={24} value={settings.fontSize} onChange={(e) => update({ fontSize: Number(e.target.value) })} style={{ width: "100%" }} aria-label="Code font size" /></label>
        {([
          ["extraKeys", "Show coding keys above the phone keyboard"],
          ["autosave", "Autosave my code"],
          ["tutorEnabled", "Show the AI Tutor"],
          ["reducedMotion", "Reduce motion"],
        ] as const).map(([k, label]) => (
          <label key={k} className="row" style={{ minHeight: 44 }}>
            <input type="checkbox" checked={settings[k]} onChange={(e) => update({ [k]: e.target.checked } as Partial<ClientSettings>)} style={{ width: 22, height: 22 }} data-testid={`setting-${k}`} />
            <span>{label}</span>
          </label>
        ))}
        <Msg m={pref.msg} />
        <p className="small muted">The AI Tutor is free to use with a daily message limit. There&apos;s nothing to configure: no API keys, no model choice, no subscription.</p>
      </section>
      <Account />
      <DangerZone />
    </div>
  );
}

function Account() {
  const { user } = useApp();
  const a = useAction();
  if (!user) return null;
  if (user.isGuest) {
    return (
      <section className="card" id="account">
        <h2>Save your progress</h2>
        <p className="muted small">You&apos;re using a guest account. Add a username and password to keep your progress and sign in on other devices. Everything you&apos;ve done so far is kept.</p>
        <form onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void a.run(async () => {
            if (f.get("password") !== f.get("confirm")) throw new ApiError(400, "mismatch", "The passwords don't match.");
            await api("/api/auth/claim", { body: { username: f.get("username"), email: f.get("email") || "", password: f.get("password") } });
            window.location.reload();
          });
        }}>
          <label className="field"><span>Username</span><input name="username" type="text" required autoComplete="username" autoCapitalize="off" pattern="[A-Za-z0-9_]{3,32}" /></label>
          <label className="field"><span>Email (optional)</span><input name="email" type="email" autoComplete="email" /></label>
          <label className="field"><span>Password</span><input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
          <label className="field"><span>Confirm password</span><input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></label>
          <button className="btn primary" disabled={a.busy}>Save my progress</button>
          <Msg m={a.msg} />
        </form>
      </section>
    );
  }
  return (
    <section className="card" id="account">
      <h2>Account</h2>
      <p className="small">Signed in as <strong>{user.username}</strong>{user.email ? ` (${user.email})` : ""}</p>
      <form onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        void a.run(async () => { await api("/api/auth/password", { body: { current: f.get("current"), next: f.get("next") } }); form.reset(); return "Password changed. Other devices were signed out."; });
      }}>
        <h3>Change password</h3>
        <label className="field"><span>Current password</span><input name="current" type="password" required autoComplete="current-password" /></label>
        <label className="field"><span>New password</span><input name="next" type="password" required minLength={8} autoComplete="new-password" /></label>
        <button className="btn" disabled={a.busy}>Change password</button>
      </form>
      <Msg m={a.msg} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" data-testid="logout" onClick={() => a.run(async () => { await api("/api/auth/logout", { body: {} }); window.location.assign("/"); })}>Log out</button>
        <button className="btn ghost" onClick={() => a.run(async () => { await api("/api/auth/logout-all", { body: {} }); window.location.assign("/login"); })}>Log out everywhere</button>
      </div>
    </section>
  );
}

function DangerZone() {
  const { user } = useApp();
  const r = useAction();
  const d = useAction();
  const [confirmReset, setConfirmReset] = useState("");
  const [confirmDel, setConfirmDel] = useState("");
  const [pw, setPw] = useState("");
  if (!user) return null;
  return (
    <section className="card">
      <h2>Reset or delete</h2>
      <h3>Reset progress</h3>
      <p className="small muted">Deletes lesson progress, attempts, mastery, reviews, saved code and tutor history. Your account and settings stay.</p>
      <label className="field"><span>Type RESET to confirm</span><input type="text" value={confirmReset} onChange={(e) => setConfirmReset(e.target.value)} autoCapitalize="characters" data-testid="reset-confirm" /></label>
      <button className="btn danger" disabled={confirmReset !== "RESET" || r.busy} data-testid="reset" onClick={() => r.run(async () => { await api("/api/reset", { body: { confirm: "RESET" } }); setConfirmReset(""); return "Progress reset."; })}>Reset my progress</button>
      <Msg m={r.msg} />
      <h3 style={{ marginTop: 16 }}>Delete account</h3>
      <p className="small muted">Permanently deletes your account and all data.</p>
      <label className="field"><span>Type DELETE to confirm</span><input type="text" value={confirmDel} onChange={(e) => setConfirmDel(e.target.value)} autoCapitalize="characters" /></label>
      {!user.isGuest && <label className="field"><span>Password</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>}
      <button className="btn danger" disabled={confirmDel !== "DELETE" || d.busy} onClick={() => d.run(async () => { await api("/api/account/delete", { body: { confirm: "DELETE", password: pw } }); window.location.assign("/"); })}>Delete my account</button>
      <Msg m={d.msg} />
    </section>
  );
}
