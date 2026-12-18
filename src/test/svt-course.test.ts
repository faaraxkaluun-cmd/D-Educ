import { describe, expect, it } from "vitest";
import { isSvtCourse, scoreSvtAssessment, svtAssessmentSchema, SVT_COMPETENCIES, type SvtQuestion } from "@/lib/svt-course";

const questions: SvtQuestion[] = SVT_COMPETENCIES.flatMap((competency) => [0, 1].map(() => ({
  question: "Quel mécanisme explique la diversité génétique ?",
  options: ["Mutation", "Croissance", "Nutrition", "Respiration"],
  answer_index: 0,
  explanation: "Une mutation modifie la séquence de l'ADN.",
  competency,
})));

describe("Cours SVT uniquement", () => {
  it("active la méthode pour les cours SVT, jamais pour une autre matière ou ressource", () => {
    expect(isSvtCourse("cours", "SVT")).toBe(true);
    expect(isSvtCourse("cours", "Sciences de la vie et de la terre")).toBe(true);
    expect(isSvtCourse("cours", "Mathématiques")).toBe(false);
    expect(isSvtCourse("cours", "Physique-Chimie")).toBe(false);
    for (const type of ["fiche", "bac", "devoir", "qcm", "exercices", "activite"]) expect(isSvtCourse(type, "SVT")).toBe(false);
  });
  it("note l'autoévaluation sur 20", () => {
    expect(scoreSvtAssessment(questions, Object.fromEntries(questions.map((_, i) => [i, 0]))).score).toBe(20);
    expect(scoreSvtAssessment(questions, { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }).score).toBe(10);
    expect(scoreSvtAssessment(questions, {}).score).toBe(0);
  });
  it("distingue les cinq compétences du bilan", () => {
    const result = scoreSvtAssessment(questions, { 0: 0, 1: 0, 2: 0 });
    expect(result.competencies).toHaveLength(5);
    expect(result.competencies[0]).toEqual({ name: "connaissances", correct: 2, total: 2 });
    expect(result.competencies[1]).toEqual({ name: "compréhension", correct: 1, total: 2 });
    expect(result.competencies[4]).toEqual({ name: "ROC", correct: 0, total: 2 });
  });
  it("refuse une évaluation privée d'une compétence", () => {
    expect(svtAssessmentSchema.safeParse(questions).success).toBe(true);
    expect(svtAssessmentSchema.safeParse(questions.map((q) => ({ ...q, competency: "connaissances" }))).success).toBe(false);
  });
  it("refuse une réponse hors des choix disponibles", () => {
    expect(svtAssessmentSchema.safeParse(questions.map((q) => ({ ...q, answer_index: 4 }))).success).toBe(false);
  });
});