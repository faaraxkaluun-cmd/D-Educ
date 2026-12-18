import { describe, expect, it } from "vitest";
import { BAC_S_BLUEPRINTS, bacContentProblem, examStandardsFor, isTerminaleS } from "@/lib/exam-standards";

describe("Barèmes CRIPEN du Bac S", () => {
  it("conserve les quatre exercices de Maths notés 4, 6, 5 et 5", () => {
    expect(BAC_S_BLUEPRINTS.maths.exercisePoints).toEqual([4, 6, 5, 5]);
    expect(BAC_S_BLUEPRINTS.maths.exercisePoints.reduce((a, b) => a + b, 0)).toBe(20);
    expect(BAC_S_BLUEPRINTS.maths.duration).toBe("4 h");
    expect(BAC_S_BLUEPRINTS.maths.coefficient).toBe(9);
  });

  it("garantit quatre exercices et vingt points dans chaque forme de Physique-Chimie", () => {
    for (const distribution of BAC_S_BLUEPRINTS.pc.exercisePointDistributions) {
      expect(distribution).toHaveLength(4);
      expect(distribution.reduce((a, b) => a + b, 0)).toBe(20);
    }
    expect(BAC_S_BLUEPRINTS.pc.duration).toBe("3 h 30");
    expect(BAC_S_BLUEPRINTS.pc.coefficient).toBe(8);
  });

  it("garantit vingt points dans chaque forme de SVT", () => {
    for (const distribution of BAC_S_BLUEPRINTS.svt.partPointDistributions) {
      expect(distribution.reduce((a, b) => a + b, 0)).toBe(20);
    }
    expect(BAC_S_BLUEPRINTS.svt.coefficients).toEqual([6, 8]);
  });

  it("n'applique ces règles qu'à la Terminale S", () => {
    expect(isTerminaleS("Terminale S")).toBe(true);
    expect(isTerminaleS("Terminale S1")).toBe(true);
    expect(isTerminaleS("TS2")).toBe(true);
    expect(examStandardsFor("Mathématiques", "Terminale S")).not.toBe("");
    expect(examStandardsFor("Mathématiques", "Terminale L")).toBe("");
    expect(examStandardsFor("Physique-Chimie", "9e (BEF)")).toBe("");
  });
});

describe("Contrôle du corrigé avant publication", () => {
  it("refuse un sujet de Maths sans corrigé", () => {
    expect(bacContentProblem("## Exercice 1\nQuestion\n## Barème suggéré", "Mathématiques")).toMatch(/corrigé intégral est absente/);
  });

  it("accepte les quatre corrigés de Maths", () => {
    const content = "## Exercice 1\nQuestion\n## Corrigé intégral\n### Exercice 1\nRéponse\n### Exercice 2\nRéponse\n### Exercice 3\nRéponse\n### Exercice 4\nRéponse";
    expect(bacContentProblem(content, "Mathématiques")).toBeNull();
  });

  it("refuse une correction de Physique-Chimie limitée au premier exercice", () => {
    expect(bacContentProblem("## Corrigé\n### Exercice 1\nRéponse", "Physique-Chimie")).toMatch(/Exercice 2/);
  });

  it("refuse un brouillon de raisonnement visible dans le corrigé", () => {
    const content = "## Corrigé\n### Exercice 1\nAttendez, je vérifie.\n### Exercice 2\nB\n### Exercice 3\nC\n### Exercice 4\nD";
    expect(bacContentProblem(content, "Mathématiques")).toMatch(/brouillon/);
  });

  it("refuse les points globaux ajoutés au-delà de vingt", () => {
    const content = "## Corrigé\n### Exercice 1\nA\n### Exercice 2\nB\n### Exercice 3\nC\n### Exercice 4\nD\nNote : Unités et chiffres significatifs (2 pts sur l'ensemble).";
    expect(bacContentProblem(content, "Physique-Chimie")).toMatch(/au-delà du total de 20/);
  });
});
