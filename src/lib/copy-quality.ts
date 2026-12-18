// A copy the AI could not read is saved without an AI score (null) instead of a 0/20.
export const UNREADABLE_STUDENT =
  "Photo floue ou illisible : votre copie est bien envoyée, mais l'IA n'a pas pu la lire. Reprenez une photo nette et bien éclairée, ou attendez la note de votre enseignant.";
export const UNREADABLE_TEACHER =
  "Photo floue ou illisible : l'IA n'a pas pu lire cette copie. Ouvrez les photos et notez-la vous-même.";

export function aiScoreFor(legible: boolean, score: number): number | null {
  return legible ? Math.max(0, Math.min(20, score)) : null;
}

export function isUnreadable(s: { ai_score: number | null; teacher_score: number | null }): boolean {
  return s.ai_score == null && s.teacher_score == null;
}