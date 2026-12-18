import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { mdFigureComponents } from "@/components/MdFigures";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { toast } from "sonner";
import { ArrowLeft, Bot, CheckCircle2, Dumbbell, Loader2, Printer, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { practiceExercises, submitQuiz, tutorChat } from "@/lib/tutor.functions";
import { AppHeader, TYPE_LABELS } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopySubmit } from "@/components/CopySubmit";
import { AnswerKeyEditor } from "@/components/AnswerKeyEditor";
import { Board } from "@/components/Board";
import { CourseSections } from "@/components/CourseSections";
import { queueOfflineResult, saveOfflineResource } from "@/lib/offline";
import { markCompleted } from "@/lib/progress";
import { isSvtCourse, svtAssessmentSchema } from "@/lib/svt-course";
import { SvtCourseAssessment } from "@/components/SvtCourseAssessment";

export const Route = createFileRoute("/_authenticated/ressource/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Ressource de classe — DjibEduc" },
      { name: "description", content: "Ressource pédagogique de votre classe avec tuteur IA." },
      { property: "og:title", content: "Ressource de classe — DjibEduc" },
      { property: "og:description", content: "Cours, QCM ou sujet type Bac avec un assistant IA personnel." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResourcePage,
});

type Q = { question: string; options: string[]; answer_index: number; explanation: string };

