import { describe, expect, it } from "vitest";
import { resourceVocabularyProblem } from "@/lib/resource-vocabulary";

describe("Vocabulaire des ressources limité au manuel", () => {
  it("refuse une ressource déclarant un terme extérieur au manuel", () => {
    expect(resourceVocabularyProblem({ unverified_terms: ["épigénome"] })).not.toBeNull();
  });
  it("accepte une ressource dont le contrôle ne relève aucun terme extérieur", () => {
    expect(resourceVocabularyProblem({ unverified_terms: [] })).toBeNull();
  });
  it("refuse une ressource sans contrôle lexical", () => {
    expect(resourceVocabularyProblem(undefined)).not.toBeNull();
    expect(resourceVocabularyProblem({})).not.toBeNull();
    expect(resourceVocabularyProblem({ unverified_terms: "aucun" })).not.toBeNull();
  });
});