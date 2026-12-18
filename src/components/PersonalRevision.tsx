import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Camera, Loader2, Upload, Wand2, X } from "lucide-react";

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
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateResource } from "@/lib/resources.functions";
import { FREE_MONTHLY_LIMIT, monthStart } from "@/lib/plans";
import { personalRevisionSchema } from "@/lib/personal-revision";
import { chaptersFor, REVISION_LEVELS, REVISION_SUBJECTS } from "@/lib/chapters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TYPE_LABELS } from "./AppHeader";

export function PersonalRevision({ userId }: { userId: string }) {
  const generate = useServerFn(generateResource);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [type, setType] = useState("fiche");
  const [subject, setSubject] = useState("SVT");
  const [level, setLevel] = useState("Terminale S");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [docText, setDocText] = useState("");
  const [names, setNames] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  useEffect(() => {
    const on = () => { if (window.location.hash === "#devoir") setType("devoir"); };
    on(); window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setReading(true);
    try {
      const imgs: string[] = []; const texts: string[] = []; const nm: string[] = [];
      for (const f of Array.from(files)) {
        const n = f.name.toLowerCase();
        if (n.endsWith(".docx")) {
          const mammoth = await import("mammoth");
          texts.push((await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value); nm.push(f.name);
        } else if (n.endsWith(".doc")) toast.error("Format .doc ancien : enregistrez-le en .docx ou PDF.");
        else if (f.type === "application/pdf" || n.endsWith(".pdf")) {
          const { pdfToImage } = await import("@/lib/pdf-to-image");
          imgs.push(await pdfToImage(f)); nm.push(f.name);
        } else if (f.type.startsWith("image/")) imgs.push(await shrink(f));
      }
      setImages((p) => [...p, ...imgs].slice(0, 5));
      if (texts.length) setDocText((p) => [p, ...texts].filter(Boolean).join("\n\n").slice(0, 20000));
      setNames((p) => [...p, ...nm]);
    } catch { toast.error("Impossible de lire ce fichier."); }
    finally { setReading(false); }
  }
  const { data, error } = useQuery({
    queryKey: ["resources", "personal", userId],
    queryFn: async () => {
      const [rows, usage, coverage] = await Promise.all([
        supabase.from("resources").select("id,title,type,subject,level").eq("owner_id", userId).is("class_id", null).order("created_at", { ascending: false }),
        supabase.from("resources").select("id", { count: "exact", head: true }).eq("owner_id", userId).gte("created_at", monthStart()),
        supabase.rpc("is_covered", { _user: userId }),
      ]);
      if (rows.error || usage.error || coverage.error) throw new Error("Impossible de charger vos révisions.");
      return { rows: rows.data ?? [], count: usage.count ?? 0, covered: coverage.data };
    },
  });
  return (
    <section className="mt-8 border-t border-border pt-8">
      <h2 className="text-xl font-semibold text-foreground">Atelier personnel de révision</h2>
      <button id="devoir" type="button" onClick={() => setType("devoir")} className={`scroll-mt-20 mt-4 flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${type === "devoir" ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
        <span className="rounded-xl bg-primary p-2 text-primary-foreground"><Camera className="h-5 w-5" /></span>
        <span><span className="block font-semibold text-foreground">Corriger mon devoir à la maison</span><span className="block text-xs text-muted-foreground">Photographiez vos exercices : correction détaillée et guidée, étape par étape.</span></span>
      </button>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        {data && <span>{data.covered ? "Accès Pro actif" : `${data.count} / ${FREE_MONTHLY_LIMIT} ressources ce mois-ci`}</span>}
        <Link to="/abonnement" className="text-primary underline">Mon abonnement</Link>
      </div>
      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault();
        if (loading) return;
        const hasSupport = images.length > 0 || !!docText.trim();
        if (type === "devoir" && !hasSupport) { toast.error("Photographiez ou importez votre devoir."); return; }
        const text = [topic.trim() || (hasSupport ? (type === "devoir" ? "Correction de mon devoir" : "Entraînement sur le support importé") : ""), docText.trim() ? `SUPPORT DE L'ÉLÈVE (crée l'entraînement uniquement à partir de ce support) :\n${docText}` : hasSupport ? "Crée l'entraînement uniquement à partir des images jointes (support de l'élève)." : ""].filter(Boolean).join("\n\n");
        const parsed = personalRevisionSchema.safeParse({ type, subject, level, text });
        if (!parsed.success) { toast.error("Précisez la matière, le niveau et un thème ou un support."); return; }
        setLoading(true);
        try {
          const result = await generate({ data: { ...parsed.data, fileDataUrl: images[0], extraImages: images.slice(1) } });
          setImages([]); setDocText(""); setNames([]);
          await qc.invalidateQueries({ queryKey: ["resources", "personal", userId] });
          await navigate({ to: "/ressource/$id", params: { id: result.id } });
        } catch (e) { toast.error(e instanceof Error ? e.message : "La génération a échoué."); }
        finally { setLoading(false); }
      }}>
        <div><Label htmlFor="revision-subject">Matière</Label><Select value={subject} onValueChange={setSubject}><SelectTrigger id="revision-subject"><SelectValue /></SelectTrigger><SelectContent>{REVISION_SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
        <div><Label htmlFor="revision-level">Niveau / filière</Label><Select value={level} onValueChange={setLevel}><SelectTrigger id="revision-level"><SelectValue /></SelectTrigger><SelectContent>{REVISION_LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div><Label htmlFor="revision-type">Ressource</Label><Select value={type} onValueChange={setType}><SelectTrigger id="revision-type"><SelectValue /></SelectTrigger><SelectContent>{["devoir", "cours", "fiche", "exercices", "qcm", "bac"].map((t) => <SelectItem key={t} value={t}>{TYPE_LABELS[t]}</SelectItem>)}</SelectContent></Select></div>
        {chaptersFor(subject, level).length > 0 && <div><Label htmlFor="revision-chapter">Chapitre du programme</Label><select id="revision-chapter" value={chaptersFor(subject, level).includes(topic) ? topic : ""} onChange={(e) => setTopic(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm"><option value="">— Choisir un chapitre ou écrire ci-dessous —</option>{chaptersFor(subject, level).map((c, i) => <option key={c} value={c}>{i + 1}. {c}</option>)}</select></div>}
        <div className={chaptersFor(subject, level).length > 0 ? "sm:col-span-2" : ""}><Label htmlFor="revision-topic">Thème à travailler</Label><Input id="revision-topic" maxLength={4000} placeholder="Ex. La génétique (facultatif avec un support)" value={topic} onChange={(e) => setTopic(e.target.value)} /></div>
        <div className="sm:col-span-2 rounded-lg border border-dashed border-primary/50 bg-card p-4">
          <p className="text-sm font-semibold text-foreground">Mon support de travail (facultatif)</p>
          <p className="text-xs text-muted-foreground">Photo, PDF ou Word (.docx) : l'exercice ou le QCM sera fait sur ce support précis. Jusqu'à 5 images/pages.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground"><Camera className="h-4 w-4 text-primary" />Prendre une photo<input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} /></label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground"><Upload className="h-4 w-4 text-primary" />Importer un fichier<input type="file" multiple accept="image/*,.pdf,application/pdf,.docx" className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} /></label>
            {(images.length > 0 || docText) && <Button type="button" variant="ghost" size="sm" onClick={() => { setImages([]); setDocText(""); setNames([]); }}><X className="h-4 w-4" />Retirer</Button>}
          </div>
          {reading && <p className="mt-2 text-xs text-muted-foreground">Lecture du fichier…</p>}
          {images.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{images.map((src, i) => <img key={i} src={src} alt={`Support ${i + 1}`} className="h-16 w-16 rounded border border-border object-cover" />)}</div>}
          {names.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{names.join(", ")}</p>}
        </div>
        <Button className="sm:col-span-2" disabled={loading || reading || (!topic.trim() && !images.length && !docText.trim()) || !!error || (data && !data.covered && data.count >= FREE_MONTHLY_LIMIT)} type="submit">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{loading ? (type === "devoir" ? "Correction en cours…" : "Préparation…") : type === "devoir" ? "Corriger mon devoir" : "Créer ma révision"}</Button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error.message}</p>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data?.rows.map((r) => <Link key={r.id} to="/ressource/$id" params={{ id: r.id }} className="rounded-lg border border-border bg-card p-4"><span className="text-xs font-medium text-primary">{TYPE_LABELS[r.type]}</span><h3 className="mt-1 font-semibold text-foreground">{r.title}</h3><p className="mt-1 text-sm text-muted-foreground">{[r.subject, r.level].filter(Boolean).join(" · ")}</p></Link>)}
      </div>
    </section>
  );
}