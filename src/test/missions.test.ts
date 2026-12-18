import { describe, it, expect } from 'vitest';
import { acceptMissionMessage, missionShare, missionSchema, vercelUrl } from '../lib/missions';
const result={type:'djibeduc:result',missionId:'genome',score:120,attempts:2,completedAt:'2026-12-07T10:00:00Z',status:'completed'};
describe('missions publiques',()=>{
 it('accepte le score uniquement de la mission et du cadre autorisés',()=>{expect(acceptMissionMessage(result,'https://genome.vercel.app','https://genome.vercel.app/',true,'genome')?.score).toBe(120);});
 it('refuse une origine différente',()=>{expect(acceptMissionMessage(result,'https://evil.vercel.app','https://genome.vercel.app/',true,'genome')).toBeNull();});
 it('refuse un autre cadre',()=>{expect(acceptMissionMessage(result,'https://genome.vercel.app','https://genome.vercel.app/',false,'genome')).toBeNull();});
 it('refuse une mission différente',()=>{expect(acceptMissionMessage(result,'https://genome.vercel.app','https://genome.vercel.app/',true,'evolution')).toBeNull();});
 it('refuse les scores et tentatives invalides',()=>{expect(acceptMissionMessage({...result,score:-1},'https://genome.vercel.app','https://genome.vercel.app/',true,'genome')).toBeNull();expect(acceptMissionMessage({...result,attempts:0},'https://genome.vercel.app','https://genome.vercel.app/',true,'genome')).toBeNull();});
 it('limite les URL aux jeux HTTPS Vercel',()=>{expect(vercelUrl.safeParse('https://missionevolutionpartagescorewhatsap.vercel.app').success).toBe(true);expect(vercelUrl.safeParse('http://localhost').success).toBe(false);expect(vercelUrl.safeParse('https://vercel.app.evil.com').success).toBe(false);});
 it('partage sans identité ni compte',()=>{const message=missionShare('Mission Génome','Jeune généticien',120,'genome');expect(message).toContain('120');expect(message).toContain('https://www.djiboutiai.app/jeux/mission/genome');expect(message).not.toContain('user_id');});
 it('ne requiert ni abonnement ni utilisateur dans le catalogue',()=>{expect(missionSchema.safeParse({slug:'genome',title:'Mission Génome',subject:'SVT',level:'Terminale S',chapter:'Stabilité et diversité du génome',description:'',objective:'',difficulty:'Progressif',duration:20,game_url:null,cover_url:null,diploma_title:'Jeune généticien',active:true}).success).toBe(true);});
});
