import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) } }));

import { gradeCopy } from "@/lib/grading.functions";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("gradeCopy unreadable image", () => {
  it("saves a blurry copy and returns a legibility warning rather than failing", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-only");
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ transcription: "[illisible]", legible: false, score: 0, errors: [], feedback: "Photo illisible", remediation: "" }) } }] }))));
    let inserted: Record<string, unknown> | undefined;
    const client = {
      rpc: async (name: string) => ({ data: name === "is_class_member" }),
      from: (name: string) => name === "resources" ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { class_id: "class", content: "Question", title: "Copie" } }) }) }) } : {
        select: () => ({ eq: () => ({ gte: async () => ({ count: 0 }) }) }),
        insert: (row: Record<string, unknown>) => { inserted = row; return { select: () => ({ single: async () => ({ data: { id: "saved" }, error: null }) }) }; },
      },
    };
    const handler = gradeCopy as unknown as (input: unknown) => Promise<{ id: string; legible: boolean }>;
    const result = await handler({ data: { resourceId: "resource", images: ["data:image/jpeg;base64,test"], paths: ["student/class/copy.jpg"] }, context: { supabase: client, userId: "student" } });
    expect(result).toEqual({ id: "saved", legible: false });
    expect(inserted?.["ai_score"]).toBeNull();
    expect(inserted?.["photos"]).toEqual(["student/class/copy.jpg"]);
  });
});