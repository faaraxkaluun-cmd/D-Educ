import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ cached: [] as Record<string, unknown>[], saved: undefined as Record<string, unknown> | undefined }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({
    select: () => ({
      is: () => ({ eq: () => ({ limit: async () => ({ data: state.cached }) }) }),
      eq: () => ({ gte: async () => ({ count: 0 }) }),
    }),
    insert: (row: Record<string, unknown>) => {
      state.saved = row;
      return { select: () => ({ single: async () => ({ data: { ...row, id: "game-id" }, error: null }) }) };
    },
  }),
} }));
import { startGame } from "@/lib/games.functions";
const start = startGame as unknown as (input: unknown) => Promise<Record<string, unknown>>;
const pairs = Array.from({ length: 5 }, (_, i) => ({ l: `Notion ${i + 1}`, r: `Définition ${i + 1}`, why: "Rappel" }));
const input = { data: { kind: "relie", subject: "SVT", level: "Terminale S", chapter: "Stabilité et diversité du génome", fresh: false }, context: { userId: "student", supabase: {} } };
const response = (content: string, finish_reason = "stop") => new Response(JSON.stringify({ choices: [{ finish_reason, message: { content } }] }));
beforeEach(() => { state.cached = []; state.saved = undefined; vi.stubEnv("GEMINI_API_KEY", "test-only"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("génération fiable des jeux", () => {
  it("reprend une seule fois un JSON tronqué puis enregistre cinq paires", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response('{"pairs":[', "length")).mockResolvedValueOnce(response(JSON.stringify({ pairs })));
    vi.stubGlobal("fetch", fetch);
    const result = await start(input);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(state.saved?.["payload"]).toEqual({ pairs });
    expect(result["lefts"]).toHaveLength(5);
    expect(result).not.toHaveProperty("pairs");
    expect(result).not.toHaveProperty("why");
    const init = fetch.mock.calls[0]?.[1] as RequestInit | undefined;
    const body = JSON.parse(String(init?.body));
    expect(body.max_tokens).toBe(8000);
    expect(body.reasoning_effort).toBe("low");
    expect(body.response_format.type).toBe("json_schema");
  });
  it("ne boucle pas et n'enregistre rien après deux sorties invalides", async () => {
    const fetch = vi.fn().mockImplementation(async () => response('{"pairs":[]}'));
    vi.stubGlobal("fetch", fetch);
    await expect(start(input)).rejects.toThrow("complété");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(state.saved).toBeUndefined();
  });
  it("ne rejoue pas une réponse de refus", async () => {
    const fetch = vi.fn().mockResolvedValue(response("", "content_filter"));
    vi.stubGlobal("fetch", fetch);
    await expect(start(input)).rejects.toThrow("ne peut pas");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("ne relance pas une erreur d'autorisation Google", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("denied", { status: 403 }));
    vi.stubGlobal("fetch", fetch);
    await expect(start(input)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("ignore un cache invalide et retourne le nouveau jeu validé", async () => {
    state.cached = [{ id: "broken", payload: { pairs: [] } }];
    const fetch = vi.fn().mockResolvedValue(response(JSON.stringify({ pairs })));
    vi.stubGlobal("fetch", fetch);
    expect(await start(input)).toHaveProperty("id", "game-id");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("réutilise immédiatement un jeu valide sans appel IA", async () => {
    state.cached = [{ ...input.data, id: "cached", title: "Génome", payload: { pairs } }];
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect(await start(input)).toHaveProperty("id", "cached");
    expect(fetch).not.toHaveBeenCalled();
    expect(state.saved).toBeUndefined();
  });
});