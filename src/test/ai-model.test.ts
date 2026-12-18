import { afterEach, describe, expect, it, vi } from "vitest";
import { aiTarget } from "@/lib/ai-target";

afterEach(() => vi.unstubAllEnvs());
describe("default Gemini model", () => {
  it("uses gemini-3.5-flash for heavy generations", () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    expect(aiTarget().model).toBe("gemini-3.5-flash");
  });
});