function ResourcePage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { user } = Route.useRouteContext();
  const [mistakes, setMistakes] = useState<string[]>([]);
  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ["resource", id, user.id],
    queryFn: async () => {
      const uid = user.id;
      const [resource, progress] = await Promise.all([
        supabase.from("resources").select("*").eq("id", id).maybeSingle(),
        supabase.from("progress").select("*").eq("resource_id", id).eq("student_id", uid).maybeSingle(),
      ]);
      if (resource.error) throw resource.error;
      if (progress.error) throw progress.error;
      if (resource.data) {
        try { saveOfflineResource(uid, resource.data); }
        catch { toast.warning("Espace insuffisant : cette ressource n’est pas disponible hors ligne."); }
      }
      return { r: resource.data, p: progress.data, uid };
    },
  });
  const submit = useServerFn(submitQuiz);
  const r = data?.r;
  const isOwner = r && data?.uid === r.owner_id;
  const isPersonal = isOwner && !r?.class_id;
  const svtCourse = r ? isSvtCourse(r.type, r.subject) : false;
  const assessment = svtCourse ? svtAssessmentSchema.safeParse(r?.questions) : null;

  async function saveProgress(answers?: number[]) {
    if (!data?.uid) return false;
    if (!navigator.onLine) {
      try { queueOfflineResult(data.uid, id, answers); toast.success("Résultat gardé sur cet appareil, en attente de synchronisation."); return true; }
      catch (e) { toast.error(e instanceof Error ? e.message : "Enregistrement impossible."); return false; }
    }
    if (answers) {
      try { await submit({ data: { resourceId: id, answers } }); } catch (e: any) { toast.error(e.message); return false; }
    } else {
      try { await markCompleted(data.uid, id); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Enregistrement impossible."); return false; }
    }
    qc.invalidateQueries({ queryKey: ["resource", id] });
    qc.invalidateQueries({ queryKey: ["student-dashboard"] });
    return true;
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader student={user.user_metadata?.["role"] === "eleve"} />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <Link to={isOwner && !isPersonal ? "/enseignant" : "/eleve"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Retour</Link>
        {isLoading && <p className="mt-6 text-muted-foreground">Chargement…</p>}
        {loadError && <p role="alert" className="mt-6 text-destructive">{loadError.message}</p>}
        {!isLoading && !loadError && !r && <p className="mt-6 text-muted-foreground">Ressource introuvable ou réservée à une autre classe.</p>}
        {r && (
          <>
            <article className={`mt-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8${svtCourse ? " svt-course-document" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-primary">{TYPE_LABELS[r.type]}</span>
                <Button variant="ghost" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</Button>
              </div>
              <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">{r.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{[r.subject, r.level, r.theme].filter(Boolean).join(" · ")}</p>
              {Array.isArray((r as any).attachments) && (r as any).attachments.length > 0 && (
                <div className="mt-6 space-y-4">
                  <h2 className="font-semibold text-foreground">Documents joints</h2>
                  {((r as any).attachments as string[]).map((src, i) => (
                    <figure key={i} className="rounded-xl border border-border p-2">
                      <a href={src} target="_blank" rel="noreferrer"><img src={src} alt={`Document ${i + 1}`} className="mx-auto max-h-[600px] w-auto rounded-lg" loading="lazy" /></a>
                      <figcaption className="mt-1 text-center text-sm text-muted-foreground">Document {i + 1}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {r.type === "cours" || r.type === "devoir"
                ? <CourseSections content={r.content} navigation={svtCourse} />
                : <div className="md-content mt-6 overflow-x-auto"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={mdFigureComponents}>{r.content}</ReactMarkdown></div>}
              {r.type === "qcm" && Array.isArray(r.questions) && (
                <Quiz questions={r.questions as unknown as Q[]} onDone={async (answers, missed) => { if ((!isOwner || isPersonal) && !await saveProgress(answers)) return false; setMistakes(missed); return true; }} />
              )}
              {assessment?.success && <SvtCourseAssessment key={r.id} questions={assessment.data} />}
              {(!isOwner || isPersonal) && r.type !== "qcm" && (
                data?.p?.completed
                  ? <p className="mt-8 flex items-center gap-2 text-sm font-medium text-primary"><CheckCircle2 className="h-4 w-4" /> Ressource terminée</p>
                  : <Button className="mt-8" variant="outline" onClick={() => saveProgress()}><CheckCircle2 className="h-4 w-4" /> Marquer comme terminée</Button>
              )}
            </article>
            {isOwner && !isPersonal && <AnswerKeyEditor resourceId={id} />}
            {!isOwner && r.class_id && <CopySubmit resourceId={id} classId={r.class_id} userId={user.id} />}
            {isPersonal && <CopySubmit resourceId={id} classId={null} userId={user.id} />}
            {(!isOwner || isPersonal) && <Practice resourceId={id} mistakes={mistakes} />}
            {(!isOwner || isPersonal) && <Board resourceId={id} />}
            {(!isOwner || isPersonal) && <Tutor resourceId={id} />}
          </>
        )}
      </main>
    </div>
  );
}

function Practice({ resourceId, mistakes }: { resourceId: string; mistakes: string[] }) {
  const run = useServerFn(practiceExercises);
  const [md, setMd] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-foreground"><Dumbbell className="h-5 w-5 text-primary" /> S'entraîner davantage</h2>
          <p className="text-sm text-muted-foreground">L'IA crée des exercices adaptés à vos résultats.</p>
        </div>
        <Button disabled={loading} onClick={async () => {
          setLoading(true);
          try { setMd((await run({ data: { resourceId, mistakes } })).markdown); } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
        }}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Proposer des exercices</Button>
      </div>
      {md && <div className="md-content mt-5 overflow-x-auto"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={mdFigureComponents}>{md}</ReactMarkdown></div>}
    </section>
  );
}

function Tutor({ resourceId }: { resourceId: string }) {
  const ask = useServerFn(tutorChat);
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next); setInput(""); setLoading(true);
    try {
      const { reply } = await ask({ data: { resourceId, messages: next.slice(-20) } });
      setMsgs([...next, { role: "assistant", content: reply }]);
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  }
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-6">
      <h2 className="flex items-center gap-2 font-semibold text-foreground"><Bot className="h-5 w-5 text-primary" /> Mon assistant IA</h2>
      <p className="text-sm text-muted-foreground">Posez vos questions : il vous guide sans donner directement les réponses.</p>
      <div className="mt-4 space-y-3">
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground" : "md-content max-w-[95%] text-sm"}>
            {m.role === "user" ? m.content : <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={mdFigureComponents}>{m.content}</ReactMarkdown>}
          </div>
        ))}
        {loading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> L'assistant réfléchit…</p>}
      </div>
      <div className="mt-4 flex gap-2">
        <Textarea className="min-h-12" placeholder="Je ne comprends pas…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button onClick={send} disabled={loading || !input.trim()} aria-label="Envoyer"><Send className="h-4 w-4" /></Button>
      </div>
    </section>
  );
}

function Quiz({ questions, onDone }: { questions: Q[]; onDone: (answers: number[], missed: string[]) => Promise<boolean> }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const score = questions.filter((q, i) => answers[i] === q.answer_index).length;
  return (
    <div className="mt-8 space-y-6">
      {questions.map((q, i) => (
        <div key={i} className="rounded-xl border border-border bg-background p-4">
          <p className="font-medium text-foreground">{i + 1}. {q.question}</p>
          <div className="mt-3 space-y-2">
            {q.options.map((o, j) => {
              const sel = answers[i] === j;
              const state = done ? (j === q.answer_index ? "border-icon-green bg-icon-green-bg" : sel ? "border-destructive bg-destructive/10" : "border-border") : sel ? "border-primary bg-accent" : "border-border hover:bg-accent";
              return <Button variant="outline" key={j} disabled={done || saving} onClick={() => setAnswers({ ...answers, [i]: j })} className={`block h-auto w-full whitespace-normal rounded-lg border px-3 py-2 text-left text-sm text-foreground ${state}`}>{o}</Button>;
            })}
          </div>
          {done && <p className="mt-3 text-sm text-muted-foreground">💡 {q.explanation}</p>}
        </div>
      ))}
      {done ? (
        <div className="flex items-center justify-between rounded-xl bg-accent p-4">
          <p className="font-semibold text-foreground">Score : {score} / {questions.length}</p>
          <Button variant="outline" onClick={() => { setAnswers({}); setDone(false); }}>Recommencer</Button>
        </div>
      ) : (
        <Button className="w-full" disabled={saving || Object.keys(answers).length < questions.length} onClick={async () => {
          setSaving(true);
          try { setDone(await onDone(questions.map((_, i) => answers[i] ?? -1), questions.filter((q, i) => answers[i] !== q.answer_index).map((q) => q.question))); }
          finally { setSaving(false); }
        }}>{saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Enregistrement…</> : "Valider mes réponses"}</Button>
      )}
    </div>
  );
}
