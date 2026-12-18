import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Camera, Loader2, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { gradeCopy } from "@/lib/grading.functions";
import { Button } from "@/components/ui/button";
import { CorrectionErrors } from "@/components/CorrectionErrors";
import { isUnreadable, UNREADABLE_STUDENT } from "@/lib/copy-quality";

async function compress(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  const context = c.getContext("2d");
  if (!context) throw new Error("Impossible de préparer la photo.");
  context.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c.toDataURL("image/jpeg", 0.85);
}

const STATUS: Record<string, string> = { ia: "corrigée par l'IA", validee: "validée par l'enseignant", modifiee: "revue par l'enseignant" };

export function CopySubmit({ resourceId, classId, userId }: { resourceId: string; classId: string | null; userId: string }) {
  const folder = classId ?? resourceId;
  const qc = useQueryClient();
  const grade = useServerFn(gradeCopy);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [parentId, setParentId] = useState<string | null>(null);
  const { data: subs = [] } = useQuery({
    queryKey: ["my-copies", resourceId],
    queryFn: async () => (await supabase.from("submissions").select("*").eq("resource_id", resourceId).order("created_at", { ascending: false })).data ?? [],
  });

  async function submit() {
    if (!files.length || busy) return;
    setBusy(true);
    try {
      const images = await Promise.all(files.map(compress));
      const paths: string[] = [];
      for (const [i, d] of images.entries()) {
        const path = `${userId}/${folder}/${resourceId}-${Date.now()}-${i}.jpg`;
        const blob = await (await fetch(d)).blob();
        const { error } = await supabase.storage.from("copies").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error(error.message);
        paths.push(path);
      }
      const res = await grade({ data: { resourceId, images, paths, parentId } });
      if (res.legible) toast.success("Copie corrigée !");
      else toast.warning(UNREADABLE_STUDENT, { duration: 10000 });
      setFiles([]);
      setParentId(null);
      qc.invalidateQueries({ queryKey: ["my-copies", resourceId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground"><Camera className="h-5 w-5 text-primary" /> Correction de ma copie</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {parentId ? "Seconde évaluation : photographiez votre nouvelle copie après avoir fait les exercices." : "Photographiez votre copie (1 à 4 pages, bien éclairée) : l'IA lit votre écriture, la compare au corrigé de l'enseignant et vous note sur 20."}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">Conseil : feuille bien à plat, bonne lumière, téléphone au-dessus de la page, texte net avant d'envoyer.</p>
      <input type="file" accept="image/*" multiple className="mt-4 block text-sm" aria-label="Photos de la copie"
        onChange={(e) => { const add = Array.from(e.target.files ?? []); e.target.value = ""; setFiles((p) => [...p, ...add].slice(0, 4)); }} />
      {files.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm text-foreground">
          {files.map((f, i) => <li key={i}>Page {i + 1} : {f.name} <button className="ml-2 text-destructive" onClick={() => setFiles(files.filter((_, j) => j !== i))}>Retirer</button></li>)}
          <li className="text-xs text-muted-foreground">{files.length}/4 pages — vous pouvez ajouter d'autres photos.</li>
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={submit} disabled={busy || !files.length}>
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Correction en cours (≈1 min)…</> : parentId ? "Envoyer ma seconde copie" : "Envoyer ma copie"}
        </Button>
        {parentId && <Button variant="ghost" onClick={() => setParentId(null)}>Annuler</Button>}
      </div>
      {subs.map((s, idx) => (
        <div key={s.id} className="mt-6 border-t border-border pt-4">
          <p className="font-semibold text-foreground">
            {s.attempt > 1 ? `Évaluation n°${s.attempt}` : "Première évaluation"} — Note : {s.teacher_score ?? s.ai_score ?? "en attente"}{(s.teacher_score ?? s.ai_score) != null && "/20"}
            <span className="ml-2 text-xs font-normal text-muted-foreground">{STATUS[s.status] ?? ""} · {new Date(s.created_at).toLocaleDateString("fr-FR")}</span>
          </p>
          {isUnreadable(s) && <p role="alert" className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">{UNREADABLE_STUDENT}</p>}
          {s.teacher_comment && <p className="mt-1 text-sm text-foreground">Enseignant : {s.teacher_comment}</p>}
          <div className="md-content mt-2"><ReactMarkdown remarkPlugins={[remarkGfm]}>{s.ai_feedback ?? ""}</ReactMarkdown></div>
          <CorrectionErrors errors={s.errors} />
          {s.remediation && (
            <details className="mt-3 rounded-lg bg-accent p-3" open={idx === 0}>
              <summary className="cursor-pointer text-sm font-semibold text-foreground">Exercices de remédiation</summary>
              <div className="md-content mt-2"><ReactMarkdown remarkPlugins={[remarkGfm]}>{s.remediation}</ReactMarkdown></div>
            </details>
          )}
          {idx === 0 && !parentId && (
            <Button className="mt-3" variant="outline" size="sm" onClick={() => { setParentId(s.id); window.scrollBy({ top: -9999, behavior: "smooth" }); }}>
              <RotateCcw className="h-4 w-4" /> Seconde évaluation
            </Button>
          )}
        </div>
      ))}
    </section>
  );
}
