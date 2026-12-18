import { describe, it, expect } from "vitest";
import { chaptersInText } from "@/lib/chapters";
describe("indexation par compétence", () => {
  it("relie un sujet Bac S SVT aux climats passés", () => {
    expect(chaptersInText("SVT", "Terminale S", "Exercice 1 : reconstitution des climats passés")).toContain("Climats passés");
  });
  it("ne propose rien hors programme PC 9e", () => {
    expect(chaptersInText("Physique-Chimie", "9e", "Les ondes lumineuses")).toEqual([]);
  });
});
