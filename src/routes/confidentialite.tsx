import { createFileRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";

const URL = "https://www.djiboutiai.app/confidentialite";

export const Route = createFileRoute("/confidentialite")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Politique de confidentialité — DjibEduc" },
      { name: "description", content: "Comment DjibEduc collecte, utilise et protège les données des enseignants, élèves et candidats libres." },
      { property: "og:title", content: "Politique de confidentialité — DjibEduc" },
      { property: "og:description", content: "Données collectées, usage, conservation et vos droits sur DjibEduc." },
      { property: "og:type", content: "article" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: Privacy,
});

const sections: [string, string[]][] = [
  ["1. Qui sommes-nous ?", ["DjibEduc (www.djiboutiai.app) est une plateforme éducative destinée aux enseignants, élèves et candidats libres de Djibouti. Le service est édité et géré par sa fondatrice, responsable du traitement des données."]],
  ["2. Données collectées", [
    "Compte : nom, adresse e-mail ou identifiant, mot de passe chiffré, rôle (enseignant, élève, candidat libre). Avec « Continuer avec Google » : nom, e-mail et photo de profil Google.",
    "Contenu pédagogique : classes, ressources générées, documents et photos importés, copies d'élèves, résultats de QCM, scores et progression.",
    "Abonnement : formule choisie, référence de transaction Waafi ou D-Money et statut de validation. Nous ne recevons jamais votre code ni vos identifiants de paiement.",
    "Données techniques : dernière connexion et statistiques de visite anonymisées pour améliorer le service.",
  ]],
  ["3. Utilisation des données", [
    "Fournir le service : connexion, génération de ressources, correction de copies, suivi des élèves par leur enseignant, activation des abonnements.",
    "Les textes, documents et photos envoyés pour générer une ressource ou corriger une copie sont transmis à un service d'intelligence artificielle (Google Gemini) uniquement pour produire la réponse.",
    "Nous ne vendons pas vos données et ne les utilisons pas pour de la publicité.",
  ]],
  ["4. Qui peut voir vos données ?", [
    "Un élève voit uniquement ses propres travaux. L'enseignant voit les travaux et résultats des élèves de ses classes. L'administrateur accède aux informations nécessaires à la gestion des comptes et des paiements.",
    "Nos prestataires techniques (hébergement, base de données, IA Google) traitent les données pour notre compte, uniquement pour faire fonctionner le service.",
  ]],
  ["5. Mode hors ligne", ["Les ressources déjà ouvertes peuvent être conservées sur votre appareil pour une utilisation sans réseau. Ces données sont effacées à la déconnexion ou au changement de compte."]],
  ["6. Conservation", ["Les données sont conservées tant que le compte est actif. Vous pouvez demander la suppression de votre compte et de vos données à tout moment."]],
  ["7. Élèves mineurs", ["Les comptes élèves sont souvent créés par l'enseignant ou l'établissement, qui s'assure de l'accord des familles. Les parents peuvent demander l'accès ou la suppression des données de leur enfant."]],
  ["8. Vos droits", ["Vous pouvez demander l'accès, la correction ou la suppression de vos données, ou retirer l'accès Google depuis votre compte Google."]],
  ["9. Contact", ["Pour toute question ou demande : WhatsApp +253 77 12 19 28."]],
  ["10. Modifications", ["Cette politique peut être mise à jour. La date ci-dessous indique la dernière version."]],
];

function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-6 py-12 text-foreground">
        <h1 className="text-3xl font-bold">Politique de confidentialité</h1>
        <p className="mt-2 text-sm text-muted-foreground">Dernière mise à jour : 28 octobre 2026</p>
        {sections.map(([t, ps]) => (
          <section key={t} className="mt-8">
            <h2 className="text-xl font-semibold">{t}</h2>
            {ps.map((p) => <p key={p} className="mt-3 leading-relaxed text-muted-foreground">{p}</p>)}
          </section>
        ))}
      </main>
    </div>
  );
}
