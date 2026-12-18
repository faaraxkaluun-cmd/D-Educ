import { describe, it, expect } from "vitest";
import { canCorrect, canGenerate, extendPro, planAmount, FREE_MONTHLY_LIMIT, PRO_PRICE_DJF } from "@/lib/plans";

const now = new Date("2026-10-13T00:00:00Z");

describe("plans", () => {
  it("Pro costs 500 DJF", () => expect(PRO_PRICE_DJF).toBe(500));
  it("student plan costs 250 DJF", () => expect(planAmount("eleve")).toBe(250));
  it("school is billed per student per year", () => expect(planAmount("etablissement", 40)).toBe(120000));
  it("free users are blocked after 5 generations per month", () => {
    expect(FREE_MONTHLY_LIMIT).toBe(5);
    expect(canGenerate(null, 4, now)).toBe(true);
    expect(canGenerate(null, 5, now)).toBe(false);
  });
  it("free users get 2 corrections per month", () => {
    expect(canCorrect(false, 1)).toBe(true);
    expect(canCorrect(false, 2)).toBe(false);
  });
  it("Pro users get 30 corrections per month", () => {
    expect(canCorrect(true, 29)).toBe(true);
    expect(canCorrect(true, 30)).toBe(false);
  });
  it("active Pro is unlimited", () => expect(canGenerate("2026-11-01T00:00:00Z", 999, now)).toBe(true));
  it("approval adds 30 days, stacking on active Pro", () => {
    expect(extendPro(null, now)).toBe("2026-11-12T00:00:00.000Z");
    expect(extendPro("2026-10-20T00:00:00Z", now)).toBe("2026-11-19T00:00:00.000Z");
  });
});
