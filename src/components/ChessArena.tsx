import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Chess, type Square } from "chess.js";
import { Crown, Flag, RotateCcw, Share2, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { chessAction } from "@/lib/chess.functions";
import { chessResult, computerMove, legalTargets, replayChess, type ChessMove } from "@/lib/chess";

type Standings = { schools: { school: string; points: number; players: number }[]; players: { name: string; school: string; points: number }[] };
const PIECES = { w: {k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"}, b: {k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"} };
const PIECE_NAMES = {k:"roi",q:"dame",r:"tour",b:"fou",n:"cavalier",p:"pion"};

function useChessRefresh(userId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => { void qc.invalidateQueries({queryKey:["chess"]}); };
    const channel = supabase.channel(`chess-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes",{event:"*",schema:"public",table:"chess_duels"},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"chess_championships"},refresh).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [qc,userId]);
}

export function ChessChampionship({ admin = false }: { admin?: boolean }) {
  const qc = useQueryClient(); const [title,setTitle] = useState("Championnat inter-lycées"); const [busy,setBusy] = useState(false);
  const { data: seasons = [], error } = useQuery({queryKey:["chess","seasons"],queryFn:async () => {
    const r = await supabase.from("chess_championships").select("*").order("started_at",{ascending:false}).limit(12);
    if(r.error) throw r.error; return r.data;
  },refetchInterval:30000});
  const [selected,setSelected] = useState("");
  const season = seasons.find(s=>s.id===selected) ?? seasons[0];
  const active = seasons.find(s=>s.status==="active");
  const {data: board} = useQuery({queryKey:["chess","standings",season?.id],enabled:!!season,queryFn:async () => {
    if(!season) return null;
    const r = await supabase.rpc("chess_standings",{_championship:season.id}); if(r.error) throw r.error;
    return r.data as unknown as Standings;
  },refetchInterval:15000});
  async function manage(action:"start"|"close"): Promise<void> {
    setBusy(true);
    const r = await supabase.rpc("manage_chess_championship",{_action:action,_title:title});
    setBusy(false); if(r.error) { toast.error(r.error.message); return; }
    toast.success(action==="start"?"Championnat lancé":"Championnat clôturé");
    setSelected(""); void qc.invalidateQueries({queryKey:["chess"]});
  }
  const share = `🏆 ${season?.title ?? "DjibEduc"}\n${board?.schools.slice(0,3).map((s,i)=>`${i+1}. ${s.school} : ${s.points} pts`).join("\n") ?? ""}\nhttps://www.djiboutiai.app/echecs`;
  return <section className="space-y-4 border-t border-border py-6">
    <div className="flex items-center gap-2"><Trophy className="text-icon-amber"/><h2 className="text-xl font-semibold">Championnat inter-lycées</h2></div>
    {admin && <div className="space-y-3">
      <Input aria-label="Nom du championnat" maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} disabled={!!active}/>
      <div className="flex flex-wrap gap-2"><Button disabled={busy||!!active||title.trim().length<3} onClick={()=>manage("start")}>Lancer le championnat</Button>
        {active && <Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm("Clôturer le championnat ? Les duels inachevés seront annulés.")) void manage("close");}}>Clôturer le championnat</Button>}</div>
    </div>}
    {error && <p className="text-destructive">Classement indisponible.</p>}
    {!season ? <p className="text-muted-foreground">Aucun championnat lancé.</p> : <>
      <div className="flex flex-wrap items-center gap-3"><select aria-label="Championnat" className="max-w-full rounded-md border bg-background p-2" value={season.id} onChange={e=>setSelected(e.target.value)}>{seasons.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select><span className="text-sm text-muted-foreground">{season.status==="active"?"En cours":"Clôturé"}</span></div>
      <p className="text-sm text-muted-foreground">Victoire : 3 points · Nulle : 1 point chacun · Défaite : 0 point. Duels entre deux lycées différents.</p>
      {!board?.schools.length ? <p className="text-sm text-muted-foreground">Aucune partie terminée.</p> : <div className="grid gap-6 sm:grid-cols-2">
        <div><h3 className="mb-2 font-semibold">Classement des lycées</h3><ol className="space-y-2">{board.schools.map((s,i)=><li key={s.school} className="flex items-start justify-between gap-2 border-b py-2 text-sm"><span>{i<3?"🏆":""} {i+1}. {s.school}</span><strong className="shrink-0">{s.points} pts</strong></li>)}</ol></div>
        <div><h3 className="mb-2 font-semibold">Top 5 des élèves</h3><ol className="space-y-2">{board.players.map((p,i)=><li key={`${p.name}-${i}`} className="text-sm">{i+1}. {p.name} · {p.school} <strong>{p.points} pts</strong></li>)}</ol></div>
      </div>}
      <Button asChild variant="outline"><a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer"><Share2/>Partager le classement</a></Button>
    </>}
  </section>;
}

