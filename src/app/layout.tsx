import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Inter, Inter_Tight } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Nav } from "@/components/Nav";
import { StorageBanner } from "@/components/StorageBanner";
import { KeyboardAware } from "@/components/KeyboardAware";
import { catalog } from "@content/index";

// Inter (UI/body) + Inter Tight (display headings, big numbers): both SIL OFL 1.1. next/font downloads them
// at build time and serves them from this origin (no runtime Google requests, CSP-safe). Geist Mono (OFL) is code only.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const interTight = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-inter-tight", display: "swap" });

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
  themeColor: "#000000",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Per-request rendering so every response gets a fresh CSP nonce.
  await connection();
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${interTight.variable} ${GeistMono.variable}`}>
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
