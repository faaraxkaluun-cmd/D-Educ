import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { BookOpen, LockKeyhole, FlaskConical, Trash2, Upload } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { LibraryViewer } from "@/components/LibraryViewer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getLibraryAccess } from "@/lib/library-access.functions";
import { chaptersFor, chaptersInText } from "@/lib/chapters";

export const Route = createFileRoute("/_authenticated/bibliotheque")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Bibliothèque — Annales BEF, Bac et TP | DjibEduc" },
      { name: "description", content: "Bibliothèque réservée aux abonnés : sujets BEF, Bac S, L, SG (OGRH, GFM, IAG) et fiches de TP." },
      { property: "og:title", content: "Bibliothèque DjibEduc" },
      { property: "og:description", content: "Annales et travaux pratiques pour les abonnements payants actifs de DjibEduc." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Library,
});

const EXAMS = ["BEF", "Bac S", "Bac L", "Bac SG — OGRH", "Bac SG — GFM", "Bac SG — IAG", "Exercices", "QCM"];
const CATS = [["all", "Toutes"], ["bac", "Sujets Bac"], ["bef", "Sujets BEF"], ["exo", "Exercices"], ["qcm", "QCM"], ["tp", "Travaux pratiques"]] as const;
type Cat = (typeof CATS)[number][0];
const catOf = (i: { kind: string; exam: string | null }): Cat => i.kind === "tp" ? "tp" : i.exam === "QCM" ? "qcm" : i.exam === "Exercices" ? "exo" : i.exam === "BEF" ? "bef" : "bac";
const SUBJECTS = ["SVT", "Physique-Chimie", "Mathématiques", "Français", "Philosophie", "Histoire-Géographie", "Anglais", "Arabe", "Économie", "Gestion", "Droit", "Informatique"];
const TP_SUBJECTS = ["SVT", "Physique-Chimie"];
type Item = { id: string; kind: string; title: string; exam: string | null; subject: string; level: string | null; year: number | null; description: string | null; file_path: string | null; created_at: string };
const lvlOf = (i: { exam: string | null; level: string | null }) => i.exam === "BEF" ? "9e" : i.exam?.startsWith("Bac S") ? "Terminale S" : (i.level ?? "").trim();
const chapsOf = (i: Item) => chaptersInText(i.subject, lvlOf(i), `${i.title} ${i.description ?? ""}`);
const allChaps = (s: string) => [...new Set([...chaptersFor(s, "9e"), ...chaptersFor(s, "Terminale S")])];
const sel = "h-10 rounded-md border border-input bg-background px-3 text-sm";

