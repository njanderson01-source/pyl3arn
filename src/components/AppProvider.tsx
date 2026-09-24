"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setCsrfToken } from "@/lib/client/api";

export interface ClientUser { id: string; username: string | null; email: string | null; displayName: string; isGuest: boolean; onboarded: boolean }
export interface ClientSettings { theme: "system" | "light" | "dark"; fontSize: number; extraKeys: boolean; reducedMotion: boolean; tutorEnabled: boolean; autosave: boolean }

interface AppCtx { user: ClientUser | null; settings: ClientSettings; setSettings: (s: ClientSettings) => void }
const Ctx = createContext<AppCtx | null>(null);

export const DEFAULTS: ClientSettings = { theme: "system", fontSize: 15, extraKeys: true, reducedMotion: false, tutorEnabled: true, autosave: true };

export function AppProvider({ user, settings, csrfToken, children }: { user: ClientUser | null; settings: ClientSettings | null; csrfToken: string | null; children: ReactNode }) {
  // Set synchronously so the very first API call from a child effect already has the token.
  setCsrfToken(csrfToken);
  const [s, setS] = useState<ClientSettings>(settings ?? DEFAULTS);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = s.theme;
    root.style.setProperty("--code-size", `${s.fontSize}px`);
    root.dataset.motion = s.reducedMotion ? "reduce" : "auto";
  }, [s]);
  const value = useMemo(() => ({ user, settings: s, setSettings: setS }), [user, s]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}
