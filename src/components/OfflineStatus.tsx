"use client";
import { useEffect, useState } from "react";

type Sw = "unsupported" | "installing" | "ready";

/** Registers the offline service worker, asks it to download everything once, and shows a tiny status pill:
 *  "Offline" while there's no connection, and a short "Ready for offline" note the first time the download completes. */
export function OfflineStatus() {
  const [online, setOnline] = useState(true);
  const [sw, setSw] = useState<Sw>("installing");
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") { setSw("unsupported"); return () => { window.removeEventListener("online", on); window.removeEventListener("offline", on); }; }
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "offline-ready") {
        setSw("ready");
        document.documentElement.dataset.offlineReady = "1";
        try { if (localStorage.getItem("pyl3arn-offline-build") !== e.data.build) { localStorage.setItem("pyl3arn-offline-build", e.data.build); setFlash(true); setTimeout(() => setFlash(false), 6000); } } catch {}
      }
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    let cancelled = false;
    void (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const reg = await navigator.serviceWorker.ready;
        if (cancelled) return;
        reg.active?.postMessage({ type: "status" });
        // Start the one-time offline download a moment after the page settles (only when online).
        setTimeout(() => { if (navigator.onLine) reg.active?.postMessage({ type: "warm" }); }, 2500);
      } catch { setSw("unsupported"); }
    })();
    return () => { cancelled = true; navigator.serviceWorker.removeEventListener("message", onMsg); window.removeEventListener("online", on); window.removeEventListener("offline", on); };
  }, []);

  const show = !online || flash;
  if (!show) return null;
  const label = !online ? (sw === "ready" ? "Offline · saved copy" : "Offline") : "Ready for offline";
  return (
    <div role="status" aria-live="polite" data-testid="offline-status" className="small muted"
      style={{ position: "fixed", left: 8, bottom: "calc(var(--nav-h) + 8px + env(safe-area-inset-bottom))", zIndex: 50, padding: "2px 8px", border: "1px solid var(--border)", borderRadius: "var(--radius)", background: "var(--surface)", pointerEvents: "none", fontSize: 12 }}>
      {label}
    </div>
  );
}
