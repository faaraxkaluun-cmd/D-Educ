import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { FREE_CORRECTIONS, FREE_MONTHLY_LIMIT, PLANS, PRO_CORRECTIONS, PRO_PRICE_DJF } from "@/lib/plans";

export const Route = createFileRoute("/tarifs")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Tarifs — DjibEduc" },
      { name: "description", content: "Formule gratuite ou Pro à 500 FDJ/mois pour générer cours, QCM et sujets Bac sans limite." },
      { property: "og:title", content: "Tarifs — DjibEduc" },
      { property: "og:description", content: "Gratuit ou Pro à 500 FDJ/mois, payable par Waafi ou D-Money." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pricing,
});

function Plan({ name, price, features, cta, highlight }: { name: string; price: string; features: string[]; cta: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border bg-card p-8 shadow-sm ${highlight ? "border-primary ring-2 ring-primary" : "border-border"}`}>
      <h2 className="text-xl font-bold text-foreground">{name}</h2>
      <p className="mt-2 text-3xl font-extrabold text-foreground">{price}</p>
      <ul className="mt-6 space-y-2 text-sm text-foreground">
        {features.map((f) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 text-primary" />{f}</li>)}
      </ul>
      <div className="mt-8">{cta}</div>
    </div>
  );
}

function Pricing() {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-6 py-14">
        <h1 className="text-center text-3xl font-bold text-foreground">Choisissez votre formule</h1>
        <p className="mt-2 text-center text-muted-foreground">Paiement simple par Waafi ou D-Money.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Plan name="Gratuit" price="0 FDJ" features={[`${FREE_MONTHLY_LIMIT} ressources par mois`, `${FREE_CORRECTIONS} corrections de copies par mois`, "Tuteur IA"]}
            cta={<Button asChild variant="outline" className="w-full"><Link to="/auth">Commencer</Link></Button>} />
          <Plan name="Pro Élève" price={`${PLANS.eleve.price} FDJ / mois`} features={[`${PRO_CORRECTIONS} corrections de copies par mois`, "Tuteur IA", "Exercices personnalisés"]}
            cta={<Button asChild variant="outline" className="w-full"><Link to="/abonnement">Choisir</Link></Button>} />
          <Plan highlight name="Pro Enseignant" price={`${PRO_PRICE_DJF} FDJ / mois`} features={["Ressources illimitées", "Sujets type Bac illimités", "Suivi et correction des copies"]}
            cta={<Button asChild className="w-full"><Link to="/abonnement">Passer à Pro</Link></Button>} />
          <Plan name="Établissement" price={`${PLANS.etablissement.price} FDJ / élève / an`} features={["Tous les élèves et enseignants en Pro", "Gestion centralisée", "Accompagnement au démarrage"]}
            cta={<Button asChild variant="outline" className="w-full"><Link to="/abonnement">Demander</Link></Button>} />
        </div>
      </main>
    </div>
  );
}
