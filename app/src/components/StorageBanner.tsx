"use client";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "./AppProvider";

/** Honest, visible persistence problems with a retry. Never silently drops progress. */
export function StorageBanner() {
  const { status, repo } = useApp();
  const [busy, setBusy] = useState(false);
  const [dismissedRecovered, setDismissedRecovered] = useState(false);
  if (status.phase !== "ready") return null;
  return (
    <>
      {status.error && (
        <div className="notice notice-error page-banner" role="alert" data-testid="storage-error">
          <strong>Your latest progress isn&apos;t saved yet.</strong>
          <p>{status.error.message} {status.error.kind === "quota" ? "Free up space (or download a backup), then retry." : "You can keep learning; we'll keep trying."}</p>
          <div className="row">
            <button className="btn small" disabled={busy} onClick={async () => { setBusy(true); await repo.flush(); setBusy(false); }} data-testid="storage-retry">{busy ? "Retrying…" : "Retry saving"}</button>
            <Link className="btn small ghost" href="/settings#backup">Download a backup</Link>
          </div>
        </div>
      )}
      {!status.error && status.backend === "memory" && (
        <div className="notice notice-warn page-banner" role="alert" data-testid="storage-memory">
          <strong>Progress can&apos;t be saved in this browser.</strong>
          <p>{status.fallbackReason}</p>
          <Link className="btn small" href="/settings#backup">Backups</Link>
        </div>
      )}
      {status.recovered && !dismissedRecovered && (
        <div className="notice notice-warn page-banner" role="alert" data-testid="storage-recovered">
          <p>{status.recovered}</p>
          <button className="btn small" onClick={() => setDismissedRecovered(true)}>OK</button>
        </div>
      )}
    </>
  );
}
