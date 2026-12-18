import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, UserMinus, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader, TYPE_LABELS } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClassCopies } from "@/components/ClassCopies";
import { BulkAccounts } from "@/components/BulkAccounts";
import { Gradebook } from "@/components/Gradebook";
import { useServerFn } from "@tanstack/react-start";
import { resetPassword } from "@/lib/accounts.functions";

export const Route = createFileRoute("/_authenticated/classe/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Suivi de classe — DjibEduc" },
      { name: "description", content: "Élèves, ressources diffusées et progression de la classe." },
      { property: "og:title", content: "Suivi de classe — DjibEduc" },
      { property: "og:description", content: "Suivez la progression de chaque élève de votre classe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClassPage,
});

function ClassPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const reset = useServerFn(resetPassword);
  async function resetPw(sid: string, n: string) {
    if (!confirm(`Générer un nouveau mot de passe pour ${n} ?`)) return;
    try { const r = await reset({ data: { userId: sid, classId: id } }); alert(`${n}\nIdentifiant : ${r.username}\nMot de passe : ${r.password}`); }
    catch (e: any) { toast.error(e.message); }
  }

  const { data, isLoading } = useQuery({
    queryKey: ["class", id],
    queryFn: async () => {
      const [{ data: c }, { data: members }, { data: res }] = await Promise.all([
        supabase.from("classes").select("*").eq("id", id).maybeSingle(),
        supabase.from("class_members").select("student_id,display_name,joined_at").eq("class_id", id).order("display_name"),
        supabase.from("resources").select("id,title,type").eq("class_id", id).order("created_at"),
      ]);
      const ids = (res ?? []).map((r) => r.id);
      const { data: prog } = ids.length ? await supabase.from("progress").select("*").in("resource_id", ids) : { data: [] as any[] };
      return { c, members: members ?? [], res: res ?? [], prog: prog ?? [] };
    },
  });

  async function addStudent(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim();
    if (!mail) { toast.error("Saisissez l'e-mail de l'élève."); return; }
    setAdding(true);
    const { data: added, error } = await supabase.rpc("add_class_student", {
      _class_id: id,
      _email: mail,
      ...(name.trim() ? { _name: name.trim() } : {}),
    });
    setAdding(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${added} a été ajouté à la classe.`);
    setEmail("");
    setName("");
    qc.invalidateQueries({ queryKey: ["class", id] });
  }

  async function removeStudent(sid: string) {
    if (!confirm("Retirer cet élève de la classe ?")) return;
    await supabase.from("class_members").delete().eq("class_id", id).eq("student_id", sid);
    qc.invalidateQueries({ queryKey: ["class", id] });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <Link to="/enseignant" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Espace enseignant</Link>
        {isLoading && <p className="mt-6 text-muted-foreground">Chargement…</p>}
        {data && !data.c && <p className="mt-6 text-muted-foreground">Classe introuvable.</p>}
        {data?.c && (
          <>
            <h1 className="mt-4 text-3xl font-bold text-foreground">{data.c.name}</h1>
            <p className="mt-1 text-muted-foreground">Code à partager aux élèves : <span className="rounded-md bg-accent px-2 py-0.5 font-mono font-bold text-primary">{data.c.join_code}</span></p>

            <div className="mt-6"><BulkAccounts classId={id} onDone={() => qc.invalidateQueries({ queryKey: ["class", id] })} /></div>

            <form onSubmit={addStudent} className="mt-4 rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold text-foreground">Ajouter un élève ayant déjà un compte</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                L'élève doit d'abord créer son compte avec cet e-mail. Vous pouvez aussi simplement lui donner le code ci-dessus.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input className="sm:flex-1" type="email" placeholder="eleve@exemple.dj" value={email} onChange={(e) => setEmail(e.target.value)} />
                <Input className="sm:flex-1" placeholder="Nom affiché (optionnel)" value={name} onChange={(e) => setName(e.target.value)} />
                <Button type="submit" disabled={adding}>
                  {adding ? <><Loader2 className="h-4 w-4 animate-spin" /> Ajout…</> : <><UserPlus className="h-4 w-4" /> Ajouter</>}
                </Button>
              </div>
            </form>

            <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="p-3">Élève</th>
                    {data.res.map((r) => <th key={r.id} className="p-3 font-medium" title={r.title}>{TYPE_LABELS[r.type]}<br /><span className="text-xs font-normal">{r.title.slice(0, 24)}</span></th>)}
                    <th className="p-3">Avancement</th><th />
                  </tr>
                </thead>
                <tbody>
                  {data.members.length === 0 && <tr><td className="p-3 text-muted-foreground" colSpan={99}>Aucun élève inscrit pour l'instant.</td></tr>}
                  {data.members.map((m) => {
                    const mine = data.prog.filter((p) => p.student_id === m.student_id);
                    const done = mine.filter((p) => p.completed).length;
                    return (
                      <tr key={m.student_id} className="border-b border-border last:border-0">
                        <td className="p-3 font-medium text-foreground">{m.display_name}</td>
                        {data.res.map((r) => {
                          const p = mine.find((x) => x.resource_id === r.id);
                          return <td key={r.id} className="p-3 text-foreground">{p ? (p.total ? `${p.score}/${p.total}` : "✓") : "—"}</td>;
                        })}
                        <td className="p-3 text-foreground">{data.res.length ? Math.round((done / data.res.length) * 100) : 0}%</td>
                        <td className="flex gap-3 p-3"><button onClick={() => resetPw(m.student_id, m.display_name)} className="text-xs text-primary">Mot de passe</button><button onClick={() => removeStudent(m.student_id)} aria-label="Retirer" className="text-muted-foreground hover:text-destructive"><UserMinus className="h-4 w-4" /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Gradebook classId={id} members={data.members} res={data.res} prog={data.prog} />
            <ClassCopies classId={id} names={Object.fromEntries((data.members ?? []).map((m: { student_id: string; display_name: string }) => [m.student_id, m.display_name]))} />
          </>
        )}
      </main>
    </div>
  );
}
