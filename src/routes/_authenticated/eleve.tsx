import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Circle, LogIn, BookOpen, ListChecks, Bot, PenLine, Award, GraduationCap, Home, Dumbbell, User, Target, Flame, TrendingUp, Bell, Camera, ArrowRight, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader, TYPE_LABELS } from "@/components/AppHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PersonalRevision } from "@/components/PersonalRevision";
import { StudentArena } from "@/components/StudentArena";

export const Route = createFileRoute("/_authenticated/eleve")({
  staticData: { sitemap: false },
  beforeLoad: ({ context }) => {
    if (context.user.user_metadata?.["role"] !== "eleve") throw redirect({ to: "/enseignant" });
  },
  head: () => ({
    meta: [
      { title: "Espace Élève — DjibEduc" },
      { name: "description", content: "Rejoignez votre classe et avancez à votre rythme avec un assistant IA." },
      { property: "og:title", content: "Espace Élève — DjibEduc" },
      { property: "og:description", content: "Vos ressources de classe, votre progression et un tuteur IA personnel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudentPage,
});

function StudentPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [joining, setJoining] = useState(false);
  const [tab, setTab] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["student-dashboard", user.id],
    queryFn: async () => {
      const uid = user.id;
      const { data: mem } = await supabase.from("class_members").select("class_id, classes(id,name,subject,level)").eq("student_id", uid);
      const classIds = (mem ?? []).map((m) => m.class_id);
      const { data: res } = classIds.length
        ? await supabase.from("resources").select("id,title,type,subject,level,class_id,created_at").in("class_id", classIds).order("created_at", { ascending: false })
        : { data: [] as any[] };
      const { data: prog } = await supabase.from("progress").select("resource_id,completed,score,total").eq("student_id", uid);
      return { classes: (mem ?? []).map((m) => m.classes).filter(Boolean) as any[], resources: res ?? [], progress: prog ?? [] };
    },
  });

  async function join() {
    if (!code.trim()) return;
    setJoining(true);
    const { error } = await supabase.rpc("join_class", { _code: code, _name: name });
    setJoining(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Classe rejointe !");
    setCode("");
    qc.invalidateQueries({ queryKey: ["student-dashboard"] });
  }

  const progressOf = (id: string) => data?.progress.find((p) => p.resource_id === id);
  const total = data?.resources.length ?? 0;
  const done = data?.resources.filter((r) => progressOf(r.id)?.completed).length ?? 0;
  const scored = (data?.progress ?? []).filter((p) => p.total);
  const rate = scored.length ? Math.round((scored.reduce((a, p) => a + (p.score ?? 0), 0) / scored.reduce((a, p) => a + (p.total ?? 0), 0)) * 100) : null;

  return (
    <div id="top" className="min-h-screen bg-background">
      <AppHeader student right={<button className="text-muted-foreground hover:text-foreground" onClick={async () => { qc.clear(); await supabase.auth.signOut(); navigate({ to: "/auth", replace: true }); }}>Déconnexion</button>} />
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:pb-10">
        <section className="relative overflow-hidden rounded-[22px] bg-deep p-6 text-primary-foreground shadow-soft sm:p-8">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-teal/30 blur-2xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Bonjour, {name || "Élève"} !</h1>
              <p className="mt-1 text-primary-foreground/80">Prêt à progresser aujourd'hui ?</p>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/hors-ligne" aria-label="Révisions hors ligne" className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-foreground/10 hover:bg-primary-foreground/20"><Bell className="h-5 w-5" /></Link>
              <Link to="/compte" aria-label="Mon profil" className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-gradient font-semibold">{(user.email ?? "E").charAt(0).toUpperCase()}</Link>
            </div>
          </div>
        </section>

        <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { icon: BookOpen, label: "Révisions faites", value: String(done), tone: "text-primary bg-accent" },
            { icon: Target, label: "Taux de réussite", value: rate === null ? "—" : `${rate} %`, tone: "text-success bg-secondary" },
            { icon: Flame, label: "Classes suivies", value: String(data?.classes.length ?? 0), tone: "text-icon-amber bg-icon-amber-bg" },
            { icon: TrendingUp, label: "Progression", value: total ? `${Math.round((done / total) * 100)} %` : "—", tone: "text-teal bg-secondary" },
          ].map((k) => (
            <div key={k.label} className="rounded-[18px] border border-border bg-card p-4 shadow-soft">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${k.tone}`}><k.icon className="h-5 w-5" /></div>
              <p className="mt-3 text-2xl font-bold text-foreground">{k.value}</p>
              <p className="text-sm text-muted-foreground">{k.label}</p>
            </div>
          ))}
        </section>

        <h2 className="mt-8 text-xl font-semibold text-foreground">Mes outils pédagogiques</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
          {[
            { icon: Camera, t: "Correction de devoir", d: "Photographiez vos exercices : correction guidée", href: "#devoir" },
            { icon: BookOpen, t: "Fiches de révision", d: "L'essentiel de chaque chapitre", href: "#revision" },
            { icon: ListChecks, t: "Entraînement QCM", d: "Testez-vous en quelques minutes", href: "#revision" },
            { icon: Bot, t: "Assistant IA", d: "Une question ? L'IA vous explique", href: "#ressources" },
            { icon: PenLine, t: "Correction de copies", d: "Envoyez votre copie en photo", href: "#ressources" },
            { icon: Award, t: "Préparation BEF", d: "Sujets et méthodes du BEF", href: "#revision" },
            { icon: GraduationCap, t: "Préparation BAC", d: "Entraînez-vous sur des sujets Bac", href: "#revision" },
          ].map((o) => (
            <a key={o.t} href={o.href} className="card-hover group rounded-[18px] border border-border bg-card p-4 shadow-soft active:scale-[0.98]">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary transition-colors duration-200 group-hover:bg-brand-gradient group-hover:text-primary-foreground"><o.icon className="h-6 w-6" /></div>
              <h3 className="mt-3 font-semibold text-foreground">{o.t}</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">{o.d}</p>
            </a>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="rounded-[18px] border border-border bg-card p-5 shadow-soft">
            <h2 className="font-semibold text-foreground">Rejoindre une classe</h2>
            <p className="text-sm text-muted-foreground">Saisissez le code donné par votre enseignant.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input placeholder="Votre nom" value={name} onChange={(e) => setName(e.target.value)} />
              <Input placeholder="Code (ex. A1B2C3)" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <Button onClick={join} disabled={joining}><LogIn className="h-4 w-4" /> Rejoindre</Button>
            </div>
          </div>
          <div className="rounded-[18px] border border-border bg-card p-5 shadow-soft">
            <h2 className="font-semibold text-foreground">Ma progression</h2>
            <p className="mt-2 text-3xl font-bold text-primary">{done} / {total}</p>
            <div className="mt-2 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: total ? `${(done / total) * 100}%` : "0%" }} /></div>
            <p className="mt-1 text-xs text-muted-foreground">ressources terminées</p>
          </div>
        </div>

        <div id="ressources" className="scroll-mt-20" />
        <h2 className="mt-8 text-xl font-semibold text-foreground">Mes ressources pédagogiques</h2>
        {isLoading && <div className="mt-4 grid gap-3 sm:grid-cols-3">{[0,1,2].map((i) => <div key={i} className="h-32 animate-pulse rounded-[18px] bg-muted" />)}</div>}
        {!isLoading && data?.classes.length === 0 && <p className="mt-8 text-muted-foreground">Vous n'avez rejoint aucune classe pour l'instant.</p>}
        {data?.classes.map((c) => {
          const list = data.resources.filter((r) => r.class_id === c.id);
          return (
            <section key={c.id} className="mt-8">
              <h2 className="text-xl font-semibold text-foreground">{c.name}</h2>
              <p className="text-sm text-muted-foreground">{[c.subject, c.level].filter(Boolean).join(" · ")}</p>
              {list.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Aucune ressource diffusée dans cette classe.</p>}
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((r) => {
                  const p = progressOf(r.id);
                  return (
                    <Link key={r.id} to="/ressource/$id" params={{ id: r.id }} className="card-hover flex flex-col rounded-[18px] border border-border bg-card p-4 shadow-soft">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-primary">{TYPE_LABELS[r.type]}</span>
                        {p?.completed ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
                      </div>
                      <h3 className="mt-2 font-semibold text-foreground">{r.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{[r.subject, r.level].filter(Boolean).join(" · ")}</p>
                      {p?.total ? <p className="mt-1 text-xs text-muted-foreground">Score : {p.score}/{p.total}</p> : null}
                      <span className="mt-auto flex items-center justify-between pt-3 text-sm font-semibold text-primary"><span className="flex items-center gap-1 text-xs font-normal text-muted-foreground"><Clock className="h-3.5 w-3.5" />{r.type === "qcm" ? "10 min" : r.type === "bac" ? "1 h" : "15 min"}</span><span className="flex items-center gap-1">{p?.completed ? "Revoir" : "Commencer"} <ArrowRight className="h-4 w-4" /></span></span>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
        <Link to="/jeux" search={{}} className="game-card game-quiz block p-4"><p className="text-lg font-extrabold">🎮 Réviser en jouant</p><p className="text-sm text-muted-foreground">Quiz Battle, Vrai ou Faux, Relie-moi : gagne points, pièces et badges !</p></Link>
        <div id="arene" className="scroll-mt-20"><StudentArena /></div>
        <div id="revision" className="scroll-mt-20"><PersonalRevision userId={user.id} /></div>
      </main>
      <nav aria-label="Navigation élève" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {[
            { icon: Home, l: "Accueil", h: "#top" },
            { icon: BookOpen, l: "Apprendre", h: "#ressources" },
            { icon: Dumbbell, l: "Exercices", h: "#arene" },
            { icon: Bot, l: "Assistant IA", h: "#revision" },
          ].map((n, i) => (
            <a key={n.l} href={n.h} onClick={() => setTab(i)} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${tab === i ? "text-primary" : "text-muted-foreground"}`}>
              <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-200 ${tab === i ? "bg-accent" : ""}`}><n.icon className="h-5 w-5" /></span>{n.l}
            </a>
          ))}
          <Link to="/compte" className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground"><span className="flex h-8 w-12 items-center justify-center"><User className="h-5 w-5" /></span>Profil</Link>
        </div>
      </nav>
    </div>
  );
}
