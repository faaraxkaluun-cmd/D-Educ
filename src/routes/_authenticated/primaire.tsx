import { ReadAloud } from "@/components/ReadAloud";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Camera, CheckCircle2, Copy as Twin, FileText, Loader2, Upload } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { primaryHelp } from "@/lib/primary.functions";

const LEVELS = ["Préscolaire", "1ère année", "2ème année", "3ème année", "4ème année", "5ème année"];
const SUBJECTS = ["Français", "Mathématiques", "Arabe", "Éveil scientifique", "Éducation islamique", "Histoire-Géographie", "Éducation civique"];

export const Route = createFileRoute("/_authenticated/primaire")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "École de Base — DjibEduc" },
      { name: "description", content: "Photographiez un exercice : correction expliquée ou activité jumelle, du préscolaire à la 5e année." },
      { property: "og:title", content: "École de Base — DjibEduc" },
      { property: "og:description", content: "Correction expliquée et activité jumelle pour l'école de base à Djibouti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrimaryPage,
});

// Réduit chaque photo (max 1280 px, JPEG) pour limiter l'envoi.
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * s; c.height = img.height * s;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function PrimaryPage() {
  const help = useServerFn(primaryHelp);
  const [level, setLevel] = useState(LEVELS[1]!);
  const [subject, setSubject] = useState(SUBJECTS[0]!);
  const [images, setImages] = useState<string[]>([]);
  const [docText, setDocText] = useState("");
  const [docNames, setDocNames] = useState<string[]>([]);
  const [busy, setBusy] = useState<"" | "correct" | "twin">("");
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState("");

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setReading(true);
    try {
      const imgs: string[] = []; const texts: string[] = []; const names: string[] = [];
      for (const f of Array.from(files)) {
        const n = f.name.toLowerCase();
        if (n.endsWith(".docx")) {
          const mammoth = await import("mammoth");
          texts.push((await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value); names.push(f.name);
        } else if (n.endsWith(".doc")) {
          toast.error("Format .doc ancien : enregistrez le fichier en .docx ou PDF.");
        } else if (f.type === "application/pdf" || n.endsWith(".pdf")) {
          const { pdfToImage } = await import("@/lib/pdf-to-image");
          imgs.push(await pdfToImage(f)); names.push(f.name);
        } else if (f.type.startsWith("image/")) {
          imgs.push(await shrink(f));
        }
      }
      setImages((p) => [...p, ...imgs].slice(0, 4));
      if (texts.length) setDocText((p) => [p, ...texts].filter(Boolean).join("\n\n").slice(0, 20000));
      setDocNames((p) => [...p, ...names]);
      setResult("");
    } catch { toast.error("Impossible de lire ce fichier."); }
    finally { setReading(false); }
  }

  function clearAll() { setImages([]); setDocText(""); setDocNames([]); setResult(""); }

  async function run(mode: "correct" | "twin") {
    if (!images.length && !docText.trim()) { toast.error("Ajoutez d'abord une photo ou un document."); return; }
    setBusy(mode); setResult("");
    try {
      const r = await help({ data: { mode, level, subject, images, text: docText || undefined } });
      setResult(r.text);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally { setBusy(""); }
  }

  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`;
  const box = "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-primary/50 bg-card p-5 text-center";

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="text-2xl font-bold text-foreground">École de Base</h1>
        <p className="mt-1 text-sm text-muted-foreground">Du préscolaire à la 5ème année : photographiez ou importez l'exercice, l'IA corrige ou prépare une activité jumelle.</p>

        <h2 className="mt-5 text-sm font-semibold text-foreground">Niveau</h2>
        <div className="mt-2 flex flex-wrap gap-2">{LEVELS.map((l) => <button key={l} className={chip(l === level)} onClick={() => setLevel(l)}>{l}</button>)}</div>
        <h2 className="mt-4 text-sm font-semibold text-foreground">Matière</h2>
        <div className="mt-2 flex flex-wrap gap-2">{SUBJECTS.map((s) => <button key={s} className={chip(s === subject)} onClick={() => setSubject(s)}>{s}</button>)}</div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <label className={box}>
            <Camera className="h-9 w-9 text-primary" />
            <span className="font-semibold text-foreground">Prendre une photo</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
          </label>
          <label className={box}>
            <Upload className="h-9 w-9 text-primary" />
            <span className="font-semibold text-foreground">Importer photos, Word ou PDF</span>
            <span className="text-xs text-muted-foreground">Galerie, .docx, .pdf (4 images max)</span>
            <input type="file" accept="image/*,.pdf,application/pdf,.docx,.doc" multiple className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
        {reading && <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Lecture du fichier…</p>}
        {images.length > 0 && <div className="mt-3 flex gap-2 overflow-x-auto">{images.map((src, i) => <img key={i} src={src} alt={`Page ${i + 1}`} className="h-24 rounded-lg border border-border object-cover" />)}</div>}
        {docNames.length > 0 && <ul className="mt-2 space-y-1 text-sm text-foreground">{docNames.map((n, i) => <li key={i} className="flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />{n}</li>)}</ul>}
        {(images.length > 0 || docText) && <button className="mt-2 text-sm text-destructive" onClick={clearAll}>Tout retirer</button>}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Button size="lg" disabled={!!busy} onClick={() => run("correct")}>
            {busy === "correct" ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <CheckCircle2 className="mr-2 h-5 w-5" />}Corriger &amp; expliquer
          </Button>
          <Button size="lg" variant="secondary" disabled={!!busy} onClick={() => run("twin")}>
            {busy === "twin" ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Twin className="mr-2 h-5 w-5" />}Activité jumelle
          </Button>
        </div>

        {result && <div className="md-content mt-6 rounded-2xl border border-border bg-card p-5"><div className="mb-3"><ReadAloud text={result} label="Écouter la correction" /></div><ReactMarkdown remarkPlugins={[remarkGfm]}>{result}</ReactMarkdown></div>}
      </main>
    </div>
  );
}