export function ChessArena({ userId, initialCode = "" }: { userId: string; initialCode?: string }) {
  const qc = useQueryClient(); const act = useServerFn(chessAction); useChessRefresh(userId);
  const [mode,setMode] = useState<"solo"|"duel">(initialCode?"duel":"solo");
  const [soloMoves,setSoloMoves] = useState<ChessMove[]>([]); const [depth,setDepth] = useState(1);
  const [name,setName] = useState(""); const [school,setSchool] = useState(""); const [code,setCode] = useState(initialCode);
  const [ranked,setRanked] = useState(true); const [busy,setBusy] = useState(false); const [thinking,setThinking] = useState(false);
  const [selected,setSelected] = useState<Square|null>(null); const [promotion,setPromotion] = useState<ChessMove|null>(null);
  const [soloResigned,setSoloResigned] = useState(false);
  const {data:open} = useQuery({queryKey:["arena-open"],queryFn:async()=>{const r=await supabase.rpc("is_arena_open"); if(r.error) throw r.error; return !!r.data;},refetchInterval:30000});
  const {data:duel,error:duelError} = useQuery({queryKey:["chess","duel",userId],queryFn:async()=>{
    const r=await supabase.from("chess_duels").select("*").or(`white_id.eq.${userId},black_id.eq.${userId}`).order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(r.error) throw r.error; return r.data;
  },refetchInterval:5000});
  const {data:seasons=[]} = useQuery({queryKey:["chess","active"],queryFn:async()=>{
    const r=await supabase.from("chess_championships").select("*").eq("status","active");if(r.error) throw r.error;return r.data;
  },refetchInterval:15000});
  const moves = mode==="solo" ? soloMoves : (Array.isArray(duel?.moves)?duel.moves:[]) as ChessMove[];
  const chess = replayChess(moves);
  const myColor = mode==="solo"||duel?.white_id===userId?"w":"b";
  const result = mode==="solo" ? (soloResigned?"black":chessResult(chess)) : duel?.result;
  const playable = !!open&&!busy&&!thinking&&!result&&(mode==="solo"||duel?.status==="playing")&&chess.turn()===myColor;
  const targets = selected?legalTargets(chess,selected):[];
  const squares = chess.board().flat().map((p,i)=>({p,square:`${"abcdefgh"[i%8]}${8-Math.floor(i/8)}` as Square,index:i}));
  if(myColor==="b") squares.reverse();
  useEffect(()=>{setSelected(null);setPromotion(null);},[mode,duel?.version]);
  useEffect(()=>{
    if(mode!=="solo"||soloResigned||!open) return;
    const c=replayChess(soloMoves);if(c.turn()!=="b"||c.isGameOver()) return;
    setThinking(true);
    const t=setTimeout(()=>{const move=computerMove(c,depth);if(move) setSoloMoves(m=>[...m,{from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})}]);setThinking(false);},250);
    return ()=>{clearTimeout(t);setThinking(false);};
  },[soloMoves,mode,depth,open,soloResigned]);
  async function action(action:"move"|"cancel"|"resign"|"offer-draw"|"accept-draw",move?:ChessMove) {
    if(!duel) return;setBusy(true);
    try {await act({data:{id:duel.id,version:duel.version,action,move:move as {from:string;to:string;promotion?:"q"|"r"|"b"|"n"}|undefined}});await qc.invalidateQueries({queryKey:["chess"]});}
    catch(e){toast.error(e instanceof Error?e.message:"Action impossible");await qc.invalidateQueries({queryKey:["chess"]});}
    finally{setBusy(false);}
  }
  function movePiece(move:ChessMove) {
    setSelected(null);setPromotion(null);
    if(mode==="solo"){try{chess.move({from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})});setSoloMoves(m=>[...m,move]);}catch{toast.error("Coup non autorisé");}}
    else void action("move",move);
  }
  function clickSquare(square:Square) {
    if(!playable||promotion) return;
    if(selected&&targets.includes(square)) {
      const move={from:selected,to:square}; const p=chess.get(selected);
      if(p?.type==="p"&&(square[1]==="8"||square[1]==="1")) setPromotion(move); else movePiece(move);
    } else setSelected(chess.get(square)?.color===myColor?square:null);
  }
  async function connect(join:boolean): Promise<void> {
    if(!name.trim()||!school.trim()) { toast.error("Renseignez votre pseudonyme et votre lycée."); return; }
    setBusy(true);
    const r=join?await supabase.rpc("join_chess_duel",{_code:code,_school:school,_name:name}):await supabase.rpc("create_chess_duel",{_school:school,_name:name,_ranked:ranked&&!!seasons.length});
    setBusy(false);if(r.error){toast.error(r.error.message);return;}
    await qc.invalidateQueries({queryKey:["chess"]});
  }
  const currentDuel=duel&&["waiting","playing"].includes(duel.status);
  const statusText=result?(result==="draw"?"Partie nulle":result===(myColor==="w"?"white":"black")?"Victoire !":"Défaite"):
    !open?"Arène fermée":mode==="duel"&&!duel?"Créez ou rejoignez un duel":mode==="duel"&&duel?.status==="waiting"?"En attente de l’adversaire":mode==="duel"&&duel?.status==="cancelled"?"Duel annulé":thinking?"L’ordinateur réfléchit…":chess.turn()===myColor?"À vous de jouer":"Au tour de l’adversaire";
  const share=`Défi d’échecs DjibEduc ! Code : ${duel?.code}\n${typeof window!=="undefined"?window.location.origin:"https://www.djiboutiai.app"}/echecs?code=${duel?.code}`;
  return <div className="space-y-6">
    <div className="flex flex-wrap gap-2"><Button variant={mode==="solo"?"default":"outline"} onClick={()=>setMode("solo")}><Crown/>Contre l’ordinateur</Button><Button variant={mode==="duel"?"default":"outline"} onClick={()=>setMode("duel")}><Users/>Duel inter-lycées</Button></div>
    {duelError&&<p className="text-destructive">Impossible de charger votre duel.</p>}
    {mode==="duel"&&!currentDuel&&<div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2"><Input aria-label="Pseudonyme" placeholder="Pseudonyme" maxLength={40} value={name} onChange={e=>setName(e.target.value)}/><Input aria-label="Lycée" placeholder="Votre lycée" maxLength={100} value={school} onChange={e=>setSchool(e.target.value)}/></div>
      {!!seasons.length&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ranked} onChange={e=>setRanked(e.target.checked)}/>Participer au championnat : {seasons[0]?.title}</label>}
      <div className="flex flex-wrap gap-2"><Button disabled={busy||!open} onClick={()=>connect(false)}>Créer un défi</Button><Input aria-label="Code du duel" placeholder="Code du duel" className="w-40" maxLength={10} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/><Button variant="outline" disabled={busy||!open||!code.trim()} onClick={()=>connect(true)}>Rejoindre le duel</Button></div>
    </div>}
    {mode==="duel"&&duel&&<div className="space-y-2 text-sm"><p><strong>{duel.white_name}</strong> ({duel.white_school}) · {duel.black_name??"Adversaire attendu"} {duel.black_school?`(${duel.black_school})`:""}</p>
      {duel.status==="waiting"&&<div className="flex flex-wrap items-center gap-3"><strong className="font-mono">Code : {duel.code}</strong><Button asChild variant="outline"><a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer"><Share2/>Défier sur WhatsApp</a></Button><Button variant="ghost" disabled={busy} onClick={()=>action("cancel")}>Annuler le défi</Button></div>}
    </div>}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,480px)_1fr]">
      <div className="min-w-0"><div className="mb-3 flex items-center justify-between gap-2"><strong role="status">{statusText}</strong>{chess.isCheck()&&!result&&<span className="text-destructive">Échec !</span>}</div>
        <div className="chess-board" role="group" aria-label="Échiquier">{squares.map(({p,square,index})=><Button key={square} variant="ghost" aria-label={`${square}${p?` ${PIECE_NAMES[p.type]} ${p.color==="w"?"blanc":"noir"}`:""}`} aria-pressed={selected===square} disabled={!playable||!!promotion} onClick={()=>clickSquare(square)} className={`chess-square ${((Math.floor(index/8)+index%8)%2)?"chess-dark":"chess-light"} ${selected===square?"chess-selected":""} ${targets.includes(square)?"chess-target":""}`}><span className={p?.color==="w"?"chess-white-piece":"chess-black-piece"}>{p?PIECES[p.color][p.type]:""}</span><small>{square}</small></Button>)}</div>
        {promotion&&<div className="mt-3 flex flex-wrap items-center gap-2"><span>Promotion :</span>{(["q","r","b","n"] as const).map(p=><Button key={p} variant="outline" onClick={()=>movePiece({...promotion,promotion:p})}>{PIECES[myColor][p]}</Button>)}</div>}
      </div>
      <div className="space-y-4">
        <h2 className="font-semibold">{mode==="solo"?"Entraînement":"Duel en direct"}</h2>
        {mode==="solo"&&<><select aria-label="Niveau de l’ordinateur" className="w-full rounded-md border bg-background p-2" value={depth} onChange={e=>setDepth(Number(e.target.value))}><option value={0}>Débutant</option><option value={1}>Intermédiaire</option><option value={2}>Avancé</option></select><Button variant="outline" onClick={()=>{setSoloMoves([]);setSelected(null);setSoloResigned(false);}}><RotateCcw/>Nouvelle partie</Button><p className="text-sm text-muted-foreground">Partie d’entraînement, sans points de championnat.</p></>}
        {(mode==="solo"?!result:duel?.status==="playing")&&<Button variant="ghost" disabled={busy} onClick={()=>{if(window.confirm("Abandonner cette partie ?")){if(mode==="solo")setSoloResigned(true);else void action("resign");}}}><Flag/>Abandonner</Button>}
        {mode==="duel"&&duel?.status==="playing"&&<Button variant="outline" disabled={busy} onClick={()=>action(duel.draw_offer&&duel.draw_offer!==userId?"accept-draw":"offer-draw")}>{duel.draw_offer&&duel.draw_offer!==userId?"Accepter la nulle":duel.draw_offer===userId?"Nulle proposée":"Proposer la nulle"}</Button>}
        <div><h3 className="mb-2 text-sm font-semibold">Coups joués</h3><p className="max-h-48 overflow-y-auto text-sm text-muted-foreground">{chess.history().map((m,i)=>`${i%2===0?`${Math.floor(i/2)+1}. `:""}${m}`).join(" ")||"Aucun coup joué."}</p></div>
      </div>
    </div>
    <ChessChampionship/>
    <Button asChild variant="ghost"><Link to="/eleve">Retour à l’espace élève</Link></Button>
  </div>;
}