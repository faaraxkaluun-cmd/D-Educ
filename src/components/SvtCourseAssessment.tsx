import { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { scoreSvtAssessment, type SvtQuestion } from "@/lib/svt-course";

export function SvtCourseAssessment({ questions }: { questions: SvtQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const result = scoreSvtAssessment(questions, answers);
  return <section aria-label="Autoévaluation SVT" className="mt-6 space-y-6 border-t border-border pt-6">
    <h2 className="text-xl font-bold text-foreground">Je m'évalue</h2>
    {questions.map((q, i) => <fieldset key={i} className="min-w-0 space-y-3" disabled={done}>
      <legend className="mb-3 font-semibold text-foreground">{i + 1}. {q.question}</legend>
      {q.options.map((option, j) => <label key={j} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${done && j === q.answer_index ? "border-icon-green bg-icon-green-bg" : answers[i] === j ? "border-primary bg-accent" : "border-border"}`}>
        <input type="radio" name={`svt-question-${i}`} checked={answers[i] === j} onChange={() => setAnswers((a) => ({ ...a, [i]: j }))} className="mt-1 shrink-0" />
        <span className="min-w-0 break-words">{option}</span>
      </label>)}
      {done && <p className="text-sm text-foreground"><strong>{answers[i] === q.answer_index ? "Bonne réponse." : "À revoir."}</strong> {q.explanation}</p>}
    </fieldset>)}
    {done ? <div aria-live="polite" className="space-y-3 border-t border-border pt-4">
      <p className="text-lg font-bold text-primary">Note indicative : {result.score} / 20</p>
      <h3 className="font-semibold">Bilan des compétences</h3>
      <ul className="space-y-2 text-sm">{result.competencies.map((c) => <li key={c.name} className="flex flex-wrap justify-between gap-2"><span>{c.name}</span><span>{c.correct} / {c.total} — {c.correct === c.total ? "Réussie dans ce QCM" : "À retravailler"}</span></li>)}</ul>
      <p className="text-sm text-muted-foreground">Autoévaluation personnelle : ce résultat ne remplace pas la correction d'une ROC rédigée par votre professeur.</p>
      <Button variant="outline" onClick={() => { setAnswers({}); setDone(false); }}><RotateCcw className="h-4 w-4" />Recommencer</Button>
    </div> : <Button disabled={Object.keys(answers).length !== questions.length} onClick={() => setDone(true)}><CheckCircle2 className="h-4 w-4" />Corriger mes réponses</Button>}
  </section>;
}