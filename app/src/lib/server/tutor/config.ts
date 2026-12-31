import "server-only";
import type { TutorProvider } from "./provider";
import { GatewayProvider } from "./gateway";
import { KimiProvider } from "./kimi";
import { MoonshotProvider } from "./moonshot";
import { XaiProvider } from "./xai";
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
    maxOutputTokens: num(process.env.TUTOR_MAX_OUTPUT_TOKENS, 800, 64, 2000),
    timeoutMs: num(process.env.TUTOR_TIMEOUT_MS, 30000, 1000, 60000),
  };
}

const PROVIDERS: Record<string, () => TutorProvider> = {
  xai: () => new XaiProvider(),
  moonshot: () => new MoonshotProvider(),
  gateway: () => new GatewayProvider(),
  kimi: () => new KimiProvider(),
};

/**
 * Provider order is an operator decision, never a learner setting.
 * Default: Grok (xAI) when XAI_API_KEY is set, then Moonshot/Kimi when KIMI_API_KEY is set.
 * TUTOR_PROVIDERS overrides the order. "none" disables the tutor.
 * Unconfigured providers are dropped, so a missing key never produces a fake answer.
 */
export function defaultProviderIds(): string[] {
  const ids: string[] = [];
  if (process.env.XAI_API_KEY) ids.push("xai");
  if (process.env.KIMI_API_KEY) ids.push("moonshot");
  return ids;
}

export function getTutorProviders(): TutorProvider[] {
  const raw = process.env.TUTOR_PROVIDERS || process.env.TUTOR_PROVIDER;
  const ids = raw
    ? [...new Set(raw.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean))]
    : defaultProviderIds();
  if (ids.includes("none") || ids.includes("off")) return [];
  return ids.filter((id) => PROVIDERS[id]).map((id) => PROVIDERS[id]()).filter((p) => p.configured());
}

/** True when Grok is the provider that will be tried first. */
export function grokIsActive() {
  return getTutorProviders()[0]?.id === "xai";
}
