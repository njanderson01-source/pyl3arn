import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultProviderIds, getTutorProviders, grokIsActive, tutorLimits } from "@/lib/server/tutor/config";
import { XaiProvider, XAI_DEFAULT_MODEL } from "@/lib/server/tutor/xai";
import { ProviderError, type CompletionRequest } from "@/lib/server/tutor/provider";

const KEY = "xai-secret-test-key-do-not-leak";
const ENV = ["XAI_API_KEY", "XAI_MODEL", "XAI_BASE_URL", "KIMI_API_KEY", "TUTOR_PROVIDERS", "TUTOR_PROVIDER", "TUTOR_MAX_OUTPUT_TOKENS", "AI_GATEWAY_API_KEY", "VERCEL", "VERCEL_OIDC_TOKEN"];

function clearEnv() {
  for (const k of ENV) delete process.env[k];
}

const req = (): CompletionRequest => ({
  messages: [{ role: "system", content: "You are a tutor." }, { role: "user", content: "Why is print not returning?" }],
  maxOutputTokens: 800,
  user: "abc123",
  timeoutMs: 5000,
});

beforeEach(clearEnv);
afterEach(() => { clearEnv(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("provider selection", () => {
  it("uses Grok first when XAI_API_KEY is set, and Moonshot only as a fallback when KIMI_API_KEY is set", () => {
    process.env.XAI_API_KEY = KEY;
    process.env.KIMI_API_KEY = "kimi-secret";
    expect(defaultProviderIds()).toEqual(["xai", "moonshot"]);
    expect(getTutorProviders().map((p) => p.id)).toEqual(["xai", "moonshot"]);
    expect(grokIsActive()).toBe(true);
  });

  it("uses only Grok when the Kimi key is missing", () => {
    process.env.XAI_API_KEY = KEY;
    expect(getTutorProviders().map((p) => p.id)).toEqual(["xai"]);
  });

  it("keeps Moonshot when only the Kimi key is set", () => {
    process.env.KIMI_API_KEY = "kimi-secret";
    expect(getTutorProviders().map((p) => p.id)).toEqual(["moonshot"]);
    expect(grokIsActive()).toBe(false);
  });

  it("configures no provider when neither key is set", () => {
    expect(getTutorProviders()).toEqual([]);
    expect(grokIsActive()).toBe(false);
  });

  it("defaults max output tokens to 800", () => {
    expect(tutorLimits().maxOutputTokens).toBe(800);
  });
});

describe("xAI request shaping and errors", () => {
  it("posts an OpenAI-compatible chat completion and never puts the key in the result", async () => {
    process.env.XAI_API_KEY = KEY;
    process.env.XAI_BASE_URL = "https://xai.test/v1";
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://xai.test/v1/chat/completions");
      expect(init.method).toBe("POST");
      const headers = init.headers as Record<string, string>;
      expect(headers.Authorization).toBe(`Bearer ${KEY}`);
      const body = JSON.parse(String(init.body)) as { model: string; max_tokens: number; messages: { role: string }[]; stream: boolean };
      expect(body.model).toBe(XAI_DEFAULT_MODEL);
      expect(body.max_tokens).toBe(800);
      expect(body.stream).toBe(false);
      expect(body.messages.map((m) => m.role)).toEqual(["system", "user"]);
      return new Response(JSON.stringify({ choices: [{ message: { content: "What do you predict print will do?" } }], usage: { prompt_tokens: 12, completion_tokens: 8 } }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await new XaiProvider().complete(req());
    expect(result).toMatchObject({ text: "What do you predict print will do?", model: "grok-4.3" });
    expect(JSON.stringify(result)).not.toContain(KEY);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("honours XAI_MODEL", async () => {
    process.env.XAI_API_KEY = KEY;
    process.env.XAI_MODEL = "grok-4.3-latest";
    process.env.XAI_BASE_URL = "https://xai.test/v1";
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { model: string };
      expect(body.model).toBe("grok-4.3-latest");
      return new Response(JSON.stringify({ choices: [{ message: { content: "Try the first line." } }] }), { status: 200 });
    }));
    expect((await new XaiProvider().complete(req())).model).toBe("grok-4.3-latest");
  });

  it.each([
    [401, "auth"],
    [429, "rate_limited"],
    [500, "upstream"],
    [503, "upstream"],
  ] as const)("maps HTTP %s to %s without echoing the key", async (status, kind) => {
    process.env.XAI_API_KEY = KEY;
    process.env.XAI_BASE_URL = "https://xai.test/v1";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: `bad key ${KEY}` }), { status })));
    try {
      await new XaiProvider().complete(req());
      throw new Error("expected provider error");
    } catch (e) {
      expect(e).toBeInstanceOf(ProviderError);
      expect((e as ProviderError).kind).toBe(kind);
      expect((e as Error).message).not.toContain(KEY);
      expect((e as Error).message.toLowerCase()).not.toContain("bearer");
    }
  });

  it("maps a timeout to a timeout error without the key", async () => {
    process.env.XAI_API_KEY = KEY;
    process.env.XAI_BASE_URL = "https://xai.test/v1";
    vi.stubGlobal("fetch", vi.fn(async () => { const err = new Error("aborted"); err.name = "TimeoutError"; throw err; }));
    try {
      await new XaiProvider().complete(req());
      throw new Error("expected provider error");
    } catch (e) {
      expect(e).toBeInstanceOf(ProviderError);
      expect((e as ProviderError).kind).toBe("timeout");
      expect((e as Error).message).not.toContain(KEY);
    }
  });
});
