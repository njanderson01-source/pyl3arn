/** Versioned JSON backups of the whole learner state, with validation and an integrity checksum. */
import { LearnerStateSchema, STATE_VERSION, StateError, migrateState, type LearnerState } from "./types";

export const BACKUP_FORMAT = "python-ai-tutor-backup";
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  stateVersion: number;
  exportedAt: string;
  sha256: string;
  state: LearnerState;
}

export class BackupError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function makeBackup(state: LearnerState, at = new Date()): Promise<BackupFile> {
  const valid = LearnerStateSchema.parse(state);
  return { format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, stateVersion: STATE_VERSION, exportedAt: at.toISOString(), sha256: await sha256(JSON.stringify(valid)), state: valid };
}

export function backupFileName(at = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `python-ai-tutor-backup-${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}.json`;
}

/** Parses and fully validates a backup. Never returns partially valid data. */
export async function parseBackup(text: string): Promise<{ state: LearnerState; exportedAt: string; summary: BackupSummary }> {
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError("too_large", "That file is too large to be a backup from this app.");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new BackupError("not_json", "That file isn't valid JSON. It may be damaged or not a backup from this app."); }
  if (!raw || typeof raw !== "object") throw new BackupError("not_backup", "That file isn't a backup from this app.");
  const b = raw as Partial<BackupFile>;
  if (b.format !== BACKUP_FORMAT) throw new BackupError("not_backup", "That file isn't a Python for AI Tutor backup.");
  if (typeof b.formatVersion !== "number" || b.formatVersion > BACKUP_FORMAT_VERSION) throw new BackupError("too_new", "This backup was made by a newer version of the app. Update the app, then try again.");
  if (!b.state || typeof b.state !== "object") throw new BackupError("no_state", "The backup has no learner data in it.");
  // stateVersion decides whether the checksum applies, so it must be present and known (otherwise deleting it
  // would silently skip the integrity check).
  if (typeof b.stateVersion !== "number" || !Number.isInteger(b.stateVersion) || b.stateVersion < 1 || b.stateVersion > STATE_VERSION) {
    throw new BackupError("invalid", "The backup's data is damaged or incompatible (unknown data version).");
  }
  let state: LearnerState;
  try { state = migrateState(b.state); } catch (e) {
    throw new BackupError(e instanceof StateError ? e.code : "invalid", `The backup's data is damaged or incompatible. ${e instanceof Error ? e.message : ""}`.trim());
  }
  if (typeof b.sha256 !== "string" || (b.stateVersion === STATE_VERSION && (await sha256(JSON.stringify(state))) !== b.sha256)) {
    throw new BackupError("checksum", "The backup failed its integrity check (it was changed or damaged after it was made).");
  }
  return { state, exportedAt: String(b.exportedAt ?? ""), summary: summarize(state) };
}

export interface BackupSummary { lessonsCompleted: number; lessonsStarted: number; attempts: number; projects: number; codeFiles: number; termsPractised: number }
export function summarize(s: LearnerState): BackupSummary {
  const lessons = Object.values(s.lessons);
  return { lessonsCompleted: lessons.filter((l) => l.status === "completed").length, lessonsStarted: lessons.length, attempts: s.attempts.length, projects: Object.keys(s.projects).length, codeFiles: Object.keys(s.code).length, termsPractised: Object.keys(s.terms ?? {}).length };
}
