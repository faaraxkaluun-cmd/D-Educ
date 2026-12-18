import { describe, it, expect } from "vitest";
import { buildGradebook, markFor } from "@/lib/gradebook";

describe("gradebook", () => {
  it("converts a quiz score to a mark out of 20", () => {
    expect(markFor("s", "r", [{ student_id: "s", resource_id: "r", score: 3, total: 4 }], [])).toBe(15);
  });
  it("prefers the teacher mark of the latest copy attempt", () => {
    const subs = [
      { student_id: "s", resource_id: "r", attempt: 1, ai_score: 8, teacher_score: null },
      { student_id: "s", resource_id: "r", attempt: 2, ai_score: 12, teacher_score: 14 },
    ];
    expect(markFor("s", "r", [], subs)).toBe(14);
  });
  it("leaves an unreadable copy without mark", () => {
    expect(markFor("s", "r", [], [{ student_id: "s", resource_id: "r", attempt: 1, ai_score: null, teacher_score: null }])).toBeNull();
  });
  it("averages only the marked assignments", () => {
    const g = buildGradebook(
      [{ student_id: "s", display_name: "A" }],
      [{ id: "r1", title: "", type: "qcm" }, { id: "r2", title: "", type: "qcm" }],
      [{ student_id: "s", resource_id: "r1", score: 1, total: 2 }],
      [],
    );
    expect(g.rows[0]?.average).toBe(10);
    expect(g.classAverage).toBe(10);
  });
});
