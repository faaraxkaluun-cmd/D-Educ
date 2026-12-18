// Builds the class gradebook: one mark out of 20 per student and assignment.
// Handwritten copies (latest attempt, teacher mark first, else AI mark) win over quiz scores.
export type GbMember = { student_id: string; display_name: string };
export type GbResource = { id: string; title: string; type: string };
export type GbProgress = { student_id: string; resource_id: string; score: number | null; total: number | null };
export type GbSubmission = { student_id: string; resource_id: string; attempt: number; ai_score: number | null; teacher_score: number | null };

const round = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

export function markFor(studentId: string, resourceId: string, prog: GbProgress[], subs: GbSubmission[]): number | null {
  const latest = subs
    .filter((s) => s.student_id === studentId && s.resource_id === resourceId)
    .sort((a, b) => b.attempt - a.attempt)[0];
  if (latest) {
    const m = latest.teacher_score ?? latest.ai_score;
    if (m != null) return round(Number(m));
  }
  const p = prog.find((x) => x.student_id === studentId && x.resource_id === resourceId);
  if (p && p.total && p.score != null) return round((p.score / p.total) * 20);
  return null;
}

export function buildGradebook(members: GbMember[], res: GbResource[], prog: GbProgress[], subs: GbSubmission[]) {
  const rows = members.map((m) => {
    const marks = res.map((r) => markFor(m.student_id, r.id, prog, subs));
    return { ...m, marks, average: avg(marks.filter((x): x is number => x != null)) };
  });
  const columnAverages = res.map((_, i) => avg(rows.map((r) => r.marks[i]).filter((x): x is number => x != null)));
  const classAverage = avg(rows.map((r) => r.average).filter((x): x is number => x != null));
  return { rows, columnAverages, classAverage };
}
