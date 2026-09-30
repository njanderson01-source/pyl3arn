"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";

// Thin 1.5px line icons (drawn here, no icon font or third-party assets).
const I = (d: string) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const MAIN = [
  { href: "/dashboard", label: "Home", icon: I("M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z") },
  { href: "/learn", label: "Learn", icon: I("M5 5h14M5 10h14M5 15h9M5 20h6") },
  { href: "/lab", label: "Code Lab", icon: I("m5 8 4 4-4 4M12 17h7") },
  { href: "/projects", label: "Projects", icon: I("M4 7h16v12H4zM9 7V5h6v2") },
  { href: "/review", label: "Review", icon: I("M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4") },
  { href: "/terms", label: "AI Terms", short: "Terms", icon: I("M6 4h11a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM5 18a2 2 0 0 1 2-2h11M9 8h6M9 11h4") },
];
const MORE = [
  { href: "/gym", label: "Debug Gym" },
  { href: "/progress", label: "Progress" },
  { href: "/settings", label: "Settings" },
];

export function Nav() {
  const path = usePathname();
  const { status } = useApp();
  const active = (h: string) => path === h || path.startsWith(h + "/");
  const warn = !!status.error || status.backend === "memory";
  return (
    <>
      <header className="topbar">
        <Link href="/dashboard" className="brand"><Image className="brand-mark" src="/brand/logo-mark.png" alt="" width={32} height={32} priority />PYL3ARN</Link>
        <nav aria-label="Main" className="topnav">
          {[...MAIN, ...MORE].map((l) => <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>)}
        </nav>
        <div className="topbar-right">
          <span className="save-dot small muted" aria-live="polite" data-testid="save-state">
            {status.error ? <span className="error-text">Not saved</span> : status.saving || status.dirty ? "Saving…" : status.lastSavedAt ? "Saved" : ""}
          </span>
          <Link href="/settings" className={`avatar ${warn ? "avatar-warn" : ""}`} aria-label={warn ? "Settings (storage problem)" : "Settings and backups"}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><rect x="14" y="5" width="4" height="4" /><rect x="6" y="15" width="4" height="4" /></svg></Link>
        </div>
      </header>
      <nav className="bottomnav" aria-label="Main">
        {MAIN.map((l) => (
          <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>
            <span className="bn-icon" aria-hidden>{l.icon}</span><span className="bn-label">{"short" in l ? l.short : l.label === "Code Lab" ? "Lab" : l.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
