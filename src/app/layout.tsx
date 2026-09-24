import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";
import { pageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { getSettings, publicUser } from "@/lib/server/users";
import { AppProvider } from "@/components/AppProvider";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: { default: "Python for AI Tutor", template: "%s · Python for AI Tutor" },
  description: "Learn Python for AI work by writing and running real code in your browser, with guided practice, projects and a tutor.",
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0f1419" }, { color: "#ffffff" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page is per-request (nonce CSP + per-user data).
  await connection();
  let user = null, settings = null, csrf: string | null = null, dbError = false;
  try {
    const u = await pageUser();
    if (u) { user = publicUser(u); csrf = u.csrfToken; settings = await getSettings(await getDb(), u.id); }
  } catch (e) {
    dbError = true;
    console.error("[layout] database unavailable", e instanceof Error ? e.message : "unknown");
  }
  return (
    <html lang="en" data-theme={settings?.theme ?? "system"} style={{ ["--code-size" as string]: `${settings?.fontSize ?? 15}px` }}>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <AppProvider user={user} settings={settings} csrfToken={csrf}>
          {user && <Nav user={user} />}
          <main id="main" className={user ? "with-nav" : ""}>
            {dbError ? <div className="page"><div className="notice notice-error" role="alert"><strong>We can&apos;t reach the database right now.</strong><p>Please try again in a minute.</p></div></div> : children}
          </main>
        </AppProvider>
      </body>
    </html>
  );
}
