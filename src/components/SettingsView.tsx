"use client";
import { useEffect, useRef, useState } from "react";
import { useApp, type ClientSettings } from "./AppProvider";
import { backupFileName, BackupError, MAX_BACKUP_BYTES, parseBackup, type BackupSummary } from "@/lib/learner/backup";
import { requestPersistence, storageEstimate } from "@/lib/learner/storage";
import { resetProgress } from "@/lib/learner/engine";
import type { LearnerState } from "@/lib/learner/types";
import { relTime } from "./ui";
import { clearTutorToken, getTutorToken, onTutorTokenChange } from "@/lib/tutorToken";

type Msg = { ok: boolean; text: string } | null;
const Note = ({ m }: { m: Msg }) => m ? <p className={m.ok ? "small" : "error-text"} role={m.ok ? "status" : "alert"}>{m.text}</p> : null;

export function SettingsView() {
  const { settings, setSettings } = useApp();
  const update = (patch: Partial<ClientSettings>) => setSettings(patch);
  return (
    <div className="page page-narrow stack">
      <h1>Settings</h1>
      <section className="card" aria-labelledby="prefs">
        <h2 id="prefs">Preferences</h2>
        <label className="field"><span>Theme</span>
          <select value={settings.theme} onChange={(e) => update({ theme: e.target.value as ClientSettings["theme"] })} data-testid="theme">
            <option value="dark">Dark (default)</option><option value="light">Light</option><option value="system">Match my device</option>
          </select></label>
        <label className="field"><span>Code font size: {settings.fontSize}px</span>
          <input type="range" min={12} max={24} value={settings.fontSize} onChange={(e) => update({ fontSize: Number(e.target.value) })} style={{ width: "100%" }} aria-label="Code font size" /></label>
        {([
          ["extraKeys", "Show coding keys (tab, brackets, quotes) under the editor on touch screens"],
          ["autosave", "Autosave my code"],
          ["tutorEnabled", "Show the AI Tutor"],
          ["reducedMotion", "Reduce motion"],
        ] as const).map(([k, label]) => (
          <label key={k} className="row" style={{ minHeight: 44 }}>
            <input type="checkbox" checked={settings[k]} onChange={(e) => update({ [k]: e.target.checked } as Partial<ClientSettings>)} style={{ width: 22, height: 22 }} data-testid={`setting-${k}`} />
            <span>{label}</span>
          </label>
        ))}
        <p className="small muted">Preferences save automatically. The AI Tutor is private: it needs the access code once per device, then has a daily message limit. There are no API keys or models to configure.</p>
        <TutorAccess />
      </section>
      <StorageAndBackup />
      <ResetZone />
      <InstallTip />
    </div>
  );
}

