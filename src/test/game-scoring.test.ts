import { describe, it, expect } from "vitest";
import { answerPoints, scoreSequence, scoreMatch, coinsFor, levelFor } from "@/lib/game-scoring";

describe("Réviser en jouant scoring", () => {
  it("bonne réponse = 100 + bonus vitesse jusqu'à 50", () => {
    expect(answerPoints(true, 4, 20, 1)).toBe(140);
    expect(answerPoints(true, 20, 20, 1)).toBe(100);
    expect(answerPoints(true, 0, 20, 1)).toBe(150);
  });
  it("erreur = 0 point", () => expect(answerPoints(false, 1, 20, 0)).toBe(0));
  it("série de 3 → ×1,2", () => expect(answerPoints(true, 20, 20, 3)).toBe(120));
  it("la série se réinitialise après une erreur", () => {
    const r = scoreSequence([{ correct: true, seconds: 20 }, { correct: true, seconds: 20 }, { correct: false, seconds: 1 }, { correct: true, seconds: 20 }], 20);
    expect(r).toEqual({ score: 300, correct: 3 });
  });
  it("Relie-moi : 5 paires, pénalité et bonus", () => {
    expect(scoreMatch(5, 0, 60)).toBe(500);
    expect(scoreMatch(5, 2, 60)).toBe(460);
    expect(scoreMatch(5, 0, 0)).toBe(750);
    expect(scoreMatch(5, 0, 45, 90)).toBe(625); // schéma : 90 s, bonus moitié
  });
  it("1 pièce par 100 points", () => expect(coinsFor(250)).toBe(2));
  it("niveaux", () => { expect(levelFor(0).n).toBe(1); expect(levelFor(100).n).toBe(2); });
});

import { ESCAPE_DOORS, isChoiceKind, TIME_LIMIT as TL, GAME_KINDS as GK } from "@/lib/game-scoring";
describe("évasion pédagogique", () => {
  it("has 5 doors, 45 s per riddle and is answered by choice", () => {
    expect(ESCAPE_DOORS).toBe(5);
    expect(TL.evasion).toBe(45);
    expect(isChoiceKind("evasion")).toBe(true);
    expect(GK.some((k) => k.id === "evasion")).toBe(true);
  });
});
