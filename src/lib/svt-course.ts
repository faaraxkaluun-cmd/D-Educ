import { z } from "zod";

export const SVT_COMPETENCIES = ["connaissances", "compréhension", "raisonnement scientifique", "analyse documentaire", "ROC"] as const;
export const svtQuestionSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  answer_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
  competency: z.enum(SVT_COMPETENCIES),
});
export type SvtQuestion = z.infer<typeof svtQuestionSchema>;
export const svtAssessmentSchema = z.array(svtQuestionSchema).length(10).refine(
  (questions) => SVT_COMPETENCIES.every((c) => questions.filter((q) => q.competency === c).length === 2),
  "L'évaluation doit couvrir les cinq compétences, avec deux questions chacune.",
);

export function isSvtCourse(type: string, subject?: string | null) {
  return type === "cours" && /^(svt|sciences de la vie(?: et de la terre)?(?:\s*\(svt\))?)$/i.test(subject?.trim() ?? "");
}

// Indicative self-assessment only: never changes progress, grades or rewards.
export function scoreSvtAssessment(questions: SvtQuestion[], answers: Record<number, number>) {
  const correct = questions.filter((q, i) => answers[i] === q.answer_index).length;
  return {
    score: questions.length ? Math.round(correct * 20 / questions.length * 10) / 10 : 0,
    competencies: SVT_COMPETENCIES.map((name) => {
      const items = questions.map((q, i) => ({ q, i })).filter(({ q }) => q.competency === name);
      return { name, correct: items.filter(({ q, i }) => answers[i] === q.answer_index).length, total: items.length };
    }),
  };
}