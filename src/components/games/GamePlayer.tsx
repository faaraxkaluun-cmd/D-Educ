import { ReadAloud } from "@/components/ReadAloud";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkStep, submitGame } from "@/lib/games.functions";
import { TIME_LIMIT, answerPoints, BADGES, isChoiceKind, type GameKind } from "@/lib/game-scoring";

export type PlayableGame = { id: string; kind: GameKind; title: string; questions?: { q: string; c: string[] }[]; intro?: string; items?: { s: string }[]; lefts?: string[]; rights?: string[]; svg?: string };
type Result = Awaited<ReturnType<typeof submitGame>>;

export function GamePlayer({ game, onExit, onAgain }: { game: PlayableGame; onExit: () => void; onAgain: () => void }) {
  const check = useServerFn(checkStep);
  const submit = useServerFn(submitGame);
  const [result, setResult] = useState<Result | null>(null);
  const [sending, setSending] = useState(false);
  const finish = async (payload: { id: string; answers: { answer: number | boolean | string; seconds: number }[]; pairs: { l: number; r: string }[]; wrongTries: number; seconds: number }) => {
    setSending(true);
    try { setResult(await submit({ data: payload })); } catch (e) { toast.error((e as Error).message); } finally { setSending(false); }
  };
  if (result) return <Summary r={result} onExit={onExit} onAgain={onAgain} />;
  if (sending) return <p className="py-16 text-center font-semibold text-muted-foreground">Calcul de ton score…</p>;
  return game.kind === "relie" || game.kind === "schema"
    ? <Match game={game} check={check} onDone={(pairs, wrongTries, seconds) => finish({ id: game.id, pairs, wrongTries, seconds, answers: [] })} />
    : <Sequence game={game} check={check} onDone={(answers) => finish({ id: game.id, answers, pairs: [], wrongTries: 0, seconds: 0 })} />;
}

