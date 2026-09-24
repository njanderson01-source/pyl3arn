"use client";
/**
 * The device's tutor access token (server-signed; the raw access code is never stored).
 * Kept in localStorage on this device only: it's not part of backups and never leaves except as an
 * Authorization header to our own /api/tutor. If storage is blocked it lives in memory for this tab.
 */
const KEY = "python-ai-tutor:tutor-token";
let memory: string | null = null;
const listeners = new Set<() => void>();

export function getTutorToken(): string | null {
  try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; }
}
export function setTutorToken(t: string) {
  memory = t;
  try { localStorage.setItem(KEY, t); } catch { /* memory only */ }
  listeners.forEach((l) => l());
}
export function clearTutorToken() {
  memory = null;
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
export function onTutorTokenChange(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
