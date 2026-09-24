"use client";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Catalog } from "@/lib/learner/catalog";
import { LearnerRepository, type RepoStatus } from "@/lib/learner/repository";
import { emptyState, type LearnerState, type Settings } from "@/lib/learner/types";
import * as engine from "@/lib/learner/engine";

export type ClientSettings = Settings;

let singleton: LearnerRepository | null = null;
export function getRepository() {
  if (!singleton) singleton = new LearnerRepository();
  return singleton;
}

interface AppCtx {
  catalog: Catalog;
  repo: LearnerRepository;
  state: LearnerState;
  status: RepoStatus;
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
}
const Ctx = createContext<AppCtx | null>(null);

const SERVER_STATE = emptyState(0);
const SERVER_STATUS: RepoStatus = { phase: "loading", backend: null, persistent: null, saving: false, dirty: false, error: null, fallbackReason: null, recovered: null, lastSavedAt: null };

export function AppProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const repo = getRepository();
  const state = useSyncExternalStore(repo.subscribe, repo.getState, () => SERVER_STATE);
  const status = useSyncExternalStore(repo.subscribe, repo.getStatus, () => SERVER_STATUS);
  useEffect(() => { void repo.init(); }, [repo]);
  const s = state.settings;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = s.theme;
    root.style.setProperty("--code-size", `${s.fontSize}px`);
    root.dataset.motion = s.reducedMotion ? "reduce" : "auto";
  }, [s]);
  const value = useMemo<AppCtx>(() => ({
    catalog, repo, state, status, settings: s,
    setSettings: (patch) => repo.mutate((d) => engine.setSettings(d, patch)),
  }), [catalog, repo, state, status, s]);
  return (
    <Ctx.Provider value={value}>
      {status.phase === "loading" ? (
        <div className="page" role="status" aria-live="polite"><p className="muted">Loading your progress…</p></div>
      ) : children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}
