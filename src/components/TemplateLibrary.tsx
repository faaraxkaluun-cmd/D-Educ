import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { extractTemplateText } from "@/lib/templates.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type Template = { id: string; title: string; subject: string | null; level: string | null; is_national: boolean; owner_id: string };

export function useTemplates() {
  return useQuery({
    queryKey: ["exam-templates"],
    queryFn: async () => {
      const { data } = await supabase.from("exam_templates").select("id,title,subject,level,is_national,owner_id")
        .order("is_national", { ascending: false }).order("created_at", { ascending: false });
      return (data ?? []) as Template[];
    },
  });
}

function readDataUrl(f: File) {
  return new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(f); });
}

export function TemplateLibrary({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const extract = useServerFn(extractTemplateText);
  const { data: list = [] } = useTemplates();
  const [me, setMe] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(""); const [subject, setSubject] = useState(""); const [level, setLevel] = useState("");
  const [content, setContent] = useState(""); const [national, setNational] = useState(false); const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMe(userId);
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }).then(({ data: ok }) => setIsAdmin(!!ok));
  }, [userId]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) { toast.error("Fichier trop volumineux (max 10 Mo)."); return; }
    setBusy(true);
    try {
      if (/\.docx$/i.test(f.name)) { const mammoth = await import("mammoth"); setContent((await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value); }
      else if (f.type.startsWith("text/")) setContent(await f.text());
      else { const { isPdf, pdfToImage } = await import("@/lib/pdf-to-image"); const url = isPdf(f) ? await pdfToImage(f) : await readDataUrl(f); const r = await extract({ data: { fileDataUrl: url } }); setContent(r.text); toast.success("Sujet lu. Vérifiez le texte puis enregistrez."); }
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    } catch (e: any) { toast.error(e.message ?? "Erreur"); } finally { setBusy(false); }
  }

  async function save() {
    if (!title.trim() || content.trim().length < 30) { toast.error("Ajoutez un titre et le texte du sujet."); return; }
    const { error } = await supabase.from("exam_templates").insert({ title: title.trim(), subject: subject || null, level: level || null, content, is_national: isAdmin && national });
    if (error) { toast.error(error.message); return; }
    toast.success("Modèle enregistré !");
    setTitle(""); setSubject(""); setLevel(""); setContent(""); setNational(false); setOpen(false);
    qc.invalidateQueries({ queryKey: ["exam-templates"] });
  }

  async function remove(id: string) {
    if (!confirm("Supprimer ce modèle ?")) return;
    await supabase.from("exam_templates").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["exam-templates"] });
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Sujets modèles</h2>
        <button className="text-sm font-medium text-primary" onClick={() => setOpen(!open)}>{open ? "Fermer" : "+ Ajouter"}</button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">L'IA suivra la présentation et le barème du modèle choisi.</p>
      {open && (
        <div className="mt-3 space-y-2 rounded-xl border border-border bg-card p-3">
          <Input placeholder="Titre (ex : Bac SVT 2024)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Matière" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <Input placeholder="Niveau" value={level} onChange={(e) => setLevel(e.target.value)} />
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border p-2 text-xs text-muted-foreground hover:bg-accent">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-primary" />}
            {busy ? "Lecture du sujet…" : "Importer un PDF ou une photo"}
            <input type="file" className="hidden" accept=".pdf,image/*,.txt,.md,.docx" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <Textarea className="min-h-32 text-xs" placeholder="…ou collez le texte du sujet" value={content} onChange={(e) => setContent(e.target.value)} />
          {isAdmin && (
            <label className="flex items-center gap-2 text-xs text-foreground">
              <input type="checkbox" checked={national} onChange={(e) => setNational(e.target.checked)} /> Modèle national (visible par tous les enseignants)
            </label>
          )}
          <Button className="w-full" onClick={save} disabled={busy}>Enregistrer le modèle</Button>
        </div>
      )}
      <div className="mt-3 space-y-2">
        {list.length === 0 && <p className="text-sm text-muted-foreground">Aucun modèle pour l'instant.</p>}
        {list.map((t) => (
          <div key={t.id} className="flex items-start justify-between gap-2 rounded-xl border border-border bg-card p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{t.title}</p>
              <p className="text-xs text-muted-foreground">{t.is_national ? "National" : "Personnel"}{t.subject ? ` · ${t.subject}` : ""}{t.level ? ` · ${t.level}` : ""}</p>
            </div>
            {(t.owner_id === me || isAdmin) && <button onClick={() => remove(t.id)} aria-label="Supprimer" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>}
          </div>
        ))}
      </div>
    </div>
  );
}
