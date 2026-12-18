import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Maximize, ExternalLink, RotateCcw, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { saveMissionResult } from '@/lib/missions.functions';
import { acceptMissionMessage, missionShare, type MissionResult } from '@/lib/missions';
import type { Database } from '@/integrations/supabase/types';
type Mission=Database['public']['Tables']['missions']['Row'];
export function MissionPlayer({mission:m}:{mission:Mission}){
 const frame=useRef<HTMLIFrameElement>(null);const area=useRef<HTMLDivElement>(null);
 const [state,setState]=useState('loading');const [retry,setRetry]=useState(0);const [result,setResult]=useState<MissionResult|null>(null);const [saved,setSaved]=useState(false);const [uid,setUid]=useState<string|null>(null);
 const save=useServerFn(saveMissionResult);
 useEffect(()=>{void supabase.auth.getUser().then(({data})=>setUid(data.user?.id ?? null));},[]);
 useEffect(()=>{
  if(!m.game_url)return;
  setState('loading');const timer=setTimeout(()=>setState(s=>s==='loading'?'uncertain':s),15000);
  const receive=(e:MessageEvent)=>{
   if(e.origin!==new URL(m.game_url ?? '').origin || e.source!==frame.current?.contentWindow)return;
   if(e.data?.type==='djibeduc:ready' && e.data?.missionId===m.slug){setState('ready');return;}
   const r=acceptMissionMessage(e.data,e.origin,m.game_url ?? '',true,m.slug);if(!r)return;
   setState('ready');setResult(r);setSaved(false);
   if(uid){void save({data:r}).then(()=>setSaved(true)).catch(()=>toast.error('Résultat non enregistré. Réessayez avec le bouton ci-dessous.'));}
   else{try{const old=JSON.parse(sessionStorage.getItem('djibeduc-mission-guest') ?? '[]');sessionStorage.setItem('djibeduc-mission-guest',JSON.stringify([{title:m.title,...r},...(Array.isArray(old)?old:[])].slice(0,30)));}catch{}}
  };window.addEventListener('message',receive);return()=>{clearTimeout(timer);window.removeEventListener('message',receive);};
 },[m.game_url,m.slug,m.title,retry,uid,save]);
 if(!m.game_url)return <p className="py-12 text-center text-muted-foreground">L’adresse du jeu sera disponible prochainement. Les autres missions restent accessibles au catalogue.</p>;
 return <>
 <div className="mb-3 flex flex-wrap gap-2"><Button variant="outline" title="Plein écran" onClick={()=>{void area.current?.requestFullscreen().catch(()=>toast.info('Le plein écran est indisponible sur ce navigateur.'));}}><Maximize className="h-4 w-4"/>Plein écran</Button><Button asChild variant="outline"><a href={m.game_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4"/>Ouvrir le jeu</a></Button><Button variant="outline" onClick={()=>setRetry(x=>x+1)}><RotateCcw className="h-4 w-4"/>Recharger</Button></div>
 {state==='loading'&&<p role="status" className="mb-3 text-sm text-muted-foreground">Chargement du jeu…</p>}
 {state==='uncertain'&&<p role="status" className="mb-3 text-sm text-muted-foreground">Si le jeu ne s’affiche pas, rechargez-le ou ouvrez-le dans un nouvel onglet. La synchronisation des résultats attend l’activation par le jeu.</p>}
 <div ref={area} className="h-[80dvh] min-h-[480px] w-full bg-card"><iframe key={retry} ref={frame} title={m.title} src={m.game_url} className="h-full w-full border-0" allow="fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads" referrerPolicy="strict-origin-when-cross-origin" onError={()=>setState('uncertain')} onLoad={()=>frame.current?.contentWindow?.postMessage({type:'djibeduc:init',missionId:m.slug},new URL(m.game_url ?? '').origin)}/></div>
 {result&&<section className="mt-5 border-t border-border py-5"><h2 className="text-xl font-bold">{result.status==='completed'?'Mission terminée !':'Mission en cours'} · {result.score} points</h2><p className="text-sm text-muted-foreground">Résultat déclaré, non certifié{saved?' · Enregistré dans votre historique':''}</p>{result.status==='completed'&&<><p className="my-3 font-semibold">🏆 {m.diploma_title} — votre diplôme reste disponible dans le jeu.</p><Button asChild><a href={`https://wa.me/?text=${encodeURIComponent(missionShare(m.title,m.diploma_title,result.score,m.slug))}`} target="_blank" rel="noopener noreferrer"><Share2 className="h-4 w-4"/>PARTAGER MON EXPLOIT SUR WHATSAPP</a></Button></>}{uid&&!saved&&<Button variant="outline" className="mt-3" onClick={()=>{void save({data:result}).then(()=>setSaved(true)).catch(()=>toast.error('Enregistrement impossible.'));}}>Enregistrer mon résultat</Button>}{!uid&&<p className="mt-4 text-sm text-muted-foreground"><Link to="/auth" className="text-primary underline">Crée ton compte DjibEduc</Link> pour conserver tes résultats, retrouver tes diplômes et suivre ta progression.</p>}</section>}
 </>;
}
