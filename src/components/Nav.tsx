"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";

const MAIN = [
  { href: "/dashboard", label: "Home", icon: "⌂" },
  { href: "/learn", label: "Learn", icon: "▤" },
  { href: "/lab", label: "Code Lab", icon: "›_" },
  { href: "/projects", label: "Projects", icon: "◆" },
  { href: "/review", label: "Review", icon: "↻" },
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
        <Link href="/dashboard" className="brand"><span className="brand-mark" aria-hidden>py</span>Python for AI</Link>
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
            <span className="bn-icon" aria-hidden>{l.icon}</span><span className="bn-label">{l.label === "Code Lab" ? "Lab" : l.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
