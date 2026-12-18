import { describe, expect, it } from "vitest";
import { gameJsonSchema, parseGamePayload } from "@/lib/game-payload";

const pairs = Array.from({ length: 5 }, (_, i) => ({ l: `Repère ${i + 1}`, r: `Structure ${i + 1}`, why: "Explication" }));
const question = { q: "Combien vaut 2 + 2 ?", c: ["1", "2", "3", "4"], a: 3, why: "2 + 2 = 4" };
describe("contrats des jeux", () => {
  it("Relie-moi conserve exactement 5 paires", () => {
    expect(parseGamePayload("relie", JSON.stringify({ pairs }))).toEqual({ pairs });
    expect(() => parseGamePayload("relie", JSON.stringify({ pairs: pairs.slice(0, 4) }))).toThrow();
    expect(() => parseGamePayload("relie", JSON.stringify({ pairs: [...pairs, { l: "Six", r: "6" }] }))).toThrow();
  });
  it("Évasion conserve exactement 5 portes", () => {
    expect(parseGamePayload("evasion", JSON.stringify({ intro: "Salle", questions: Array(5).fill(question) }))).toHaveProperty("questions.length", 5);
    expect(() => parseGamePayload("evasion", JSON.stringify({ questions: Array(4).fill(question) }))).toThrow();
  });
  it("refuse les associations ambiguës plutôt que fabriquer une réponse", () => {
    expect(() => parseGamePayload("relie", JSON.stringify({ pairs: Array(5).fill(pairs[0]) }))).toThrow();
  });
  it("accepte des blocs JSON encadrés sans modifier les réponses", () => {
    expect(parseGamePayload("quiz", `\n\`\`\`json\n${JSON.stringify({ questions: Array(8).fill(question) })}\n\`\`\`\n`)).toHaveProperty("questions.length", 8);
  });
  it("refuse un index de réponse hors des quatre choix", () => {
    expect(() => parseGamePayload("quiz", JSON.stringify({ questions: Array(8).fill({ ...question, a: 4 }) }))).toThrow();
  });
  it("refuse un schéma ou un JSON coupé", () => {
    expect(() => parseGamePayload("schema", JSON.stringify({ svg: "<svg viewBox='0 0 400 300'><circle cx='40' cy='30'/>", pairs }))).toThrow();
    expect(() => parseGamePayload("schema", '{"svg":"<svg')).toThrow();
  });
  it("le format Gemini impose cinq paires et cinq portes", () => {
    expect(gameJsonSchema("relie")).toHaveProperty("properties.pairs.minItems", 5);
    expect(gameJsonSchema("relie")).toHaveProperty("properties.pairs.maxItems", 5);
    expect(gameJsonSchema("evasion")).toHaveProperty("properties.questions.minItems", 5);
    expect(gameJsonSchema("evasion")).toHaveProperty("properties.questions.maxItems", 5);
  });
});