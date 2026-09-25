import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Nav } from "@/components/Nav";
import { StorageBanner } from "@/components/StorageBanner";
import { KeyboardAware } from "@/components/KeyboardAware";
import { catalog } from "@content/index";

export const metadata: Metadata = {
  title: { default: "Python for AI Tutor", template: "%s · Python for AI Tutor" },
  description: "Learn Python for AI work by writing and running real code in your browser, with guided practice, projects and a tutor.",
  applicationName: "Python for AI",
  icons: { icon: "/icon.svg", apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, title: "Python for AI", statusBarStyle: "black" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  // Android Chrome: shrink the layout when the on-screen keyboard opens, so it never covers the editor or Run.
  interactiveWidget: "resizes-content",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { color: "#0a0a0a" }],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Per-request rendering so every response gets a fresh CSP nonce.
  await connection();
  return (
    <html lang="en" data-theme="system" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <AppProvider catalog={catalog}>
          <KeyboardAware />
          <Nav />
          <main id="main" className="with-nav">
            <StorageBanner />
            {children}
          </main>
        </AppProvider>
      </body>
    </html>
  );
}
