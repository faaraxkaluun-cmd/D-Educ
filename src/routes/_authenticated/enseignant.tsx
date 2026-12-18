import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Trash2, Upload, Wand2, School, BookOpen, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateResource } from "@/lib/resources.functions";
import { AppHeader, TYPE_LABELS } from "@/components/AppHeader";
import { isPro } from "@/lib/plans";
import { chaptersFor } from "@/lib/chapters";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TemplateLibrary, useTemplates } from "@/components/TemplateLibrary";
import { LessonPlan } from "@/components/LessonPlan";
import { TeacherGames } from "@/components/games/TeacherGames";

export const Route = createFileRoute("/_authenticated/enseignant")({
  staticData: { sitemap: false },
  beforeLoad: ({ context }) => {
    if (context.user.user_metadata?.["role"] === "eleve") throw redirect({ to: "/eleve" });
  },
  head: () => ({
    meta: [
      { title: "Espace Enseignant — DjibEduc" },
      { name: "description", content: "Importez vos documents et générez cours, QCM, exercices et sujets type Bac." },
      { property: "og:title", content: "Espace Enseignant — DjibEduc" },
      { property: "og:description", content: "Générez des ressources pédagogiques adaptées au programme de Djibouti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeacherPage,
});

const isWord = (f: File) => /\.docx?$/i.test(f.name);
async function readFile(f: File): Promise<string | { text: string }> {
  if (isWord(f)) {
    if (/\.doc$/i.test(f.name)) throw new Error("Ancien format .doc : enregistrez-le en .docx puis réessayez.");
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
  }
  const { isPdf, pdfToImage, pdfToText } = await import("@/lib/pdf-to-image");
  if (isPdf(f)) { const t = await pdfToText(f); return t ? { text: t } : pdfToImage(f); }
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    if (f.type.startsWith("text/")) r.readAsText(f); else r.readAsDataURL(f);
  });
}

function TeacherPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const gen = useServerFn(generateResource);
  const { user } = Route.useRouteContext();
  const [type, setType] = useState<keyof typeof TYPE_LABELS>("cours");
  const [text, setText] = useState("");
  const [chapter, setChapter] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const file = files[0] ?? null;
  const [level, setLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [docs, setDocs] = useState<{ title: string; text: string; file: File | null }[]>([]);
  const [mod, setMod] = useState({ duration: "", coefficient: "", calculator: "" as "" | "autorisee" | "interdite", total: "", notes: "" });
  const setDoc = (i: number, p: Partial<{ title: string; text: string; file: File | null }>) =>
    setDocs((ds) => ds.map((d, j) => (j === i ? { ...d, ...p } : d)));
  const { data: templates = [] } = useTemplates();
  const { data: sub } = useQuery({
    queryKey: ["my-subscription", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("subscriptions").select("plan,pro_until").eq("user_id", user.id).maybeSingle();
      return data;
    },
  });
  useEffect(() => {
    const ch = supabase.channel("my-sub").on("postgres_changes", { event: "*", schema: "public", table: "subscriptions", filter: `user_id=eq.${user.id}` },
      () => qc.invalidateQueries({ queryKey: ["my-subscription", user.id] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc, user.id]);
  const { data: mine = [], error: resourcesError } = useQuery({
    queryKey: ["my-resources", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("resources").select("id,title,type,subject,level,created_at")
        .eq("owner_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [classId, setClassId] = useState("");
  const [newClass, setNewClass] = useState("");
  const { data: classes = [], error: classesError } = useQuery({
    queryKey: ["my-classes", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("classes").select("id,name,join_code")
        .eq("teacher_id", user.id).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  useEffect(() => { const first = classes[0]; if (!classId && first) setClassId(first.id); }, [classes, classId]);

  async function createClass() {
    const name = newClass.trim();
    if (!name) { toast.error("Donnez un nom à la classe."); return; }
    const { data, error } = await supabase.from("classes").insert({ name }).select("id").single();
    if (error) { toast.error(error.message); return; }
    setNewClass("");
    setClassId(data.id);
    toast.success("Classe créée !");
    qc.invalidateQueries({ queryKey: ["my-classes"] });
  }

  async function submit() {
    if (loading) return;
    if (!classId) { toast.error("Créez ou choisissez d'abord une classe."); return; }
    const filled = docs.filter((d) => d.text.trim() || d.file);
    if (!text.trim() && !file && filled.length === 0) { toast.error("Ajoutez un texte, un fichier ou un document."); return; }
    if (files.some((f) => f.size > 10 * 1024 * 1024)) { toast.error("Fichier trop volumineux (max 10 Mo)."); return; }
    const total = filled.reduce((s, d) => s + (d.file?.size ?? 0), 0) + files.reduce((s, f) => s + f.size, 0);
    if (total > 10 * 1024 * 1024) { toast.error("Documents trop volumineux (10 Mo au total)."); return; }
    setLoading(true);
    try {
      let fileDataUrl: string | undefined;
      let extra = "";
      const extraImages: string[] = [];
      for (const f of files) {
        const c = await readFile(f);
        if (typeof c !== "string") extra = [extra, `CHAPITRE IMPORTÉ « ${f.name} » (texte intégral, toutes les pages) :\n${c.text}`].filter(Boolean).join("\n\n");
        else if (f.type.startsWith("text/") || isWord(f)) extra = [extra, c].filter(Boolean).join("\n\n");
        else if (!fileDataUrl) fileDataUrl = c; else extraImages.push(c);
      }
      const documents = await Promise.all(filled.map(async (d) => {
        let t = d.text; let f: string | undefined;
        if (d.file) { const c = await readFile(d.file); if (typeof c !== "string") t = [t, c.text].filter(Boolean).join("\n\n").slice(0, 30000); else if (d.file.type.startsWith("text/") || isWord(d.file)) t = [t, c].filter(Boolean).join("\n\n"); else f = c; }
        return { title: d.title || undefined, text: t || undefined, fileDataUrl: f };
      }));
      const r = await gen({ data: { classId, type: type as any, text: [chapter && chaptersFor(subject, level).includes(chapter) ? `Chapitre officiel : ${chapter}` : "", text, extra].filter(Boolean).join("\n\n").slice(0, 60000) || undefined, fileDataUrl, extraImages, level: level || undefined, subject: subject || undefined, templateId: templateId || undefined, documents, modalities: mod } });
      toast.success("Ressource générée !");
      qc.invalidateQueries({ queryKey: ["my-resources"] });
      navigate({ to: "/ressource/$id", params: { id: r.id } });
    } catch (e: any) {
      toast.error(e.message ?? "Erreur");
    } finally { setLoading(false); }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer cette ressource ?")) return;
    await supabase.from("resources").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["my-resources"] });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader right={<><Link to="/abonnement" className="text-primary">Abonnement</Link><Button variant="ghost" onClick={async () => { await supabase.auth.signOut(); qc.clear(); navigate({ to: "/" }); }}>Déconnexion</Button></>} />
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <section className="relative overflow-hidden rounded-[22px] bg-deep p-6 text-primary-foreground shadow-soft sm:p-8">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-teal/30 blur-2xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Bonjour, Professeur !</h1>
              <p className="mt-1 text-primary-foreground/80">Préparez cours, fiches et évaluations en quelques minutes.</p>
              <span className="mt-3 inline-block rounded-full bg-primary-foreground/10 px-3 py-1 text-xs font-semibold">{sub && isPro(sub.pro_until) ? "⭐ Compte Pro actif" : "⏳ Essai gratuit"}</span>
            </div>
            <Link to="/compte" aria-label="Mon profil" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-gradient font-semibold">{(user.email ?? "P").charAt(0).toUpperCase()}</Link>
          </div>
        </section>
        <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { icon: School, label: "Classes actives", value: String(classes.length), tone: "text-primary bg-accent" },
            { icon: BookOpen, label: "Ressources créées", value: String(mine.length), tone: "text-success bg-secondary" },
            { icon: Sparkles, label: "Cours générés", value: String(mine.filter((r) => r.type === "cours").length), tone: "text-icon-amber bg-icon-amber-bg" },
            { icon: Wand2, label: "IA Gemini", value: "Prête", tone: "text-teal bg-secondary" },
          ].map((k) => (
            <div key={k.label} className="rounded-[18px] border border-border bg-card p-4 shadow-soft">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${k.tone}`}><k.icon className="h-5 w-5" /></div>
              <p className="mt-3 text-2xl font-bold text-foreground">{k.value}</p>
              <p className="text-sm text-muted-foreground">{k.label}</p>
            </div>
          ))}
        </section>
      </div>
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-[22px] border border-border bg-card p-6 shadow-soft">
          {sub && isPro(sub.pro_until) && (
            <div className="mb-5 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm text-foreground">
              🎉 <span className="font-semibold">Félicitations !</span> Votre abonnement a été validé par l'administrateur. Votre compte Pro est actif jusqu'au {new Date(sub.pro_until!).toLocaleDateString("fr-FR")}.
            </div>
          )}
          <h2 className="text-xl font-bold text-foreground">Créer une ressource</h2>
          <p className="mt-1 text-sm text-muted-foreground">Importez un document (PDF, Word, photos, texte) ou collez votre contenu.</p>

          <Label className="mt-6 block">Classe destinataire</Label>
          {classes.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Créez d'abord une classe (à droite) pour pouvoir générer.</p>
          ) : (
            <select value={classId} onChange={(e) => setClassId(e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground">
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}

          <Label className="mt-6 block">Type de ressource</Label>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <button key={k} onClick={() => setType(k)} className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${type === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-accent"}`}>{v}</button>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><Label>Matière (optionnel)</Label><Input placeholder="SVT, Physique…" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
            <div><Label>Niveau (optionnel)</Label><Input placeholder="Terminale, 3ème…" value={level} onChange={(e) => setLevel(e.target.value)} /></div>
          </div>
          {chaptersFor(subject, level).length > 0 && (
            <div className="mt-4"><Label htmlFor="teacher-chapter">Chapitre du programme officiel</Label>
              <select id="teacher-chapter" value={chapter} onChange={(e) => setChapter(e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground">
                <option value="">— Choisir un chapitre (facultatif) —</option>
                {chaptersFor(subject, level).map((c, i) => <option key={c} value={c}>{i + 1}. {c}</option>)}
              </select>
            </div>
          )}

          <Label className="mt-5 block">Suivre un sujet modèle (optionnel)</Label>
          <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground">
            <option value="">Aucun modèle</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.is_national ? "[National] " : ""}{t.title}</option>)}
          </select>

          <Label className="mt-5 block">Modalités de l'épreuve (optionnel)</Label>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Input placeholder="Durée (ex : 3 heures)" value={mod.duration} onChange={(e) => setMod({ ...mod, duration: e.target.value })} />
            <Input placeholder="Coefficient (ex : 4)" value={mod.coefficient} onChange={(e) => setMod({ ...mod, coefficient: e.target.value })} />
            <select value={mod.calculator} onChange={(e) => setMod({ ...mod, calculator: e.target.value as any })} className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground">
              <option value="">Calculatrice : non précisé</option>
              <option value="autorisee">Calculatrice autorisée</option>
              <option value="interdite">Calculatrice interdite</option>
            </select>
            <Input placeholder="Barème total (ex : 20)" value={mod.total} onChange={(e) => setMod({ ...mod, total: e.target.value })} />
          </div>
          <Textarea className="mt-3" placeholder="Autres consignes : nombre d'exercices, répartition des points, compétences visées…" value={mod.notes} onChange={(e) => setMod({ ...mod, notes: e.target.value })} />

          <Label className="mt-5 block">Dossier documentaire ({docs.length}/3)</Label>
          <p className="text-xs text-muted-foreground">Vos propres documents : texte, photo, schéma, graphique, PDF. Le sujet sera construit à partir d'eux.</p>
          <div className="mt-2 space-y-3">
            {docs.map((d, i) => (
              <div key={i} className="rounded-xl border border-border bg-background p-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">Document {i + 1}</span>
                  <Input className="flex-1" placeholder="Titre (ex : Courbe de température)" value={d.title} onChange={(e) => setDoc(i, { title: e.target.value })} />
                  <button onClick={() => setDocs(docs.filter((_, j) => j !== i))} aria-label="Retirer le document" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                </div>
                <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border p-2 text-sm text-muted-foreground hover:bg-accent">
                  <Upload className="h-4 w-4 text-primary" />
                  <span className="truncate">{d.file ? d.file.name : "Fichier (photo, schéma, PDF, Word, .txt)"}</span>
                  <input type="file" className="hidden" accept=".pdf,image/*,.txt,.md,.docx,.doc" onChange={(e) => setDoc(i, { file: e.target.files?.[0] ?? null })} />
                </label>
                <Textarea className="mt-2" placeholder="Ou texte / tableau de données du document" value={d.text} onChange={(e) => setDoc(i, { text: e.target.value })} />
              </div>
            ))}
            {docs.length < 3 && (
              <Button type="button" variant="outline" onClick={() => setDocs([...docs, { title: "", text: "", file: null }])}>+ Ajouter un document</Button>
            )}
          </div>

          <Label className="mt-5 block">Document de cours (optionnel)</Label>
          <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border bg-background p-4 text-sm text-muted-foreground hover:bg-accent">
            <Upload className="h-5 w-5 text-primary" />
            <span>{files.length ? files.map((f) => f.name).join(", ") : "Choisir un ou plusieurs fichiers (photos, PDF, Word, .txt) — max 10 Mo"}</span>
            <input type="file" multiple className="hidden" accept=".pdf,image/*,.txt,.md,.docx,.doc" onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5))} />
          </label>

          <Label className="mt-5 block">Ou collez votre texte</Label>
          <Textarea className="mt-2 min-h-40" placeholder="Contenu du cours, chapitre, sujet d'examen…" value={text} onChange={(e) => setText(e.target.value)} />

          <Button className="mt-6 w-full" size="lg" onClick={submit} disabled={loading}>
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Analyse et génération en cours…</> : <><Wand2 className="h-4 w-4" /> Générer : {TYPE_LABELS[type]}</>}
          </Button>
        </section>

        <aside>
          <h2 className="text-lg font-semibold text-foreground">Mes classes</h2>
          {classesError && <p role="alert" className="mt-2 text-sm text-destructive">Impossible de charger les classes. Réessayez.</p>}
          <div className="mt-3 flex gap-2">
            <Input placeholder="Ex : Terminale S1" value={newClass} onChange={(e) => setNewClass(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createClass()} />
            <Button onClick={createClass}>Créer une classe</Button>
          </div>
          <div className="mt-3 space-y-2">
            {classes.map((c) => (
              <Link key={c.id} to="/classe/$id" params={{ id: c.id }} className="card-hover flex items-center justify-between rounded-[18px] border border-border bg-card p-3 shadow-soft">
                <span className="text-sm font-medium text-foreground">{c.name}</span>
                <span className="font-mono text-xs font-bold text-primary">{c.join_code}</span>
              </Link>
            ))}
          </div>
          <div className="mt-8"><TemplateLibrary userId={user.id} /></div>
          <div className="mt-8"><LessonPlan /></div>
          <div className="mt-8"><TeacherGames userId={user.id} classes={classes} /></div>
          <h2 className="mt-8 text-lg font-semibold text-foreground">Mes ressources</h2>
          {resourcesError && <p role="alert" className="mt-2 text-sm text-destructive">Impossible de charger les ressources. Réessayez.</p>}
          <div className="mt-3 space-y-2">
            {mine.length === 0 && <p className="text-sm text-muted-foreground">Aucune ressource pour l'instant.</p>}
            {mine.map((r) => (
              <div key={r.id} className="card-hover flex items-start justify-between gap-2 rounded-[18px] border border-border bg-card p-3 shadow-soft">
                <Link to="/ressource/$id" params={{ id: r.id }} className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{TYPE_LABELS[r.type]} · {r.subject} · {r.level}</p>
                </Link>
                <button onClick={() => remove(r.id)} aria-label="Supprimer" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}