function StorageAndBackup() {
  const { status, repo, state } = useApp();
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, setPending] = useState<{ state: LearnerState; summary: BackupSummary; exportedAt: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { void storageEstimate().then(setEstimate); }, [state]);

  const download = async () => {
    setMsg(null);
    try {
      const backup = await repo.exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 1)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = backupFileName(); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setMsg({ ok: true, text: "Backup downloaded. Keep the file somewhere safe (e.g. Google Drive)." });
    } catch (e) { setMsg({ ok: false, text: `Couldn't create the backup: ${e instanceof Error ? e.message : "unknown error"}` }); }
  };

  const pick = async (file: File | undefined) => {
    setMsg(null); setPending(null);
    if (!file) return;
    try {
      // Check the size before reading so a huge (wrong) file can't exhaust the tab's memory.
      if (file.size > MAX_BACKUP_BYTES) throw new BackupError("too_large", "That file is too large to be a backup from this app.");
      const text = await file.text();
      const parsed = await parseBackup(text);
      setPending({ ...parsed, name: file.name });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof BackupError ? e.message : "That file couldn't be read." });
    } finally { if (fileRef.current) fileRef.current.value = ""; }
  };

  const confirmRestore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await repo.replaceAll(pending.state);
      setMsg({ ok: true, text: "Backup restored. Your progress now matches the backup." });
      setPending(null);
    } catch (e) {
      setMsg({ ok: false, text: `Restore failed and nothing was changed: ${e instanceof Error ? e.message : "unknown error"}` });
    } finally { setBusy(false); }
  };

  const backendLabel = status.backend === "indexeddb" ? "IndexedDB (this browser)" : status.backend === "localstorage" ? "Basic browser storage (localStorage)" : "Temporary memory only (not saved)";
  return (
    <section className="card" id="backup" aria-labelledby="storage-h">
      <h2 id="storage-h">Your data &amp; backups</h2>
      <p className="small">There are no accounts. Your progress, code and settings are stored <strong>only in this browser on this device</strong>. Your phone and laptop keep separate progress; to move it, download a backup on one and restore it on the other.</p>
      <div className="kv" data-testid="storage-info">
        <span className="muted">Stored in</span><span data-testid="storage-backend">{backendLabel}</span>
        <span className="muted">Protected from clean-up</span>
        <span data-testid="storage-persistent">{status.persistent === true ? "Yes (persistent storage granted)" : status.persistent === false ? "No — the browser may clear it if space runs low" : "Unknown (browser doesn't say)"}</span>
        <span className="muted">Last saved</span><span>{status.error ? <span className="error-text">Not saved: {status.error.message}</span> : status.lastSavedAt ? relTime(status.lastSavedAt) : "Nothing to save yet"}</span>
        {estimate && <><span className="muted">Space used</span><span>{(estimate.usage / 1024 / 1024).toFixed(1)} MB</span></>}
      </div>
      {status.persistent !== true && status.backend !== "memory" && (
        <p><button className="btn small ghost" onClick={async () => { const p = await requestPersistence(); setMsg({ ok: !!p, text: p ? "Persistent storage granted." : "The browser didn't grant persistent storage. Installing the app to your home screen or bookmarking it often helps. Keep backups either way." }); }}>Ask the browser to keep my data</button></p>
      )}
      <h3>Backup</h3>
      <div className="backup-actions">
        <button className="btn primary" onClick={download} data-testid="backup-download">Download backup</button>
        <label className="btn">
          Restore from backup…
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} data-testid="backup-file" />
        </label>
      </div>
      {pending && (
        <div className="confirm card" role="alertdialog" aria-labelledby="restore-h" data-testid="restore-confirm">
          <h4 id="restore-h">Replace your current progress?</h4>
          <p className="small">Backup <strong>{pending.name}</strong>{pending.exportedAt ? ` from ${new Date(pending.exportedAt).toLocaleString()}` : ""}: {pending.summary.lessonsCompleted} lessons completed, {pending.summary.lessonsStarted} started, {pending.summary.attempts} attempts, {pending.summary.projects} projects, {pending.summary.codeFiles} saved code files, {pending.summary.termsPractised} AI terms practised.</p>
          <p className="small">Everything currently in this browser will be replaced. Tip: download a backup of the current data first.</p>
          <div className="row">
            <button className="btn danger" disabled={busy} onClick={confirmRestore} data-testid="restore-yes">{busy ? "Restoring…" : "Replace with backup"}</button>
            <button className="btn ghost" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}
      <Note m={msg} />
    </section>
  );
}

function ResetZone() {
  const { repo } = useApp();
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  return (
    <section className="card">
      <h2>Reset progress</h2>
      <p className="small muted">Deletes lesson progress, attempts, mastery, reviews, saved code, projects and tutor chats in this browser. Settings stay. This can&apos;t be undone (unless you have a backup).</p>
      <label className="field"><span>Type RESET to confirm</span><input type="text" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" autoComplete="off" data-testid="reset-confirm" /></label>
      <button className="btn danger" disabled={confirm !== "RESET"} data-testid="reset" onClick={async () => {
        repo.mutate(resetProgress);
        const ok = await repo.flush();
        setConfirm("");
        setMsg(ok ? { ok: true, text: "Progress reset." } : { ok: false, text: "Progress was reset on screen but couldn't be saved. See the warning above." });
      }}>Reset my progress</button>
      <Note m={msg} />
    </section>
  );
}

function InstallTip() {
  return (
    <section className="card">
      <h2>Add to your home screen</h2>
      <p className="small muted">On Android Chrome: open the ⋮ menu and choose <strong>Add to Home screen</strong> (or <strong>Install app</strong>). On a Windows laptop in Chrome or Edge: use the install icon in the address bar. The app then opens full-screen like a normal app, and the browser is more likely to keep your data.</p>
    </section>
  );
}

function TutorAccess() {
  const [has, setHas] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => { setHas(!!getTutorToken()); return onTutorTokenChange(() => setHas(!!getTutorToken())); }, []);
  return (
    <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
      <span className="small" data-testid="tutor-access-state">{has ? "Tutor access code remembered on this device." : "No tutor access code saved on this device."}</span>
      <button className="btn btn-ghost btn-sm" disabled={!has} data-testid="forget-tutor-code" onClick={() => { clearTutorToken(); setMsg({ ok: true, text: "Forgotten. You'll need the code again to use the tutor on this device." }); }}>Forget code on this device</button>
      <Note m={msg} />
    </div>
  );
}
