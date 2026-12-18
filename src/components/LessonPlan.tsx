import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, Loader2, Upload, Wand2 } from "lucide-react";
import { generateLessonPlan } from "@/lib/lesson-plan.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

async function readAny(f: File): Promise<{ text?: string; images?: string[] }> {
  const n = f.name.toLowerCase();
  if (n.endsWith(".doc")) throw new Error("Ancien format .doc : enregistrez-le en .docx.");
  if (n.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return { text: (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value };
  }
  if (f.type.startsWith("text/")) return { text: await f.text() };
  const { isPdf, pdfToImage } = await import("@/lib/pdf-to-image");
  if (isPdf(f)) return { images: [await pdfToImage(f)] };
  return { images: [await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(f); })] };
}

export function LessonPlan() {
  const gen = useServerFn(generateLessonPlan);
  const [model, setModel] = useState("");
  const [sequence, setSequence] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [downloading, setDownloading] = useState(false);

  const load = async (files: FileList | null, target: "model" | "seq") => {
    for (const f of Array.from(files ?? [])) {
      try {
        const r = await readAny(f);
        if (target === "model") { if (r.text) setModel(r.text); else toast.error("Pour le modèle, utilisez Word ou texte."); }
        else { if (r.text) setSequence((s) => (s ? s + "\n\n" : "") + r.text); if (r.images) { const added = r.images; setImages((im) => [...im, ...added].slice(0, 5)); } }
      } catch (e) { toast.error((e as Error).message); }
    }
  };

  const run = async () => {
    setBusy(true);
    try { setResult((await gen({ data: { model, sequence, images } })).text); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  const download = async () => {
    setDownloading(true);
    try {
      const { lessonPlanToBlob } = await import("@/lib/lesson-plan-docx");
      const blob = await lessonPlanToBlob(result);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fiche-pedagogique.docx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Le téléchargement Word a échoué. Réessayez.");
    } finally {
      setDownloading(false);
    }
  };

  const fileBtn = (t: "model" | "seq", accept: string) => (
    <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground">
      <Upload className="h-4 w-4 text-primary" />Importer
      <input type="file" multiple={t === "seq"} accept={accept} className="hidden" onChange={(e) => { load(e.target.files, t); e.target.value = ""; }} />
    </label>
  );

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground">Fiche pédagogique</h2>
      <p className="mt-1 text-sm text-muted-foreground">La fiche suit votre modèle et utilise uniquement le contenu de votre séquence, sans rien inventer.</p>
      <div className="mt-4 grid gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><Label>Votre modèle (facultatif)</Label>{fileBtn("model", ".docx,.txt,.md")}</div>
          <Textarea rows={8} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Collez ou importez votre modèle de fiche (Word)…" />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><Label>Votre séquence</Label>{fileBtn("seq", ".docx,.pdf,image/*,.txt")}</div>
          <Textarea rows={8} value={sequence} onChange={(e) => setSequence(e.target.value)} placeholder="Collez ou importez la séquence (Word, PDF, photos)…" />
          {images.length > 0 && <p className="text-xs text-muted-foreground">{images.length} image(s) jointe(s) <Button type="button" variant="link" size="sm" onClick={() => setImages([])}>Retirer</Button></p>}
        </div>
      </div>
      <Button className="mt-4" onClick={run} disabled={busy || (!sequence.trim() && !images.length)}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}Générer la fiche
      </Button>
      {result && (
        <div className="mt-4 space-y-3">
          <Textarea aria-label="Fiche pédagogique générée" rows={14} value={result} onChange={(e) => setResult(e.target.value)} />
          <Button onClick={download} disabled={downloading || !result.trim()}>{downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}Télécharger en Word</Button>
        </div>
      )}
    </section>
  );
}
