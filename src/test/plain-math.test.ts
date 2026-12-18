import { describe, expect, it } from "vitest";
import { plainMath } from "@/lib/plain-math";

describe("plainMath", () => {
  it("removes dollar signs and converts Greek letters and exponents", () => {
    expect(plainMath("les rapports $\\delta D$ et $\\delta^{18}O$")).toBe("les rapports δD et δ¹⁸O");
  });
  it("keeps simple equations readable", () => {
    expect(plainMath("une cellule ($2n=2$)")).toBe("une cellule (2n=2)");
  });
});
