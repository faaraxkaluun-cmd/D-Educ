import { chaptersFor, REVISION_LEVELS, REVISION_SUBJECTS } from "@/lib/chapters";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GamePlayer, type PlayableGame } from "@/components/games/GamePlayer";
import { startGame, openGame, myGameStats } from "@/lib/games.functions";
import { GAME_KINDS, COMING_SOON, BADGES, levelFor, type GameKind } from "@/lib/game-scoring";

export const Route = createFileRoute("/_authenticated/jeux-classiques")({
  staticData: { sitemap: false },
  validateSearch: z.object({ g: z.string().uuid().optional() }),
  head: () => ({ meta: [
    { title: "Réviser en jouant — DjibEduc" },
    { name: "description", content: "Quiz Battle, Vrai ou Faux, Relie-moi et Schéma intelligent : révise SVT, maths et physique-chimie en jouant." },
    { property: "og:title", content: "Réviser en jouant — DjibEduc" },
    { property: "og:description", content: "Jeux éducatifs générés par l'IA selon le programme djiboutien." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: GamesPage,
});

function GamesPage() {
  const { g } = Route.useSearch();
  const qc = useQueryClient();
  const start = useServerFn(startGame); const open = useServerFn(openGame); const stats = useServerFn(myGameStats);
  const { data } = useQuery({ queryKey: ["game-stats"], queryFn: () => stats() });
  const [kind, setKind] = useState<GameKind | null>(null);
  const [subject, setSubject] = useState(REVISION_SUBJECTS[0] ?? "SVT"); const [level, setLevel] = useState("9e (BEF)"); const [chapter, setChapter] = useState("");
  const [game, setGame] = useState<PlayableGame | null>(null); const [loading, setLoading] = useState(false);
  const [round, setRound] = useState(0);

  const launch = async (opts: { kind: GameKind; subject: string; level: string; chapter: string; fresh?: boolean }) => {
    if (opts.chapter.trim().length < 2) { toast.error("Indique un chapitre."); return; }
    setLoading(true);
    try { setGame(await start({ data: { ...opts, fresh: !!opts.fresh } }) as PlayableGame); setRound((r) => r + 1); }
    catch (e) { toast.error((e as Error).message); } finally { setLoading(false); }
  };
  const launchTeacher = async () => {
    if (!g) return; setLoading(true);
    try { setGame(await open({ data: { id: g } }) as PlayableGame); setRound((r) => r + 1); } catch (e) { toast.error((e as Error).message); } finally { setLoading(false); }
  };
  const exit = () => { setGame(null); qc.invalidateQueries({ queryKey: ["game-stats"] }); };
  const p = data?.profile; const lv = levelFor(p?.xp ?? 0);

  return (
    <div className="min-h-screen bg-background pb-24">
      <AppHeader />
      <main className="mx-auto max-w-xl px-4 py-5">
        {game ? (
          <div>
            <p className="mb-3 text-sm font-bold text-muted-foreground">{game.title}</p>
            <GamePlayer key={round} game={game} onExit={exit} onAgain={() => { qc.invalidateQueries({ queryKey: ["game-stats"] }); if (g && !kind) launchTeacher(); else launch({ kind: game.kind, subject, level, chapter, fresh: true }); }} />
          </div>
        ) : (
          <>
            <Link to="/jeux" search={{}} className="mb-4 block text-sm text-primary">← Catalogue des jeux et missions</Link>
            <h1 className="text-2xl font-extrabold text-foreground">🎮 Réviser en jouant</h1>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm font-bold">
              <div className="rounded-2xl bg-card p-3 shadow-soft">✨ {p?.xp ?? 0}<br /><span className="text-xs text-muted-foreground">Niv. {lv.n} · {lv.name}</span></div>
              <div className="rounded-2xl bg-card p-3 shadow-soft">🪙 {p?.coins ?? 0}<br /><span className="text-xs text-muted-foreground">pièces</span></div>
              <div className="rounded-2xl bg-card p-3 shadow-soft">🎯 {p?.games_played ?? 0}<br /><span className="text-xs text-muted-foreground">parties</span></div>
            </div>
            {!!p?.badges?.length && <p className="mt-2 text-sm">{p.badges.map((b) => BADGES[b] ?? b).join(" · ")}</p>}
            {g && <Button className="mt-4 w-full" size="lg" disabled={loading} onClick={launchTeacher}>▶ Jouer au jeu de mon professeur</Button>}

            {!!data?.gaps?.length && (
              <div className="mt-5 rounded-2xl border border-border bg-card p-4">
                <p className="font-bold">💡 Jeux conseillés (tes lacunes)</p>
                {data.gaps.map((x, k) => (
                  <button key={k} disabled={loading} onClick={() => launch({ kind: x.kind as GameKind, subject: x.subject, level: x.level, chapter: x.chapter, fresh: true })} className="game-choice mt-2 w-full text-sm">{x.subject} · {x.chapter} — {x.rate}% de réussite</button>
                ))}
              </div>
            )}

            <h2 className="mt-6 font-bold">Choisis ton jeu</h2>
            <div className="mt-2 grid grid-cols-1 gap-3">
              {GAME_KINDS.map((k) => (
                <button key={k.id} onClick={() => setKind(k.id)} className={`game-card game-${k.id} p-4 text-left ${kind === k.id ? "ring-4 ring-primary" : ""}`}>
                  <p className="text-lg font-extrabold">{k.emoji} {k.title}</p><p className="text-sm text-muted-foreground">{k.desc}</p>
                </button>
              ))}
              <div className="grid grid-cols-2 gap-2">{COMING_SOON.map((s) => <div key={s} className="game-card game-soon p-3 text-sm font-bold">{s}<br /><span className="text-xs font-normal">Bientôt</span></div>)}</div>
            </div>

            {kind && (
              <div className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap gap-2">{REVISION_SUBJECTS.map((s) => <Button key={s} size="sm" variant={s === subject ? "default" : "outline"} onClick={() => setSubject(s)}>{s}</Button>)}</div>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="h-12 w-full rounded-xl border border-input bg-background px-3">{REVISION_LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
                {chaptersFor(subject, level).length > 0 && <select aria-label="Chapitre" value={chaptersFor(subject, level).includes(chapter) ? chapter : ""} onChange={(e) => setChapter(e.target.value)} className="h-12 w-full rounded-xl border border-input bg-background px-3"><option value="">— Choisir un chapitre officiel ou écrire ci-dessous —</option>{chaptersFor(subject, level).map((c, i) => <option key={c} value={c}>{i + 1}. {c}</option>)}</select>}
                <Input className="h-12" placeholder="Autre chapitre (ex. Les défenses immunitaires)" value={chapter} onChange={(e) => setChapter(e.target.value)} maxLength={120} />
                <Button className="w-full" size="lg" disabled={loading} onClick={() => launch({ kind, subject, level, chapter })}>{loading ? "Préparation du jeu…" : "▶ Jouer"}</Button>
              </div>
            )}

            <h2 className="mt-6 font-bold">🏆 Classement</h2>
            <ol className="mt-2 space-y-1">
              {(data?.board ?? []).map((b, k) => <li key={k} className="flex justify-between rounded-xl bg-card px-3 py-2 text-sm shadow-soft"><span>{k + 1}. {b.display_name || "Élève"}</span><span className="font-bold">{b.xp} XP</span></li>)}
              {!data?.board?.length && <p className="text-sm text-muted-foreground">Sois le premier au classement !</p>}
            </ol>
            <Link to="/eleve" className="mt-6 block text-center text-sm text-primary underline">← Retour à mon espace</Link>
          </>
        )}
      </main>
    </div>
  );
}
