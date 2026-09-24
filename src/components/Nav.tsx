"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ClientUser } from "./AppProvider";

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

export function Nav({ user }: { user: ClientUser }) {
  const path = usePathname();
  const active = (h: string) => path === h || path.startsWith(h + "/");
  return (
    <>
      <header className="topbar">
        <Link href="/dashboard" className="brand">🐍 Python for AI</Link>
        <nav aria-label="Main" className="topnav">
          {[...MAIN, ...MORE].map((l) => <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>)}
        </nav>
        <div className="topbar-right">
          {user.isGuest && <Link href="/settings#account" className="btn small primary">Save progress</Link>}
          <Link href="/settings" className="avatar" aria-label="Settings and account">{user.displayName.slice(0, 1).toUpperCase()}</Link>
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