function Sequence({ game, check, onDone }: { game: PlayableGame; check: any; onDone: (a: { answer: number | boolean; seconds: number }[]) => void }) {
  const kind = game.kind; const limit = TIME_LIMIT[kind];
  const choice = isChoiceKind(kind); const escape = kind === "evasion";
  const steps = choice ? game.questions! : game.items!;
  const [doors, setDoors] = useState<boolean[]>([]); const opened = doors.filter(Boolean).length;
  const [i, setI] = useState(0); const [left, setLeft] = useState(limit);
  const [fb, setFb] = useState<{ picked: number | boolean; correct: boolean; expected: string; why: string } | null>(null);
  const [score, setScore] = useState(0); const [streak, setStreak] = useState(0);
  const answers = useRef<{ answer: number | boolean; seconds: number }[]>([]);
  const started = useRef(Date.now());
  useEffect(() => { started.current = Date.now(); setLeft(limit); }, [i, limit]);
  useEffect(() => {
    if (fb) return;
    const t = setInterval(() => { const l = limit - (Date.now() - started.current) / 1000; setLeft(Math.max(0, l)); if (l <= 0) pick(choice ? -1 : null as any); }, 250);
    return () => clearInterval(t);
  });
  const pick = async (answer: number | boolean) => {
    if (fb) return;
    const seconds = (Date.now() - started.current) / 1000;
    answers.current[i] = { answer: answer ?? -1, seconds };
    setFb({ picked: answer, correct: false, expected: "…", why: "" });
    try {
      const r = await check({ data: { id: game.id, index: i, answer: answer ?? -1 } });
      const s = r.correct ? streak + 1 : 0; setStreak(s); setDoors((d) => { const n = [...d]; n[i] = r.correct; return n; });
      setScore((x) => x + answerPoints(r.correct, seconds, limit, s));
      setFb({ picked: answer, ...r });
    } catch (e) { toast.error((e as Error).message); setFb(null); }
  };
  const next = () => { setFb(null); if (i + 1 >= steps.length) onDone(answers.current); else setI(i + 1); };
  const cur: any = steps[i];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm font-bold">
        <span>{i + 1}/{steps.length}</span>
        <span className="text-primary">⭐ {score}{streak >= 3 && " 🔥 x1,2"}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(left / limit) * 100}%` }} /></div>
      {escape && (
        <div className="rounded-2xl border border-border bg-card p-3 text-center">
          {i === 0 && game.intro && <p className="mb-2 text-sm text-muted-foreground">{game.intro}</p>}
          <p className="text-2xl tracking-widest" aria-label={`${opened} porte(s) ouverte(s)`}>{steps.map((_, k) => (doors[k] === true ? "🔓" : doors[k] === false ? "❌" : k === i ? "🚪" : "🔒")).join(" ")}</p>
          <p className="mt-1 text-xs font-bold text-primary">Porte {i + 1} sur {steps.length} · {opened} ouverte(s)</p>
        </div>
      )}
      <p className="rounded-2xl bg-card p-4 text-lg font-bold text-foreground shadow-soft">{escape && "🧩 "}{choice ? cur.q : cur.s}</p>
      <div className="mt-2"><ReadAloud text={choice ? cur.q : cur.s} /></div>
      {choice ? (
        <div className="grid gap-3">
          {cur.c.map((c: string, k: number) => (
            <button key={k} disabled={!!fb} onClick={() => pick(k)} className={`game-choice ${fb && fb.picked === k ? (fb.correct ? "game-good" : "game-bad") : ""} ${fb && !fb.correct && fb.expected === c ? "game-good" : ""}`}>{String.fromCharCode(65 + k)}. {c}</button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {[true, false].map((v) => (
            <button key={String(v)} disabled={!!fb} onClick={() => pick(v)} className={`game-choice text-center text-xl ${v ? "game-good" : "game-bad"} ${fb && fb.picked !== v ? "opacity-40" : ""}`}>{v ? "✅ Vrai" : "❌ Faux"}</button>
          ))}
        </div>
      )}
      {fb && fb.expected !== "…" && (
        <div className={`rounded-2xl p-4 ${fb.correct ? "game-good" : "game-bad"} game-choice`}>
          <p className="font-bold">{fb.correct ? (escape ? "Porte ouverte ! 🔓" : "Bravo ! 🎉") : `Réponse : ${fb.expected}`}</p>
          <p className="mt-1 text-sm font-normal">{fb.why}</p>
          <Button className="mt-3 w-full" size="lg" onClick={next}>{i + 1 >= steps.length ? (escape ? (opened === steps.length ? "Je m'évade ! 🏃" : "Voir mon score") : "Voir mon score") : escape ? "Porte suivante →" : "Suivant →"}</Button>
        </div>
      )}
    </div>
  );
}

function Match({ game, check, onDone }: { game: PlayableGame; check: any; onDone: (p: { l: number; r: string }[], wrong: number, s: number) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const [done, setDone] = useState<{ l: number; r: string }[]>([]);
  const [bad, setBad] = useState<string | null>(null);
  const [wrong, setWrong] = useState(0);
  const start = useRef(Date.now());
  const tap = async (r: string) => {
    if (sel === null || done.some((d) => d.r === r)) return;
    const res = await check({ data: { id: game.id, index: sel, answer: r } }).catch((e: Error) => { toast.error(e.message); return null; });
    if (!res) return;
    if (res.correct) {
      const nd = [...done, { l: sel, r }]; setDone(nd); setSel(null);
      if (nd.length === game.lefts!.length) setTimeout(() => onDone(nd, wrong, (Date.now() - start.current) / 1000), 400);
    } else { setWrong((w) => w + 1); setBad(r); setTimeout(() => setBad(null), 600); }
  };
  return (
    <div>
      {game.svg && <div className="mb-3 overflow-hidden rounded-2xl border border-border bg-card p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: game.svg }} />}
      <p className="mb-3 text-sm text-muted-foreground">{game.svg ? "Touche un repère, puis sa légende." : "Touche une notion, puis sa définition."} Erreurs : {wrong}</p>
      <div className="mb-3"><ReadAloud text={game.svg ? "Touche un repère, puis sa légende." : "Touche une notion, puis sa définition."} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3">{game.lefts!.map((l, i) => {
          const ok = done.some((d) => d.l === i);
          return <button key={i} disabled={ok} onClick={() => setSel(i)} className={`game-choice w-full text-sm ${ok ? "game-good" : sel === i ? "game-sel" : ""}`}>{l}</button>;
        })}</div>
        <div className="space-y-3">{game.rights!.map((r) => {
          const ok = done.some((d) => d.r === r);
          return <button key={r} disabled={ok} onClick={() => tap(r)} className={`game-choice w-full text-xs ${ok ? "game-good" : bad === r ? "game-bad" : ""}`}>{r}</button>;
        })}</div>
      </div>
    </div>
  );
}

function Summary({ r, onExit, onAgain }: { r: Result; onExit: () => void; onAgain: () => void }) {
  return (
    <div className="space-y-4 text-center">
      <p className="text-5xl">{r.correct === r.total ? "🏆" : r.correct / r.total >= 0.5 ? "🎉" : "💪"}</p>
      <p className="text-3xl font-extrabold text-primary">{r.score} points</p>
      <p className="font-semibold">{r.correct}/{r.total} bonnes réponses</p>
      <div className="flex justify-center gap-3 text-sm font-bold"><span className="rounded-full bg-muted px-3 py-1">🪙 +{r.coins}</span><span className="rounded-full bg-muted px-3 py-1">✨ +{r.xp} XP</span></div>
      {r.replay && <p className="text-xs text-muted-foreground">Partie rejouée aujourd'hui : pas de pièces, XP réduits.</p>}
      {r.newBadges.length > 0 && <p className="font-bold">Nouveau badge : {r.newBadges.map((b) => BADGES[b] ?? b).join(", ")}</p>}
      {r.mistakes.length > 0 && (
        <div className="space-y-2 text-left">
          <p className="font-bold">À revoir :</p>
          {r.mistakes.map((m, k) => <div key={k} className="game-choice game-bad"><p className="text-sm">{m.q}</p><p className="text-sm">→ {m.expected}</p><p className="text-xs font-normal">{m.why}</p></div>)}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3"><Button size="lg" variant="outline" onClick={onExit}>Menu</Button><Button size="lg" onClick={onAgain}>Rejouer</Button></div>
    </div>
  );
}
