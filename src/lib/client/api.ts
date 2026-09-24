"use client";

let csrfToken: string | null = null;
export function setCsrfToken(t: string | null) { csrfToken = t; }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public data?: Record<string, unknown>) { super(message); }
}

/** Fetch wrapper for our own API: JSON, CSRF header, timeout, friendly errors. */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: {
        ...(method !== "GET" ? { "Content-Type": "application/json" } : {}),
        ...(csrfToken && method !== "GET" ? { "X-CSRF-Token": csrfToken } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : method !== "GET" ? "{}" : undefined,
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
    });
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new ApiError(0, timeout ? "timeout" : "network", timeout ? "The server took too long to respond. Please try again." : "You seem to be offline. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(data.code ?? "error"), String(data.error ?? `Request failed (${res.status}).`), data);
  if (typeof data.csrfToken === "string") csrfToken = data.csrfToken;
  return data as T;
}
