import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { Dna, Fingerprint, Trophy, Clock, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { myMissionResults } from '@/lib/missions.functions';
import { GAME_KINDS, COMING_SOON } from '@/lib/game-scoring';
import type { Database } from '@/integrations/supabase/types';
type Mission = Database['public']['Tables']['missions']['Row'];
export function MissionCatalog({ missions }: { missions: Mission[] }) {
  const [tab,setTab]=useState('missions'); const [uid,setUid]=useState<string|null>(null);
  useEffect(()=>{void supabase.auth.getUser().then(({data})=>setUid(data.user?.id ?? null));},[]);
  const stats=useServerFn(myMissionResults);
  const {data,error}=useQuery({queryKey:['mission-history',uid],queryFn:()=>stats(),enabled:!!uid && tab==='success'});
  return <>
    <h1 className="text-3xl font-extrabold">🎮 Réviser en jouant</h1>
    <p className="mt-2 font-semibold text-primary">DJIB EDUC – APPRENDS, JOUE ET RÉUSSIS !</p>
    <div className="my-6 flex flex-wrap gap-2" role="tablist" aria-label="Catégories">
      {[['games','Jeux pédagogiques'],['missions','Missions scientifiques'],['success','Mes réussites']].map(([id,label])=><Button key={id} role="tab" aria-selected={tab===id} variant={tab===id?'default':'outline'} onClick={()=>setTab(id ?? 'missions')}>{label}</Button>)}
    </div>
    {tab==='missions' && <div className="grid gap-5 sm:grid-cols-2">{missions.map(m=><article key={m.id} className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
      <div className="flex aspect-[16/7] items-center justify-center bg-accent text-primary">{m.cover_url?<img src={m.cover_url} alt={m.title} className="h-full w-full object-cover"/>:m.slug==='genome'?<Dna className="h-24 w-24"/>:<Fingerprint className="h-24 w-24"/>}</div>
      <div className="p-5"><p className="text-sm font-semibold text-teal">{m.subject} · {m.level}</p><h2 className="mt-2 text-xl font-bold">{m.title}</h2><p className="mt-2 text-sm text-muted-foreground">{m.description}</p><p className="mt-3 text-sm">🏆 {m.diploma_title}</p><p className="my-3 flex items-center gap-2 text-xs text-muted-foreground"><Clock className="h-4 w-4"/>{m.duration} min · {m.difficulty}</p><Button asChild className="w-full"><Link to="/jeux/mission/$slug" params={{slug:m.slug}}>COMMENCER <ArrowRight className="h-4 w-4"/></Link></Button></div>
    </article>)}</div>}
    {tab==='games' && <><div className="grid gap-3 sm:grid-cols-2">{GAME_KINDS.map(k=><article key={k.id} className={`game-card game-${k.id} p-5`}><h2 className="text-xl font-bold">{k.emoji} {k.title}</h2><p className="my-3 text-sm text-muted-foreground">{k.desc}</p><Button asChild><Link to="/jeux-classiques" search={{}}>Jouer</Link></Button></article>)}</div><p className="mt-5 text-sm text-muted-foreground">Bientôt : {COMING_SOON.join(' · ')}</p></>}
    {tab==='success' && <section><h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><Trophy/> Mes réussites</h2>{!uid?<><p className="text-muted-foreground">Les résultats des missions restent temporairement sur cet appareil.</p><GuestHistory/><Button asChild className="mt-4"><Link to="/auth">Conserver mes réussites</Link></Button></>:error?<p role="alert">Impossible de charger l’historique.</p>:!data?<p>Chargement…</p>:<><p className="mb-4 font-semibold">{new Set(data.missions.filter(x=>x.status==='completed').map(x=>x.mission_slug)).size} mission(s) terminée(s) / {missions.length} actuellement disponibles</p>{data.missions.map(r=><div key={r.id} className="mb-3 border-b border-border py-3"><p className="font-bold">{r.mission_title} · {r.score} points</p><p className="text-sm">{r.status==='completed'?`🏆 ${r.diploma_title}`:'En cours'} · {new Date(r.completed_at).toLocaleDateString('fr-FR')}</p><p className="text-xs text-muted-foreground">Résultat déclaré, non certifié · {r.attempts} tentative(s)</p></div>)}<h3 className="mt-6 font-bold">Historique des jeux</h3>{data.games.map(r=><p key={r.id} className="border-b border-border py-3 text-sm">{r.learning_games?.title ?? 'Jeu'} · {r.score} points · {r.correct}/{r.total}</p>)}{!data.missions.length && !data.games.length && <p className="text-muted-foreground">Aucune partie enregistrée pour le moment.</p>}</>}</section>}
  </>;
}
function GuestHistory(){const [rows,setRows]=useState<{title:string;score:number}[]>([]);useEffect(()=>{try{const raw=JSON.parse(sessionStorage.getItem('djibeduc-mission-guest') ?? '[]');if(Array.isArray(raw))setRows(raw.filter(x=>typeof x?.title==='string'&&typeof x?.score==='number'));}catch{}},[]);return <>{rows.map((r,i)=><p key={i} className="mt-3 text-sm">{r.title} · {r.score} points · non certifié</p>)}</>;}
