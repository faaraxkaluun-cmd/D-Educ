import { afterEach, describe, expect, it, vi } from "vitest";
import { aiFetch } from "@/lib/ai-target";

const target = { url: "https://example.test/ai", key: "test-only", model: "existing-model", google: true };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe("backup Gemini keys", () => {
  it("switches to the backup key when the first key is out of quota", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("quota", { status: 429, headers: { "Retry-After": "3600" } })).mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetch);
    const res = await aiFetch({ ...target, backups: ["backup-key"] }, { headers: { Authorization: "Bearer test-only" } });
    expect(res.status).toBe(200);
    const init = fetch.mock.calls[1]?.[1] as RequestInit | undefined;
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer backup-key");
  });
});

describe("AI retry recovery", () => {
  it("defaults Gemini to low effort without shortening content or output budgets", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetch);
    await aiFetch(target, { body: JSON.stringify({ model: "gemini-3.5-flash", max_tokens: 8000, messages: [{ role: "user", content: "Chapitre entier" }] }) });
    const init = fetch.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(init?.body))).toEqual({ model: "gemini-3.5-flash", max_tokens: 8000, messages: [{ role: "user", content: "Chapitre entier" }], reasoning_effort: "low" });
  });
  it("preserves an explicit reasoning setting", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("ok")); vi.stubGlobal("fetch", fetch);
    await aiFetch(target, { body: JSON.stringify({ model: "gemini-3.5-flash", reasoning_effort: "high" }) });
    const init = fetch.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(init?.body)).reasoning_effort).toBe("high");
  });
  it("tries every key and model pair, then at most two waited retries", async () => {
    vi.useFakeTimers(); vi.spyOn(Math, "random").mockReturnValue(0);
    const fetch = vi.fn().mockImplementation(async () => new Response("busy", { status: 503 })); vi.stubGlobal("fetch", fetch);
    const pending = aiFetch({ ...target, backups: ["backup1", "backup2"] }, { body: JSON.stringify({ model: "gemini-3.5-flash" }) });
    await vi.runAllTimersAsync();
    expect((await pending).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(14);
    const init = fetch.mock.calls[3]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(init?.body)).model).toBe("gemini-3.5-flash-lite");
  });
  it.each([429, 503])("reaches Flash-Lite after all four primary keys fail with %s", async (status) => {
    const fetch = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const model = JSON.parse(String(init.body)).model;
      return new Response(model === "gemini-3.5-flash-lite" ? "ok" : "busy", { status: model === "gemini-3.5-flash-lite" ? 200 : status, headers: { "Retry-After": "3600" } });
    });
    vi.stubGlobal("fetch", fetch);
    const payload = { model: "gemini-3.5-flash", tools: [{ type: "function", function: { name: "save_resource" } }], max_tokens: 8000 };
    const res = await aiFetch({ ...target, backups: ["k2", "k3", "k4"] }, { headers: { Authorization: "Bearer test-only" }, body: JSON.stringify(payload) });
    expect(res.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(5);
    const init = fetch.mock.calls[4]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(init?.body))).toEqual({ ...payload, model: "gemini-3.5-flash-lite", reasoning_effort: "low" });
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-only");
  });
  it("uses the second Lite fallback when the first Lite model is unavailable", async () => {
    const fetch = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const model = JSON.parse(String(init.body)).model;
      return new Response("result", { status: model === "gemini-3.1-flash-lite" ? 200 : 503 });
    });
    vi.stubGlobal("fetch", fetch);
    expect((await aiFetch(target, { body: JSON.stringify({ model: "gemini-3.5-flash" }) })).status).toBe(200);
    expect(fetch.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).model)).toEqual(["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]);
  });
  it("switches key immediately on saturation (503)", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("busy", { status: 503 })).mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetch);
    const res = await aiFetch({ ...target, backups: ["k4"] }, { body: JSON.stringify({ model: "gemini-3.5-flash" }) });
    expect(res.status).toBe(200);
    expect(new Headers((fetch.mock.calls[1]?.[1] as RequestInit).headers).get("Authorization")).toBe("Bearer k4");
  });
  it("returns successful requests immediately without duplicate calls", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetch);
    expect((await aiFetch(target, {})).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("honors a short cooldown before retrying", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "Retry-After": "2" } })).mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetch);
    const pending = aiFetch(target, {});
    await vi.advanceTimersByTimeAsync(1999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it.each(["60", new Date(Date.now() + 60_000).toUTCString()])("does not retry early during a long cooldown: %s", async (header) => {
    const fetch = vi.fn().mockResolvedValue(new Response("busy", { status: 429, headers: { "Retry-After": header } }));
    vi.stubGlobal("fetch", fetch);
    expect((await aiFetch(target, {})).status).toBe(429);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it.each([400, 401, 402, 403, 404])("does not retry terminal status %s", async (status) => {
    const fetch = vi.fn().mockResolvedValue(new Response("denied", { status }));
    vi.stubGlobal("fetch", fetch);
    expect((await aiFetch(target, {})).status).toBe(status);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("stops after two waited retries", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetch = vi.fn().mockImplementation(async () => new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    const pending = aiFetch(target, {});
    await vi.runAllTimersAsync();
    expect((await pending).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
describe("never uses Lovable AI credits", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("refuses to run without a Gemini key even when a Lovable key exists", async () => {
    const { aiTarget } = await import("@/lib/ai-target");
    vi.stubEnv("GEMINI_API_KEY", ""); vi.stubEnv("GEMINI_API_KEY_2", ""); vi.stubEnv("GEMINI_API_KEY_3", ""); for (const n of [4, 5, 6]) vi.stubEnv(`GEMINI_API_KEY_${n}`, "");
    vi.stubEnv("LOVABLE_API_KEY", "test-only");
    expect(() => aiTarget("any")).toThrow();
  });
  it("always targets Google", async () => {
    const { aiTarget } = await import("@/lib/ai-target");
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    expect(aiTarget("any", { allowGoogle: false }).url).toContain("googleapis.com");
  });
});
