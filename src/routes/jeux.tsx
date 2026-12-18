import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/ui/button';
import { MissionCatalog } from '@/components/missions/MissionCatalog';
import { publicMissions } from '@/lib/missions.functions';
const options=queryOptions({queryKey:['public-missions'],queryFn:()=>publicMissions()});
export const Route=createFileRoute('/jeux')({staticData:{sitemap:true},validateSearch:z.object({g:z.string().uuid().optional()}),loader:({context})=>context.queryClient.ensureQueryData(options),head:()=>({meta:[{title:'Jeux et missions scientifiques — DjibEduc'},{name:'description',content:'Mission Génome et Mission Évolution : des missions gratuites, sans inscription, pour apprendre et réussir.'},{property:'og:title',content:'Jeux et missions scientifiques — DjibEduc'},{property:'og:description',content:'Apprends, joue et réussis avec les missions gratuites DjibEduc.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:Page});
function Page(){const {data}=useSuspenseQuery(options);const {g}=Route.useSearch();return <div className="min-h-screen bg-background"><AppHeader/><main className="mx-auto max-w-5xl px-4 py-8">{g&&<Button asChild className="mb-5"><Link to="/jeux-classiques" search={{g}}>Jouer au jeu de mon professeur</Link></Button>}<MissionCatalog missions={data}/></main></div>;}
