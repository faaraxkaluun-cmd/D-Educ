import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CorrectionErrors } from "@/components/CorrectionErrors";
import { isUnreadable, UNREADABLE_TEACHER } from "@/lib/copy-quality";

const STATUS: Record<string, string> = { ia: "À valider", validee: "Validée", modifiee: "Modifiée" };

export function ClassCopies({ classId, names }: { classId: string; names: Record<string, string> }) {
  const qc = useQueryClient();
  const { data: subs = [] } = useQuery({
    queryKey: ["class-copies", classId],
    queryFn: async () => (await supabase.from("submissions").select("*, resources(title)").eq("class_id", classId).order("created_at", { ascending: false })).data ?? [],
  });
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-foreground">Copies corrigées</h2>
      {subs.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Aucune copie envoyée pour l'instant.</p>}
      <div className="mt-4 space-y-3">
        {subs.map((s) => <CopyRow key={s.id} s={s as any} name={names[s.student_id] ?? "Élève"} onSaved={() => qc.invalidateQueries({ queryKey: ["class-copies", classId] })} />)}
      </div>
    </section>
  );
}

function CopyRow({ s, name, onSaved }: { s: any; name: string; onSaved: () => void }) {
  const [score, setScore] = useState(String(s.teacher_score ?? s.ai_score ?? ""));
  const [comment, setComment] = useState(s.teacher_comment ?? "");
  const [open, setOpen] = useState(false);
  const [urls, setUrls] = useState<string[]>([]);

  async function toggle() {
    setOpen(!open);
    if (!open && !urls.length && s.photos.length) {
      const { data } = await supabase.storage.from("copies").createSignedUrls(s.photos, 3600);
      setUrls((data ?? []).map((d) => d.signedUrl).filter(Boolean) as string[]);
    }
  }
  async function save(validate: boolean) {
    if (validate && s.ai_score == null) return;
    if (!validate && !score.trim()) { toast.error("Saisissez une note entre 0 et 20."); return; }
    const n = validate ? Number(s.ai_score) : Number(score);
    if (Number.isNaN(n) || n < 0 || n > 20) { toast.error("Note entre 0 et 20"); return; }
    const status = validate || (s.ai_score != null && n === Number(s.ai_score)) ? "validee" : "modifiee";
    const { error } = await supabase.from("submissions").update({ teacher_score: n, teacher_comment: comment || null, status }).eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "validee" ? "Correction validée" : "Note modifiée");
    onSaved();
  }
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-foreground">
          <b>{name}</b> · {s.resources?.title} {s.attempt > 1 && `· essai ${s.attempt}`} · IA : {s.ai_score == null ? "photo illisible" : `${s.ai_score}/20`}
          {s.teacher_score != null && ` · Enseignant : ${s.teacher_score}/20`} · <span className="text-muted-foreground">{STATUS[s.status]}</span> · {new Date(s.created_at).toLocaleDateString("fr-FR")}
        </p>
        <Button size="sm" variant="outline" onClick={toggle}>{open ? "Fermer" : "Voir"}</Button>
      </div>
      {isUnreadable(s) && <p role="alert" className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">{UNREADABLE_TEACHER}</p>}
      {open && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">{urls.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Copie" className="h-32 rounded-md border border-border" /></a>)}</div>
          {s.transcription && (
            <details className="rounded-lg bg-accent p-3 text-sm"><summary className="cursor-pointer font-semibold text-foreground">Transcription par l'IA</summary><p className="mt-2 whitespace-pre-wrap text-muted-foreground">{s.transcription}</p></details>
          )}
          <div className="md-content text-sm"><ReactMarkdown remarkPlugins={[remarkGfm]}>{s.ai_feedback ?? ""}</ReactMarkdown></div>
          <CorrectionErrors errors={s.errors} />
          <div className="flex flex-wrap gap-2">
            <Input className="w-24" type="number" min={0} max={20} step={0.5} value={score} onChange={(e) => setScore(e.target.value)} aria-label="Note" />
            <Input className="flex-1" placeholder="Commentaire (facultatif)" value={comment} onChange={(e) => setComment(e.target.value)} />
            {s.ai_score != null && <Button size="sm" variant="outline" onClick={() => save(true)}>Valider la note IA</Button>}
            <Button size="sm" onClick={() => save(false)}>Enregistrer ma note</Button>
          </div>
        </div>
      )}
    </div>
  );
}
