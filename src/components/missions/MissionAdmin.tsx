import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Pencil, Trash2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { manageMissions } from '@/lib/missions.functions';
import { missionSchema } from '@/lib/missions';
import { z } from 'zod';
type Form=z.infer<typeof missionSchema>;
const empty:Form={slug:'',title:'',subject:'SVT',level:'Terminale S',chapter:'',description:'',objective:'',difficulty:'Progressif',duration:20,game_url:null,cover_url:null,diploma_title:'',active:true};
export function MissionAdmin(){
 const call=useServerFn(manageMissions);const qc=useQueryClient();const [form,setForm]=useState<Form|null>(null);const [busy,setBusy]=useState(false);const [deleting,setDeleting]=useState<string|null>(null);
 const {data,error}=useQuery({queryKey:['admin-missions'],queryFn:()=>call({data:{action:'list'}})});
 async function run(action:Parameters<typeof call>[0]){setBusy(true);try{await call(action);await qc.invalidateQueries({queryKey:['admin-missions']});await qc.invalidateQueries({queryKey:['public-missions']});setForm(null);setDeleting(null);toast.success('Catalogue mis à jour.');}catch(e){toast.error(e instanceof Error?e.message:'Échec.');}finally{setBusy(false);}}
 return <section className="mt-6"><div className="mb-4 flex justify-between"><h2 className="text-xl font-bold">Missions pédagogiques</h2><Button onClick={()=>setForm({...empty})}><Plus className="h-4 w-4"/>Ajouter</Button></div>{error&&<p role="alert">Catalogue indisponible.</p>}{data?.map(m=><div key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4"><div><p className="font-bold">{m.title}</p><p className="text-sm text-muted-foreground">{m.active?'Active':'Désactivée'} · {m.game_url?'Adresse renseignée':'Adresse manquante'}</p></div><div className="flex gap-2"><Button variant="outline" title="Modifier" onClick={()=>setForm(m)}><Pencil className="h-4 w-4"/></Button><Button variant="outline" title="Supprimer" onClick={()=>setDeleting(m.id)}><Trash2 className="h-4 w-4"/></Button></div>{deleting===m.id&&<div className="w-full"><p className="mb-2 text-sm">Supprimer cette mission ? L’historique sera conservé.</p><Button disabled={busy} onClick={()=>run({data:{action:'delete',id:m.id}})}>Confirmer la suppression</Button><Button variant="ghost" onClick={()=>setDeleting(null)}>Annuler</Button></div>}</div>)}
 {form&&<form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();const p=missionSchema.safeParse(form);if(!p.success){toast.error(p.error.issues[0]?.message ?? 'Champs invalides.');return;}void run({data:{action:'save',mission:p.data}});}}>
 {([['slug','Identifiant'],['title','Titre'],['subject','Matière'],['level','Niveau'],['chapter','Chapitre'],['description','Description'],['objective','Objectif pédagogique'],['difficulty','Difficulté'],['diploma_title','Titre du diplôme'],['game_url','URL HTTPS Vercel'],['cover_url','URL HTTPS de couverture']] as const).map(([key,label])=><label key={key} className="text-sm font-medium">{label}<Input value={form[key] ?? ''} onChange={e=>setForm({...form,[key]:['game_url','cover_url'].includes(key)?e.target.value||null:e.target.value})}/></label>)}<label className="text-sm">Durée (minutes)<Input type="number" min={1} max={600} value={form.duration} onChange={e=>setForm({...form,duration:Number(e.target.value)})}/></label><label className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/>Mission active</label><div className="flex gap-2"><Button disabled={busy} type="submit">{busy?'Enregistrement…':'Enregistrer'}</Button><Button variant="outline" type="button" onClick={()=>setForm(null)}>Annuler</Button></div></form>}
 </section>;
}
