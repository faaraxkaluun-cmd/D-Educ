export type GradingError = { question: string; student_answer: string; expected: string; points: number; max_points: number; explanation: string };

export function CorrectionErrors({ errors }: { errors: unknown }) {
  const list = Array.isArray(errors) ? (errors as GradingError[]) : [];
  if (!list.length) return null;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-sm font-semibold text-foreground">Erreurs relevées</p>
      {list.map((e, i) => (
        <div key={i} className="rounded-lg border border-border bg-background p-3 text-sm">
          <p className="font-medium text-foreground">{e.question} <span className="text-muted-foreground">— {e.points}/{e.max_points} pt</span></p>
          <p className="mt-1 text-muted-foreground"><b>Réponse :</b> {e.student_answer || "—"}</p>
          <p className="text-muted-foreground"><b>Attendu :</b> {e.expected}</p>
          <p className="mt-1 text-foreground">{e.explanation}</p>
        </div>
      ))}
    </div>
  );
}
