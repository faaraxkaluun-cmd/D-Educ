import { describe, expect, it } from "vitest";
import { curriculumFor, svtTsChapterFor } from "@/lib/curriculum";

describe("SVT Terminale S manual syntheses", () => {
  it("finds a chapter by its title", () => expect(svtTsChapterFor("Cours : L'immunité adaptative")?.n).toBe(14));
  it("finds a chapter by number", () => expect(svtTsChapterFor("chapitre 9")?.n).toBe(9));
  it("finds a chapter by keywords", () => expect(svtTsChapterFor("méiose et brassage des allèles")?.n).toBe(5));
  it("injects the synthesis only for Terminale S SVT", () => {
    expect(curriculumFor("SVT", "Terminale S", "chapitre 9")).toContain("SRY");
    expect(curriculumFor("SVT", "9e", "chapitre 9")).not.toContain("SYNTHÈSE OFFICIELLE");
  });
});
