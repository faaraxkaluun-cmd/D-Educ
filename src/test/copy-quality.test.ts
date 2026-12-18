import { describe, expect, it } from "vitest";
import { aiScoreFor, isUnreadable } from "@/lib/copy-quality";

describe("blurry copies", () => {
  it("an unreadable copy gets no automatic score instead of 0/20", () => expect(aiScoreFor(false, 0)).toBeNull());
  it("a readable copy keeps its score", () => expect(aiScoreFor(true, 14)).toBe(14));
  it("unreadable warning disappears once the teacher grades", () => {
    expect(isUnreadable({ ai_score: null, teacher_score: null })).toBe(true);
    expect(isUnreadable({ ai_score: null, teacher_score: 12 })).toBe(false);
  });
});