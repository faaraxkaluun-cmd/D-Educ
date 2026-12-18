import { z } from "zod";
import { MATCH_PAIRS, ESCAPE_DOORS, type GameKind } from "./game-scoring";

const Choice = z.object({ q: z.string().min(2), c: z.array(z.string().min(1)).length(4), a: z.number().int().min(0).max(3), why: z.string() });
const Pair = z.object({ l: z.string().min(1), r: z.string().min(1), why: z.string().default("") });
const pairs = z.array(Pair).length(MATCH_PAIRS).refine(
  (items) => new Set(items.map((item) => item.l.trim().toLowerCase())).size === MATCH_PAIRS &&
    new Set(items.map((item) => item.r.trim().toLowerCase())).size === MATCH_PAIRS,
  "Les paires doivent être distinctes et sans ambiguïté",
);
const Quiz = z.object({ questions: z.array(Choice).min(4).max(10) });
const VF = z.object({ items: z.array(z.object({ s: z.string().min(2), v: z.boolean(), why: z.string() })).min(5).max(12) });
const Relie = z.object({ pairs });
const Schema = z.object({ svg: z.string().min(40).max(20000).refine((svg) => /^\s*<svg\b/i.test(svg) && /<\/svg>\s*$/i.test(svg), "SVG incomplet"), pairs });
const Evasion = z.object({ intro: z.string().max(400).default(""), questions: z.array(Choice).length(ESCAPE_DOORS) });

export const schemaFor = (kind: GameKind) => kind === "quiz" ? Quiz : kind === "evasion" ? Evasion : kind === "vf" ? VF : kind === "schema" ? Schema : Relie;

// Schema-constrained output prevents broken JSON (especially quotes in SVG).
export function gameJsonSchema(kind: GameKind) {
  const string = { type: "string" };
  const choice = { type: "object", properties: { q: string, c: { type: "array", items: string, minItems: 4, maxItems: 4 }, a: { type: "integer", minimum: 0, maximum: 3 }, why: string }, required: ["q", "c", "a", "why"], additionalProperties: false };
  const pair = { type: "object", properties: { l: string, r: string, why: string }, required: ["l", "r", "why"], additionalProperties: false };
  const properties = kind === "quiz" || kind === "evasion"
    ? { ...(kind === "evasion" ? { intro: string } : {}), questions: { type: "array", items: choice, minItems: kind === "evasion" ? ESCAPE_DOORS : 8, maxItems: kind === "evasion" ? ESCAPE_DOORS : 8 } }
    : kind === "vf"
      ? { items: { type: "array", items: { type: "object", properties: { s: string, v: { type: "boolean" }, why: string }, required: ["s", "v", "why"], additionalProperties: false }, minItems: 10, maxItems: 10 } }
      : { ...(kind === "schema" ? { svg: string } : {}), pairs: { type: "array", items: pair, minItems: MATCH_PAIRS, maxItems: MATCH_PAIRS } };
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

export function parseGamePayload(kind: GameKind, raw: string) {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return schemaFor(kind).parse(JSON.parse(cleaned));
}