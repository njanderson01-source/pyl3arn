import "server-only";
import type { TutorProvider } from "./provider";
import { GatewayProvider } from "./gateway";
import { KimiProvider } from "./kimi";
import { MoonshotProvider } from "./moonshot";
import { scale } from "../limits";

const num = (v: string | undefined, d: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== undefined && v !== "" ? Math.min(max, Math.max(min, n)) : d;
};

/** Server-only abuse limits (per instance; see limits.ts for what that means). */
export function tutorLimits() {
  const s = scale();
  return {
    perIpPerMinute: Math.floor(num(process.env.TUTOR_IP_PER_MINUTE, 6, 1, 100) * s),
    perIpDaily: Math.floor(num(process.env.TUTOR_DAILY_LIMIT, 40, 0, 1000) * (process.env.TUTOR_DAILY_LIMIT ? 1 : s)),
    globalDaily: Math.floor(num(process.env.TUTOR_GLOBAL_DAILY_LIMIT, 300, 0, 100000) * s),
    maxOutputTokens: num(process.env.TUTOR_MAX_OUTPUT_TOKENS, 600, 64, 2000),
    timeoutMs: num(process.env.TUTOR_TIMEOUT_MS, 30000, 1000, 60000),
  };
}

/**
 * Provider order (an operator decision, never a learner setting): Moonshot / Kimi Open Platform (free voucher,
 * hard $0 guard, daily cap) first, then the Vercel AI Gateway free credit as a later fallback (inactive until the
 * account has a card on file). "kimi" (Kimi Code membership endpoint) stays available but isn't in the default
 * order. TUTOR_PROVIDERS=moonshot,gateway overrides; "none" disables the tutor.
 */
export function getTutorProviders(): TutorProvider[] {
  const ids = [...new Set((process.env.TUTOR_PROVIDERS || process.env.TUTOR_PROVIDER || "moonshot,gateway").toLowerCase().split(",").map((s) => s.trim()))];
  if (ids.includes("none") || ids.includes("off")) return [];
  const all: Record<string, () => TutorProvider> = { moonshot: () => new MoonshotProvider(), gateway: () => new GatewayProvider(), kimi: () => new KimiProvider() };
  return ids.filter((id) => all[id]).map((id) => all[id]()).filter((p) => p.configured());
}