function Library() {
  const qc = useQueryClient();
  const { user } = Route.useRouteContext();
  const checkAccess = useServerFn(getLibraryAccess);
  const access = useQuery({ queryKey: ["library-access", user.id], queryFn: () => checkAccess(), refetchInterval: 5 * 60_000, staleTime: 60_000 });
  const [cat, setCat] = useState<Cat>("all");
  const [sort, setSort] = useState("recent");
  const kind: "sujet" | "tp" = cat === "tp" ? "tp" : "sujet";
  const [exam, setExam] = useState("");
  const [subject, setSubject] = useState("");
  const [q, setQ] = useState("");
  const [chap, setChap] = useState("");
  const [viewing, setViewing] = useState<React.ComponentProps<typeof LibraryViewer>["doc"] | null>(null);
  const { data: isAdmin } = useQuery({ queryKey: ["is-admin"], staleTime: 300_000, queryFn: async () => {
    const { data } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
    return !!data;
  } });
  const { data: items = [] } = useQuery({ queryKey: ["library", user.id], enabled: access.data === true, queryFn: async () => {
    const { data, error } = await supabase.from("library_items").select("*").order("year", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
    if (error) throw error;
    return data as Item[];
  } });
  const list = items.filter((i) => (cat === "all" || catOf(i) === cat) && (!exam || i.exam === exam) && (!subject || i.subject === subject) && (!chap || chapsOf(i).includes(chap)) && (!q || i.title.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title, "fr") : ((sort === "old" ? 1 : -1) * ((a.year ?? 0) - (b.year ?? 0)) || (sort === "old" ? 1 : -1) * a.created_at.localeCompare(b.created_at)));

  async function open(i: Item) {
    if (!i.file_path) return;
    const checked = await access.refetch();
    if (checked.error || checked.data !== true) { setViewing(null); toast.error("Un abonnement payant actif est nécessaire."); return; }
    const { data, error } = await supabase.storage.from("library").createSignedUrl(i.file_path, 600);
    if (error || !data) { toast.error("Fichier indisponible."); return; }
    setViewing({ id: i.id, title: i.title, kind: i.kind, url: data.signedUrl, isImage: /\.(png|jpe?g|webp|gif)$/i.test(i.file_path) });
  }
  async function remove(i: Item) {
    if (!confirm(`Supprimer « ${i.title} » ?`)) return;
    if (i.file_path) await supabase.storage.from("library").remove([i.file_path]);
    const { error } = await supabase.from("library_items").delete().eq("id", i.id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["library"] });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      {viewing && access.data === true && !access.isError && <LibraryViewer doc={viewing} onClose={() => setViewing(null)} />}
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl font-bold text-foreground">Bibliothèque</h1>
        <p className="mt-1 text-muted-foreground">Annales et fiches de travaux pratiques réservées aux abonnements payants actifs.</p>
        {access.isPending ? <p className="mt-8 text-muted-foreground">Vérification de votre abonnement…</p> : access.isError ? <div className="mt-8"><p role="alert" className="text-destructive">Impossible de vérifier votre abonnement.</p><Button className="mt-3" variant="outline" onClick={() => access.refetch()}>Réessayer</Button></div> : access.data !== true ? <section className="mt-8 space-y-4">
          <LockKeyhole className="h-8 w-8 text-primary" />
          <h2 className="text-xl font-semibold">Bibliothèque réservée aux abonnés</h2>
          <p className="text-muted-foreground">Un abonnement payant actif, personnel ou pris en charge par votre établissement, est nécessaire. L’essai gratuit n’inclut pas la bibliothèque.</p>
          <Button asChild><Link to="/abonnement">Activer mon abonnement</Link></Button>
        </section> : <>
        <div className="mt-6 flex flex-wrap gap-2">
          {CATS.map(([k, l]) => <Button key={k} size="sm" variant={cat === k ? "default" : "outline"} onClick={() => { setCat(k); setSubject(""); setExam(""); }}>{k === "tp" ? <FlaskConical className="mr-2 h-4 w-4" /> : <BookOpen className="mr-2 h-4 w-4" />}{l} ({items.filter((i) => k === "all" || catOf(i) === k).length})</Button>)}
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-4">
          {cat === "bac" && <select className={sel} value={exam} onChange={(e) => setExam(e.target.value)}><option value="">Toutes les séries</option>{EXAMS.filter((x) => x.startsWith("Bac")).map((x) => <option key={x}>{x}</option>)}</select>}
          <select className={sel} value={subject} onChange={(e) => { setSubject(e.target.value); setChap(""); }}><option value="">Toutes les matières</option>{(kind === "tp" ? TP_SUBJECTS : SUBJECTS).map((x) => <option key={x}>{x}</option>)}</select>
          {allChaps(subject).length > 0 && <select aria-label="Chapitre ou compétence" className={sel} value={chap} onChange={(e) => setChap(e.target.value)}><option value="">Tous les chapitres</option>{allChaps(subject).map((x) => <option key={x}>{x}</option>)}</select>}
          <Input placeholder="Rechercher un titre…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={sel} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier"><option value="recent">Plus récent d'abord</option><option value="old">Plus ancien d'abord</option><option value="title">Titre (A → Z)</option></select>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{list.length} ressource(s)</p>
        {isAdmin && <AdminForm kind={kind} onDone={() => qc.invalidateQueries({ queryKey: ["library"] })} />}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {list.length === 0 && <p className="text-muted-foreground">Aucun document pour ces filtres pour le moment.</p>}
          {list.map((i) => (
            <div key={i.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-foreground">{i.title}</h2>
                {isAdmin && <button aria-label="Supprimer" onClick={() => remove(i)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>}
              </div>
              <div className="mt-2 flex flex-wrap gap-1 text-xs">
                {[i.exam, i.subject, i.level, i.year].filter(Boolean).map((b) => <span key={String(b)} className="rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">{b}</span>)}
              </div>
              {chapsOf(i).length > 0 && <div className="mt-2 flex flex-wrap gap-1 text-xs">{chapsOf(i).map((c) => <span key={c} className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">🎯 {c}</span>)}</div>}
              {i.description && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{i.description}</p>}
              {i.file_path && <Button size="sm" className="mt-3" onClick={() => open(i)}><BookOpen className="mr-2 h-4 w-4" />{i.kind === "tp" ? "Ouvrir le protocole" : "Ouvrir le sujet"} + Prof IA</Button>}
            </div>
          ))}
        </div>
        </>}
      </main>
    </div>
  );
}

function AdminForm({ kind, onDone }: { kind: "sujet" | "tp"; onDone: () => void }) {
  const [f, setF] = useState({ title: "", exam: "", subject: kind === "tp" ? "SVT" : "", level: "", year: "", description: "" });
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const multi = files.length > 1;
  async function save() {
    if (!f.subject || (!multi && f.title.trim().length < 3)) { toast.error(multi ? "Matière requise." : "Titre et matière requis."); return; }
    setBusy(true);
    const list: (File | null)[] = files.length ? files : [null];
    let ok = 0;
    for (const file of list) {
      try {
        let file_path: string | null = null;
        if (file) {
          file_path = `${kind}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
          const { error } = await supabase.storage.from("library").upload(file_path, file);
          if (error) throw error;
        }
        const base = file ? file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() : "";
        const title = multi ? (f.title.trim() ? `${f.title.trim()} — ${base}` : base) : (f.title.trim() || base);
        const { error } = await supabase.from("library_items").insert({ kind, title, exam: kind === "sujet" ? f.exam || null : null, subject: f.subject, level: f.level || null, year: f.year ? Number(f.year) : null, description: f.description || null, file_path });
        if (error) throw error;
        ok++;
      } catch (e) { toast.error(`${file?.name ?? "Document"} : ${e instanceof Error ? e.message : "échec"}`); }
    }
    if (ok) { toast.success(`${ok} document(s) ajouté(s).`); setF({ ...f, title: "", description: "" }); setFiles([]); onDone(); }
    setBusy(false);
  }
  return (
    <div className="mt-6 rounded-xl border border-dashed border-primary/40 bg-accent/30 p-4">
      <h2 className="font-semibold text-foreground">Ajouter {kind === "tp" ? "une fiche de TP" : "un document"} (administrateur)</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Input placeholder={multi ? "Préfixe du titre (facultatif, sinon nom du fichier)" : "Titre"} value={f.title} onChange={set("title")} />
        {kind === "sujet" && <select className={sel} value={f.exam} onChange={set("exam")}><option value="">Type (Bac, BEF, Exercices, QCM)</option>{EXAMS.map((x) => <option key={x}>{x}</option>)}</select>}
        <select className={sel} value={f.subject} onChange={set("subject")}><option value="">Matière</option>{(kind === "tp" ? TP_SUBJECTS : SUBJECTS).map((x) => <option key={x}>{x}</option>)}</select>
        <Input placeholder="Niveau (ex. Terminale S)" value={f.level} onChange={set("level")} />
        <Input placeholder="Année" inputMode="numeric" value={f.year} onChange={set("year")} />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-primary/60 bg-background px-3 py-2 text-sm font-medium text-primary">
          <Upload className="h-4 w-4" />{files.length ? "+ Ajouter d'autres fichiers" : "Choisir des fichiers"}
          <input type="file" multiple accept=".pdf,.docx,image/*" className="hidden" onChange={(e) => { const add = Array.from(e.target.files ?? []); e.target.value = ""; setFiles((p) => [...p, ...add.filter((a) => !p.some((x) => x.name === a.name && x.size === a.size))]); }} />
        </label>
        <p className="text-xs text-muted-foreground sm:col-span-2">Sur téléphone : touchez « Ajouter » autant de fois que nécessaire, ou faites un appui long pour en choisir plusieurs d'un coup.</p>
        {files.length > 0 && <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">{files.length} fichier(s) sélectionné(s){multi ? " — chaque fichier devient un document avec les mêmes matière, niveau et année." : ""}</p>
          <ul className="mt-1 space-y-1">{files.map((x, i) => <li key={x.name + i} className="flex items-center justify-between gap-2 rounded-md bg-background px-2 py-1 text-sm text-foreground"><span className="truncate">{x.name} <span className="text-xs text-muted-foreground">({x.size > 1048576 ? (x.size / 1048576).toFixed(1) + " Mo" : Math.ceil(x.size / 1024) + " Ko"})</span></span><button type="button" className="shrink-0 text-xs font-medium text-destructive" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>Retirer</button></li>)}</ul></div>}
      </div>
      <textarea className="mt-2 w-full rounded-md border border-input bg-background p-2 text-sm" rows={3} placeholder={kind === "tp" ? "Matériel, durée, objectifs du TP…" : "Description : chapitres traités (ex. climats passés, immunité), durée…"} value={f.description} onChange={set("description")} />
      <Button className="mt-2" disabled={busy} onClick={save}><Upload className="mr-2 h-4 w-4" />{busy ? "Envoi…" : multi ? `Publier ${files.length} fichiers` : "Publier"}</Button>
    </div>
  );
}
