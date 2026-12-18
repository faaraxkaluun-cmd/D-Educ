// Pure rules for « Réviser en jouant » (shared by server scoring and tests).
export type GameKind = "quiz" | "vf" | "relie" | "schema" | "evasion";
export const GAME_KINDS: { id: GameKind; title: string; emoji: string; desc: string }[] = [
  { id: "quiz", title: "Quiz Battle", emoji: "⚡", desc: "QCM chronométrés : réponds vite pour un bonus !" },
  { id: "vf", title: "Vrai ou Faux", emoji: "✅", desc: "Décide en 10 secondes." },
  { id: "relie", title: "Relie-moi", emoji: "🔗", desc: "Associe 5 notions à leur définition." },
  { id: "schema", title: "Schéma intelligent", emoji: "🧩", desc: "Place les 5 légendes sur le schéma." },
  { id: "evasion", title: "Évasion pédagogique", emoji: "🚪", desc: "Résous 5 énigmes pour ouvrir les 5 portes et t'évader !" },
];
export const COMING_SOON = ["❤️ Le survivant", "🧰 Coffre mystérieux", "🔬 Mission scientifique"];
export const TIME_LIMIT: Record<GameKind, number> = { quiz: 20, vf: 10, relie: 60, schema: 90, evasion: 45 };
/** Évasion: number of locked doors (one riddle each). */
export const ESCAPE_DOORS = 5;
/** Quiz-like kinds answered by choosing one of 4 options. */
export const isChoiceKind = (k: GameKind) => k === "quiz" || k === "evasion";
export const BASE = 100;
export const MAX_SPEED_BONUS = 50;
export const MATCH_PAIRS = 5;
export const DAILY_COIN_CAP = 300;

/** Points for one answer: 100 + up to 50 by remaining time; ×1.2 once 3 in a row. */
export function answerPoints(correct: boolean, seconds: number, limit: number, streak: number): number {
  if (!correct) return 0;
  const t = Math.min(Math.max(seconds, 0), limit);
  const pts = BASE + Math.round((MAX_SPEED_BONUS * (limit - t)) / limit);
  return streak >= 3 ? Math.round(pts * 1.2) : pts;
}

/** Scores sequential answers; streak counts consecutive correct answers including this one. */
export function scoreSequence(results: { correct: boolean; seconds: number }[], limit: number) {
  let streak = 0, score = 0, correct = 0;
  for (const r of results) {
    streak = r.correct ? streak + 1 : 0;
    if (r.correct) correct++;
    score += answerPoints(r.correct, r.seconds, limit, streak);
  }
  return { score, correct };
}

/** Relie-moi: 100 per good pair, −20 per wrong try (min 0), up to +250 by speed. */
export function scoreMatch(goodPairs: number, wrongTries: number, seconds: number, limit = TIME_LIMIT.relie) {
  const t = Math.min(Math.max(seconds, 0), limit);
  const bonus = goodPairs === MATCH_PAIRS ? Math.round((5 * MAX_SPEED_BONUS * (limit - t)) / limit) : 0;
  return Math.max(0, goodPairs * BASE - wrongTries * 20) + bonus;
}

export const coinsFor = (score: number) => Math.floor(score / 100);
export const xpFor = (score: number) => Math.round(score / 10);
export function levelFor(xp: number) {
  const n = Math.floor(Math.sqrt(Math.max(xp, 0) / 100)) + 1;
  const names = ["Novice", "Apprenti", "Explorateur", "As du BEF", "Champion", "Major du Bac"];
  return { n, name: names[Math.min(n - 1, names.length - 1)]!, next: n * n * 100 };
}
export const BADGES: Record<string, string> = {
  "premier-jeu": "🎉 Premier jeu", "sans-faute": "💯 Sans-faute", "eclair": "⚡ Éclair",
  "assidu": "🔥 10 parties", "maitre-relie": "🔗 Maître des définitions", "as-schema": "🧩 As du schéma", "evade": "🚪 Grand évadé",
};
