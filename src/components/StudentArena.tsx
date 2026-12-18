import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { ChessChampionship } from "@/components/ChessArena";

type Q = { q: string; c: string[]; a: number; why: string };
type Game = "prof" | "clash" | "pieges";

const BANK: Q[] = [
  { q: "Le gène SRY est porté par le chromosome…", c: ["X", "Y", "21", "1"], a: 1, why: "SRY (TDF) est sur le chromosome Y et déclenche la formation des testicules." },
  { q: "La méiose produit des cellules…", c: ["diploïdes", "haploïdes", "triploïdes", "identiques à la mère"], a: 1, why: "La méiose divise par deux le nombre de chromosomes." },
  { q: "Les lymphocytes B produisent…", c: ["des anticorps", "de l'insuline", "des hématies", "des neurotransmetteurs"], a: 0, why: "Les plasmocytes issus des LB sécrètent les anticorps." },
  { q: "Le lac Assal se situe…", c: ["au-dessus du niveau de la mer", "sous le niveau de la mer", "au sommet d'un volcan", "en Éthiopie"], a: 1, why: "Le lac Assal est à environ −155 m, point le plus bas d'Afrique." },
  { q: "La dérivée de x² est…", c: ["x", "2x", "x³/3", "2"], a: 1, why: "(xⁿ)' = n·xⁿ⁻¹ donc (x²)' = 2x." },
  { q: "Un test-cross croise un individu avec…", c: ["un hybride", "un homozygote récessif", "un homozygote dominant", "lui-même"], a: 1, why: "Le parent homozygote récessif révèle les gamètes de l'autre." },
  { q: "L'unité de la force est…", c: ["le joule", "le watt", "le newton", "le pascal"], a: 2, why: "La force s'exprime en newtons (N)." },
  { q: "Les canaux de Müller régressent sous l'effet de…", c: ["la testostérone", "l'AMH", "l'œstrogène", "la progestérone"], a: 1, why: "Piège classique : c'est l'AMH, pas la testostérone (expériences de Jost)." },
  { q: "Le message nerveux le long d'un axone est codé en…", c: ["amplitude", "fréquence des potentiels d'action", "durée du PA", "couleur"], a: 1, why: "Le PA a une amplitude constante ; l'intensité est codée en fréquence." },
  { q: "Le VIH infecte surtout les…", c: ["LT4", "hématies", "LB", "plaquettes"], a: 0, why: "Le VIH cible les lymphocytes T CD4." },
  { q: "Dans le rift d'Afar, les plaques…", c: ["convergent", "divergent", "restent fixes", "subductent"], a: 1, why: "Djibouti est une zone de divergence (ouverture océanique)." },
  { q: "lim (1/x) quand x → +∞ vaut…", c: ["+∞", "1", "0", "−∞"], a: 2, why: "1/x tend vers 0." },
];
const TRAPS: Q[] = BANK.filter((_, i) => [1, 3, 7, 8, 10].includes(i));
const SCHOOLS = ["Lycée d'État de Djibouti", "Lycée de Balbala", "Lycée de Boulaos", "Lycée d'Ambouli", "Lycée d'Ali Sabieh", "Lycée de Tadjourah", "Lycée de Dikhil", "Lycée d'Obock", "Lycée d'Arta", "Candidat libre"];
const WA = "25377121928";
const GAMES: { id: Game; title: string; desc: string }[] = [
  { id: "prof", title: "⚡ Bats le Prof IA", desc: "5 questions, 60 secondes. Fais 10/10 !" },
  { id: "clash", title: "🏆 Clash des Lycées", desc: "Gagne des points pour ton lycée." },
  { id: "pieges", title: "🎯 Chasseur de Pièges", desc: "Repère les pièges classiques du Bac." },
];

function pick(list: Q[], n: number) { return [...list].sort(() => Math.random() - 0.5).slice(0, n); }

