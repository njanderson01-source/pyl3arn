import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, getSessionUser } from "./auth/session";

export async function pageUser() {
  const db = await getDb();
  const c = await cookies();
  return getSessionUser(db, c.get(SESSION_COOKIE)?.value);
}

export async function requirePageUser() {
  const u = await pageUser();
  if (!u) redirect("/login");
  return u;
}
