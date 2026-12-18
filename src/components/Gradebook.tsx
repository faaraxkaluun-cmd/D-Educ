import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { buildGradebook, type GbMember, type GbProgress, type GbResource } from "@/lib/gradebook";
import { classReport } from "@/lib/report.functions";

export function Gradebook({ classId, members, res, prog }: { classId: string; members: GbMember[]; res: GbResource[]; prog: GbProgress[] }) {
  const { data: subs = [] } = useQuery({
    queryKey: ["class-copies", classId, "marks"],
    queryFn: async () => (await supabase.from("submissions").select("student_id,resource_id,attempt,ai_score,teacher_score").eq("class_id", classId)).data ?? [],
  });
  const g = buildGradebook(members, res, prog, subs);
  const gen = useServerFn(classReport);
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const fmt = (n: number | null) => (n == null ? "—" : n.toLocaleString("fr-FR"));

  async function run() {
    setLoading(true);
    try { setReport((await gen({ data: { classId } })).report); }
    catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  }

  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-foreground">Carnet de notes (/20)</h2>
      <p className="mt-1 text-sm text-muted-foreground">Rempli automatiquement : QCM et exercices, puis copies corrigées (votre note en priorité).</p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="p-3">Élève</th>
              {res.map((r) => <th key={r.id} className="p-3 font-medium" title={r.title}>{r.title.slice(0, 22)}</th>)}
              <th className="p-3">Moyenne</th>
            </tr>
          </thead>
          <tbody>
            {g.rows.length === 0 && <tr><td className="p-3 text-muted-foreground" colSpan={99}>Aucun élève.</td></tr>}
            {g.rows.map((r) => (
              <tr key={r.student_id} className="border-b border-border">
                <td className="p-3 font-medium text-foreground">{r.display_name}</td>
                {r.marks.map((m, i) => <td key={i} className={`p-3 ${m != null && m < 10 ? "text-destructive" : "text-foreground"}`}>{fmt(m)}</td>)}
                <td className="p-3 font-semibold text-primary">{fmt(r.average)}</td>
              </tr>
            ))}
            <tr className="bg-accent/50">
              <td className="p-3 font-semibold text-foreground">Moyenne classe</td>
              {g.columnAverages.map((m, i) => <td key={i} className="p-3 font-semibold text-foreground">{fmt(m)}</td>)}
              <td className="p-3 font-bold text-primary">{fmt(g.classAverage)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground">Bilan pédagogique IA</h3>
            <p className="text-sm text-muted-foreground">Notions acquises, notions à consolider en classe et élèves à accompagner.</p>
          </div>
          <Button onClick={run} disabled={loading}>
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Analyse…</> : <><Sparkles className="h-4 w-4" /> {report ? "Actualiser le bilan" : "Générer le bilan"}</>}
          </Button>
        </div>
        {report && <div className="md-content mt-4 text-sm"><ReactMarkdown remarkPlugins={[remarkGfm]}>{report}</ReactMarkdown></div>}
      </div>
    </section>
  );
}
