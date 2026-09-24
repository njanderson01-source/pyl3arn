import "server-only";
import { z } from "zod";
import type { Db } from "@/lib/db";
import { newId, now, parseJson } from "./util";
import { HttpError } from "./http";
import type { SessionUser } from "./auth/session";

export const usernameSchema = z.string().trim().regex(/^[a-zA-Z0-9_]{3,32}$/, "3–32 letters, numbers or underscores").transform((s) => s.toLowerCase());
export const emailSchema = z.string().trim().max(254).email("Enter a valid email").transform((s) => s.toLowerCase());
export const passwordSchema = z.string().min(8, "At least 8 characters").max(200, "At most 200 characters");

export const SettingsSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).default("system"),
  fontSize: z.number().int().min(12).max(24).default(15),
  extraKeys: z.boolean().default(true),
  reducedMotion: z.boolean().default(false),
  tutorEnabled: z.boolean().default(true),
  autosave: z.boolean().default(true),
}).strict();
export type Settings = z.infer<typeof SettingsSchema>;
export const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

export async function getSettings(db: Db, userId: string): Promise<Settings> {
  const r = await db.get<{ json: string }>(`SELECT json FROM settings WHERE user_id = ?`, [userId]);
  const parsed = SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...parseJson<object>(r?.json, {}) });
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}
export async function saveSettings(db: Db, userId: string, s: Settings) {
  await db.run(`INSERT INTO settings (user_id, json, updated_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`, [userId, JSON.stringify(s), now()]);
}

export async function createUser(db: Db, u: { username: string | null; email: string | null; passwordHash: string | null; displayName: string; isGuest: boolean }) {
  const id = newId();
  const t = now();
  try {
    await db.run(`INSERT INTO users (id, username, email, password_hash, is_guest, display_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, u.username, u.email, u.passwordHash, u.isGuest ? 1 : 0, u.displayName, t, t]);
  } catch (e) {
    if (isUnique(e)) throw new HttpError(409, "taken", "That username or email is already registered.");
    throw e;
  }
  return id;
}

export function isUnique(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return /UNIQUE|unique constraint|duplicate key/i.test(msg);
}

export async function findByLogin(db: Db, login: string) {
  const l = login.trim().toLowerCase();
  return db.get<{ id: string; password_hash: string | null }>(`SELECT id, password_hash FROM users WHERE (username = ? OR email = ?) AND is_guest = 0`, [l, l]);
}

export function publicUser(u: SessionUser) {
  return { id: u.id, username: u.username, email: u.email, displayName: u.displayName, isGuest: u.isGuest, onboarded: u.onboarded };
}
