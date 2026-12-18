import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { ArrowLeft, CheckCircle2, Trash2, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mdFigureComponents } from "@/components/MdFigures";
import { clearOffline, queueOfflineResult, readOffline, removeOfflineResource, type SavedResource } from "@/lib/offline";

type Question = { question: string; options: string[]; answer_index: number; explanation: string };
export function OfflineLibrary() {
  const [data, setData] = useState<ReturnType<typeof readOffline>>(null);
  const [selected, setSelected] = useState<SavedResource | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = () => {
      const current = readOffline();
      setData(current);
      setSelected((previous) => previous && current?.resources.some((r) => r.id === previous.id) ? previous : null);
    };
    refresh();
    window.addEventListener("offline-data", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("offline-data", refresh); window.removeEventListener("storage", refresh); };
  }, []);
  const questions = Array.isArray(selected?.questions) ? selected.questions as unknown as Question[] : [];
  function complete() {
    if (!data || !selected) return;
    try {
      queueOfflineResult(data.userId, selected.id, selected.type === "qcm" ? questions.map((_, i) => answers[i] ?? -1) : undefined);
      setDone(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible sur cet appareil."); }
  }
  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-6 py-4"><a href="/" className="flex items-center gap-3 font-bold"><img src="/icon-192.png" alt="" width="36" height="36" />DjibEduc</a><Button variant="outline" asChild><a href="/eleve">Mon espace élève</a></Button></div></header>
    <main className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="flex items-center gap-2 text-2xl font-bold"><WifiOff className="h-6 w-6" />Mes révisions hors ligne</h1>
      <p role="status" className="mt-2 text-sm text-muted-foreground">{data?.pending.length ?? 0} résultat(s) en attente de synchronisation</p>
      {selected ? <>
        <Button variant="ghost" className="mt-5" onClick={() => { setSelected(null); setDone(false); setAnswers({}); setError(""); }}><ArrowLeft className="h-4 w-4" />Mes ressources</Button>
        <h2 className="mt-5 text-2xl font-semibold">{selected.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{[selected.subject, selected.level].filter(Boolean).join(" · ")}</p>
        <div className="md-content mt-6 overflow-x-auto"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={mdFigureComponents}>{selected.content}</ReactMarkdown></div>
        <div className="mt-6 space-y-6">{questions.map((q, i) => <section key={i}><h3 className="font-semibold">{i + 1}. {q.question}</h3><div className="mt-3 grid gap-2">{q.options.map((option, j) => <Button key={j} variant={answers[i] === j ? "default" : "outline"} disabled={done} className="h-auto justify-start whitespace-normal text-left" onClick={() => setAnswers({ ...answers, [i]: j })}>{option}</Button>)}</div>{done && <p className="mt-3 text-sm text-muted-foreground">{q.explanation}</p>}</section>)}</div>
        {done ? <p role="status" className="mt-6 text-primary">{selected.type === "qcm" ? `Score provisoire : ${questions.filter((q, i) => answers[i] === q.answer_index).length}/${questions.length}. ` : "Ressource terminée. "}{data?.pending.some((p) => p.resourceId === selected.id) ? "En attente de validation au retour d’Internet." : "Résultat synchronisé. Le score validé est disponible dans votre espace élève."}</p> : <Button className="mt-6" disabled={selected.type === "qcm" && (!questions.length || Object.keys(answers).length !== questions.length)} onClick={complete}><CheckCircle2 className="h-4 w-4" />{selected.type === "qcm" ? "Valider mes réponses" : "Marquer comme terminée"}</Button>}
        {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
      </> : <>
        {!data?.resources.length && <p className="mt-8 text-muted-foreground">Aucune ressource enregistrée sur cet appareil.</p>}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">{data?.resources.map((r) => <article key={r.id} className="flex items-start gap-2 rounded-lg border border-border bg-card p-4"><Button variant="ghost" className="h-auto flex-1 justify-start whitespace-normal text-left" onClick={() => { setSelected(r); setDone(false); }}><span><strong className="block">{r.title}</strong><span className="text-xs text-muted-foreground">{r.subject} · {r.level}</span></span></Button><Button size="icon" variant="ghost" aria-label={`Supprimer ${r.title}`} onClick={() => removeOfflineResource(r.id)}><Trash2 className="h-4 w-4" /></Button></article>)}</div>
        {!!data?.resources.length && <Button variant="outline" className="mt-6" onClick={clearOffline}><Trash2 className="h-4 w-4" />Effacer les révisions de cet appareil</Button>}
      </>}
    </main>
  </div>;
}