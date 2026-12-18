import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { missionSchema, resultSchema } from './missions';
export const publicMissions = createServerFn({ method: 'GET' }).handler(async () => {
  const url = process.env['SUPABASE_URL']; const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return [];
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (h.get('Authorization') === `Bearer ${key}` && key.startsWith('sb_')) h.delete('Authorization'); h.set('apikey',key); return fetch(input,{ ...init, headers:h }); } } });
  const { data, error } = await db.from('missions').select('*').eq('active',true).order('created_at');
  if (error) throw new Error('Impossible de charger les missions.'); return data ?? [];
});
export const myMissionResults = createServerFn({ method:'GET' }).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const [missions, games] = await Promise.all([context.supabase.from('mission_results').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(100),context.supabase.from('game_plays').select('id,score,correct,total,created_at,learning_games(title)').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(60)]);
  if (missions.error || games.error) throw new Error('Historique indisponible.'); return { missions:missions.data ?? [], games:games.data ?? [] };
});
export const saveMissionResult = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>resultSchema.parse(v)).handler(async ({data,context})=> {
  const {data:mission,error:loadError} = await context.supabase.from('missions').select('id,slug,title,diploma_title,game_url').eq('slug',data.missionId).eq('active',true).maybeSingle();
  if (loadError || !mission?.game_url) throw new Error('Mission indisponible.');
  if (Date.parse(data.completedAt) > Date.now()+60000) throw new Error('Date invalide.');
  const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
  const {error} = await supabaseAdmin.from('mission_results').upsert({user_id:context.userId,mission_id:mission.id,mission_slug:mission.slug,mission_title:mission.title,diploma_title:mission.diploma_title,score:data.score,attempts:data.attempts,status:data.status,completed_at:data.completedAt,verified:false},{onConflict:'user_id,mission_slug,completed_at'});
  if(error) throw new Error('Résultat non enregistré.'); return {ok:true};
});
export const manageMissions = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.discriminatedUnion('action',[z.object({action:z.literal('list')}),z.object({action:z.literal('save'),mission:missionSchema}),z.object({action:z.literal('delete'),id:z.string().uuid()})]).parse(v)).handler(async ({data,context})=> {
  const {data:ok,error:roleError}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(roleError || !ok) throw new Error('Accès administrateur requis.');
  if(data.action==='save'){ const {id,...fields}=data.mission; const mission=id ? {...fields,id} : fields; const {error}=await context.supabase.from('missions').upsert(mission); if(error) throw new Error('Enregistrement refusé : vérifiez l’identifiant unique.'); }
  if(data.action==='delete'){const {error}=await context.supabase.from('missions').delete().eq('id',data.id);if(error)throw new Error('Suppression refusée.');}
  const {data:rows,error}=await context.supabase.from('missions').select('*').order('created_at');if(error)throw new Error('Catalogue indisponible.');return rows ?? [];
});
