import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { teacherGenerateGame, teacherSaveGame } from "@/lib/games.functions";
import { GAME_KINDS, type GameKind } from "@/lib/game-scoring";

export function TeacherGames({ userId, classes }: { userId: string; classes: { id: string; name: string }[] }) {
  const qc = useQueryClient();
  const gen = useServerFn(teacherGenerateGame); const save = useServerFn(teacherSaveGame);
  const [resourceId, setResourceId] = useState(""); const [kind, setKind] = useState<GameKind>("quiz");
  const [busy, setBusy] = useState(false); const [editing, setEditing] = useState<any | null>(null);
  const { data: resources = [] } = useQuery({ queryKey: ["game-resources", userId], queryFn: async () => (await supabase.from("resources").select("id,title").eq("owner_id", userId).order("created_at", { ascending: false }).limit(50)).data ?? [] });
  const { data: games = [] } = useQuery({ queryKey: ["teacher-games", userId], queryFn: async () => (await supabase.from("learning_games").select("id,title,kind,published,class_id,payload,game_plays(display_name,score,correct,total,created_at)").eq("owner_id", userId).order("created_at", { ascending: false }).limit(30)).data ?? [] });

  const create = async () => {
    if (!resourceId) { toast.error("Choisis un cours."); return; }
    setBusy(true);
    try { await gen({ data: { resourceId, kind } }); toast.success("Jeu créé : vérifie-le puis publie."); qc.invalidateQueries({ queryKey: ["teacher-games"] }); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const persist = async (published: boolean) => {
    try { await save({ data: { id: editing.id, title: editing.title, payload: editing.payload, classId: editing.class_id || null, published } }); toast.success(published ? "Jeu publié pour la classe." : "Enregistré."); setEditing(null); qc.invalidateQueries({ queryKey: ["teacher-games"] }); }
    catch (e) { toast.error((e as Error).message); }
  };
  const upd = (path: (p: any) => void) => setEditing((e: any) => { const c = structuredClone(e); path(c.payload); return c; });

  return (
    <section className="rounded-[18px] border border-border bg-card p-4 shadow-soft">
      <h2 className="text-lg font-semibold text-foreground">🎮 Réviser en jouant — mes jeux</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <select value={resourceId} onChange={(e) => setResourceId(e.target.value)} className="h-11 rounded-xl border border-input bg-background px-3 text-sm"><option value="">Choisir un cours…</option>{resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
        <select value={kind} onChange={(e) => setKind(e.target.value as GameKind)} className="h-11 rounded-xl border border-input bg-background px-3 text-sm">{GAME_KINDS.map((k) => <option key={k.id} value={k.id}>{k.emoji} {k.title}</option>)}</select>
        <Button disabled={busy} onClick={create}>{busy ? "Génération…" : "Générer le jeu"}</Button>
      </div>
      <div className="mt-4 space-y-3">
        {games.map((g: any) => {
          const plays = g.game_plays ?? [];
          const avg = plays.length ? Math.round(plays.reduce((s: number, p: any) => s + (100 * p.correct) / p.total, 0) / plays.length) : null;
          return (
            <div key={g.id} className="rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{GAME_KINDS.find((k) => k.id === g.kind)?.emoji} {g.title} {g.published ? "· Publié" : "· Brouillon"}</span>
                <Button size="sm" variant="outline" onClick={() => setEditing(structuredClone(g))}>Modifier / publier</Button>
              </div>
              {plays.length > 0 && <details className="mt-2 text-sm"><summary>{plays.length} partie(s) · réussite moyenne {avg}%</summary>
                <ul className="mt-1 space-y-1">{plays.map((p: any, k: number) => <li key={k}>{p.display_name} — {p.correct}/{p.total} ({p.score} pts)</li>)}</ul></details>}
            </div>
          );
        })}
      </div>
      {editing && (
        <div className="mt-4 space-y-2 rounded-xl border-2 border-primary p-3">
          <Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          {(editing.kind === "quiz" || editing.kind === "evasion") && editing.payload.questions.map((q: any, i: number) => (
            <div key={i} className="space-y-1 rounded-lg bg-muted p-2">
              <Input value={q.q} onChange={(e) => upd((p) => { p.questions[i].q = e.target.value; })} />
              {q.c.map((c: string, k: number) => <div key={k} className="flex items-center gap-2"><input type="radio" checked={q.a === k} onChange={() => upd((p) => { p.questions[i].a = k; })} aria-label="Bonne réponse" /><Input value={c} onChange={(e) => upd((p) => { p.questions[i].c[k] = e.target.value; })} /></div>)}
              <Input value={q.why} placeholder="Explication" onChange={(e) => upd((p) => { p.questions[i].why = e.target.value; })} />
            </div>
          ))}
          {editing.kind === "vf" && editing.payload.items.map((x: any, i: number) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-2">
              <Input className="flex-1" value={x.s} onChange={(e) => upd((p) => { p.items[i].s = e.target.value; })} />
              <Button size="sm" variant={x.v ? "default" : "outline"} onClick={() => upd((p) => { p.items[i].v = !p.items[i].v; })}>{x.v ? "Vrai" : "Faux"}</Button>
              <Input value={x.why} placeholder="Explication" onChange={(e) => upd((p) => { p.items[i].why = e.target.value; })} />
            </div>
          ))}
          {(editing.kind === "relie" || editing.kind === "schema") && editing.payload.pairs.map((x: any, i: number) => (
            <div key={i} className="grid grid-cols-2 gap-2"><Input value={x.l} onChange={(e) => upd((p) => { p.pairs[i].l = e.target.value; })} /><Input value={x.r} onChange={(e) => upd((p) => { p.pairs[i].r = e.target.value; })} /></div>
          ))}
          <select value={editing.class_id ?? ""} onChange={(e) => setEditing({ ...editing, class_id: e.target.value || null })} className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"><option value="">Classe…</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <div className="flex gap-2"><Button variant="outline" onClick={() => persist(false)}>Enregistrer</Button><Button onClick={() => persist(true)}>Publier</Button><Button variant="ghost" onClick={() => setEditing(null)}>Annuler</Button></div>
          {editing.published && <p className="text-xs text-muted-foreground">Lien élève : /jeux?g={editing.id}</p>}
        </div>
      )}
    </section>
  );
}
