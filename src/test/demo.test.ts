import { describe, it, expect } from "vitest";
import { allowDemo } from "@/lib/demo";

describe("demo limit", () => {
  const now = 10_000_000;
  it("allows 3 generations per hour", () => {
    expect(allowDemo([now - 1000, now - 2000], now)).toBe(true);
    expect(allowDemo([now - 1000, now - 2000, now - 3000], now)).toBe(false);
  });
  it("forgets generations older than one hour", () => {
    expect(allowDemo([now - 3700_000, now - 3800_000, now - 3900_000], now)).toBe(true);
  });
});
