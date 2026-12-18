import { createFileRoute } from "@tanstack/react-router";
import { ChessArena } from "@/components/ChessArena";
import { AppHeader } from "@/components/AppHeader";

export const Route = createFileRoute("/_authenticated/echecs")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string,unknown>) => ({code:typeof search["code"]==="string"?search["code"].slice(0,10):""}),
  head: () => ({meta:[
    {title:"Échecs et championnat inter-lycées — DjibEduc"},
    {name:"description",content:"Jouez aux échecs contre l’ordinateur ou défiez un élève d’un autre lycée dans l’arène DjibEduc."},
    {property:"og:title",content:"Échecs et championnat inter-lycées — DjibEduc"},
    {property:"og:description",content:"Duels entre élèves et classement du championnat inter-lycées DjibEduc."},
    {property:"og:type",content:"website"},{name:"twitter:card",content:"summary"},
  ]}),
  component:ChessPage,
});
function ChessPage(){const {user}=Route.useRouteContext();const {code}=Route.useSearch();return <div className="min-h-screen bg-background"><AppHeader/><main className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><div className="mb-6"><p className="text-sm font-medium text-icon-green">L’Arène des Jeux</p><h1 className="mt-1 text-3xl font-bold">Échecs inter-lycées</h1></div><ChessArena userId={user.id} initialCode={code}/></main></div>;}