import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { toast } from "sonner";
import { Loader2, Video } from "lucide-react";
import { boardExplain } from "@/lib/tutor.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Res = Awaited<ReturnType<typeof boardExplain>>;
const Md = ({ t }: { t: string }) => <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{t}</ReactMarkdown>;

export function Board({ resourceId }: { resourceId: string }) {
  const run = useServerFn(boardExplain);
  const [q, setQ] = useState("");
  const [r, setR] = useState<Res | null>(null);
  const [v, setV] = useState(0);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const go = async () => {
    setLoading(true);
    try { setR(await run({ data: { resourceId, question: q } })); setV(0); setPicked({}); }
    catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  };
  const vid = r?.videos[v];
  return (
    <section className="rounded-xl border bg-card p-4 space-y-3">
      <h2 className="font-semibold flex items-center gap-2"><Video className="h-5 w-5 text-primary" /> Capsule vidéo du cours</h2>
      <div className="flex gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quelle notion veux-tu voir en vidéo ?" />
        <Button onClick={go} disabled={loading || q.trim().length < 3}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Voir"}</Button>
      </div>
      {r && (
        <div className="space-y-4">
          {vid ? (
            <>
              <div className="aspect-video w-full overflow-hidden rounded-lg bg-muted">
                <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${vid.id}?rel=0`} title={vid.title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />
              </div>
              {r.videos.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {r.videos.map((x, k) => <Button key={x.id} size="sm" variant={k === v ? "default" : "outline"} onClick={() => setV(k)}>Vidéo {k + 1}</Button>)}
                </div>
              )}
            </>
          ) : (
            <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(r.search)}`}>Voir les vidéos sur YouTube</a>
          )}
          {r.points.length > 0 && (
            <div><h3 className="font-semibold mb-1">À retenir</h3><ul className="list-disc pl-5 prose prose-sm max-w-none">{r.points.map((p, k) => <li key={k}><Md t={p} /></li>)}</ul></div>
          )}
          {r.tip && <div className="rounded-lg border-l-4 border-primary bg-muted p-3 prose prose-sm max-w-none"><strong>Réflexe examen : </strong><Md t={r.tip} /></div>}
          {r.quiz.map((x, k) => (
            <div key={k} className="space-y-2">
              <div className="font-medium prose prose-sm max-w-none"><Md t={`${k + 1}. ${x.q}`} /></div>
              <div className="grid gap-2">
                {x.options.map((o, n) => {
                  const done = picked[k] !== undefined;
                  const variant = !done ? "outline" : n === x.answer ? "default" : picked[k] === n ? "destructive" : "outline";
                  return <Button key={n} variant={variant} className="h-auto justify-start whitespace-normal text-left" disabled={done} onClick={() => setPicked({ ...picked, [k]: n })}><Md t={o} /></Button>;
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
