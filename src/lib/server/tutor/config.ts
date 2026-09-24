import "server-only";
import type { TutorProvider } from "./provider";
import { GatewayProvider } from "./gateway";

const num = (v: string | undefined, d: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== undefined && v !== "" ? Math.min(max, Math.max(min, n)) : d;
};

/** Server-only limits keeping usage inside the free monthly AI Gateway credit. */
export function tutorLimits() {
  return {
    dailyPerUser: num(process.env.TUTOR_DAILY_LIMIT, 30, 0, 500),
    dailyGlobal: num(process.env.TUTOR_GLOBAL_DAILY_LIMIT, 500, 0, 100000),
    monthlyBudgetUsd: num(process.env.TUTOR_MONTHLY_BUDGET_USD, 4, 0, 1000),
    maxOutputTokens: num(process.env.TUTOR_MAX_OUTPUT_TOKENS, 600, 64, 2000),
    timeoutMs: num(process.env.TUTOR_TIMEOUT_MS, 30000, 1000, 60000),
  };
}

/** Provider registry. Add new providers here; the choice is an operator decision, not a learner setting. */
export function getTutorProvider(): TutorProvider | null {
  const id = (process.env.TUTOR_PROVIDER || "gateway").toLowerCase();
  if (id === "none" || id === "off") return null;
  if (id === "gateway") return new GatewayProvider();
  return null;
}