export function StudentArena() {
  const qc = useQueryClient();
  const { data: open } = useQuery({ queryKey: ["arena-open"], queryFn: async () => (await supabase.rpc("is_arena_open")).data ?? false });
  const { data: board } = useQuery({ queryKey: ["arena-board"], queryFn: async () => (await supabase.rpc("school_leaderboard")).data ?? [], enabled: !!open });
  const [game, setGame] = useState<Game | null>(null);
  const [school, setSchool] = useState("");
  const [qs, setQs] = useState<Q[]>([]);
  const [i, setI] = useState(0);
  const [good, setGood] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [time, setTime] = useState(60);
  const done = game && i >= qs.length;

  useEffect(() => {
    if (game !== "prof" || done) return;
    if (time <= 0) { setI(qs.length); return; }
    const t = setTimeout(() => setTime((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [game, time, done, qs.length]);

  useEffect(() => {
    if (!done || !game) return;
    const score = Math.round((good / qs.length) * 10);
    supabase.from("game_scores").insert({ game, score, school: game === "clash" ? school : null }).then(({ error }) => {
      if (error) toast.error("Score non enregistré : l'arène est peut-être fermée.");
      else qc.invalidateQueries({ queryKey: ["arena-board"] });
    });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  function start(g: Game) {
    if (g === "clash" && !school) { toast.error("Choisis d'abord ton lycée."); return; }
    setGame(g); setQs(g === "pieges" ? pick(TRAPS, 5) : pick(BANK, 5)); setI(0); setGood(0); setChosen(null); setTime(60);
  }
  function answer(k: number) {
    if (chosen !== null) return;
    setChosen(k);
    if (k === qs[i]!.a) setGood((g) => g + 1);
    if (game !== "pieges") setTimeout(next, 700);
  }
  function next() { setChosen(null); setI((n) => n + 1); }

  if (open === undefined) return null;
  if (!open) return (
    <section className="rounded-xl border bg-card p-5 text-center">
      <h2 className="text-lg font-semibold">🎮 L'Arène des Jeux</h2>
      <p className="mt-2 text-sm text-muted-foreground">L'Arène est fermée pendant la semaine pour favoriser les cours. Rendez-vous vendredi et samedi pour « Bats le Prof », le Clash des Lycées et le Chasseur de Pièges !</p>
    </section>
  );

  const score = qs.length ? Math.round((good / qs.length) * 10) : 0;
  const share = `J'ai fait ${score}/10 au défi DjibEduc ! Qui peut faire mieux ? 👉 https://www.djiboutiai.app`;

  return (
    <section className="rounded-xl border bg-card p-5 space-y-4">
      <h2 className="text-lg font-semibold">🎮 L'Arène des Jeux — ouverte !</h2>
      <Button asChild variant="outline"><Link to="/echecs" search={{code:""}}>♟ Échecs · Solo et duels inter-lycées</Link></Button>
      {!game && (
        <>
          <select className="w-full rounded-md border bg-background p-2 text-sm" value={school} onChange={(e) => setSchool(e.target.value)}>
            <option value="">Mon lycée (pour le Clash)…</option>
            {SCHOOLS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="grid gap-3 sm:grid-cols-3">
            {GAMES.map((g) => (
              <button key={g.id} onClick={() => start(g.id)} className="rounded-lg border p-4 text-left hover:bg-accent">
                <div className="font-semibold">{g.title}</div>
                <div className="text-sm text-muted-foreground">{g.desc}</div>
              </button>
            ))}
          </div>
          {!!board?.length && (
            <div>
              <h3 className="font-medium">Tableau d'honneur des lycées (7 jours)</h3>
              <ol className="mt-2 space-y-1 text-sm">
                {board.map((b, n) => <li key={b.school}>{n + 1}. {b.school} — {b.points} pts ({b.players} élèves)</li>)}
              </ol>
            </div>
          )}
        </>
      )}
      {game && !done && qs[i] && (
        <div className="space-y-3">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Question {i + 1}/{qs.length}</span>{game === "prof" && <span>⏱ {time}s</span>}
          </div>
          <p className="font-medium">{qs[i]!.q}</p>
          <div className="grid gap-2">
            {qs[i]!.c.map((c, k) => (
              <Button key={k} variant={chosen === null ? "outline" : k === qs[i]!.a ? "default" : chosen === k ? "destructive" : "outline"} onClick={() => answer(k)} className="justify-start">{c}</Button>
            ))}
          </div>
          {game === "pieges" && chosen !== null && (
            <div className="space-y-2"><p className="text-sm rounded-md bg-muted p-3">💡 {qs[i]!.why}</p><Button onClick={next}>Suivant</Button></div>
          )}
        </div>
      )}
      {done && (
        <div className="space-y-3 text-center">
          <p className="text-2xl font-bold">{score}/10</p>
          <p>{score === 10 ? "🏆 Bravo, tu as battu le Prof IA !" : "Bien joué ! Retente pour viser le 10/10."}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild><a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer">Partager sur WhatsApp</a></Button>
            {score === 10 && <Button asChild variant="outline"><a href={`https://wa.me/${WA}?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer">Valider mon 10/10</a></Button>}
            <Button variant="ghost" onClick={() => setGame(null)}>Retour</Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function ArenaAdmin() {
  const qc = useQueryClient();
  const { data: mode } = useQuery({ queryKey: ["arena-mode"], queryFn: async () => (await supabase.from("arena_settings").select("mode").eq("id", 1).maybeSingle()).data?.mode ?? "weekend" });
  async function set(m: string) {
    const { error } = await supabase.from("arena_settings").update({ mode: m, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) { toast.error(error.message); return; }
    toast.success("Arène mise à jour");
    qc.invalidateQueries({ queryKey: ["arena-mode"] }); qc.invalidateQueries({ queryKey: ["arena-open"] });
  }
  const opts = [["weekend", "Automatique : vendredi et samedi"], ["open", "Ouverte maintenant"], ["closed", "Fermée"]] as const;
  return (
    <div className="rounded-xl border bg-card p-5 space-y-3">
      <h2 className="font-semibold">🎮 Arène des jeux élèves</h2>
      <div className="flex flex-wrap gap-2">
        {opts.map(([m, l]) => <Button key={m} size="sm" variant={mode === m ? "default" : "outline"} onClick={() => set(m)}>{l}</Button>)}
      </div>
      <ChessChampionship admin />
    </div>
  );
}
