import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

const DemoSandbox = lazy(() => import("@/components/DemoSandbox").then((m) => ({ default: m.DemoSandbox })));
import {
  GraduationCap,
  Sparkles,
  FileText,
  Brain,
  Wand2,
  ClipboardCheck,
  ScanSearch,
  Users,
  BookOpen,
  MapPin,
  MessageCircle,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "DjibEduc — Plateforme pédagogique intelligente" },
      {
        name: "description",
        content:
          "Plateforme éducative pour Djibouti : cours, exercices, QCM, sujets type Bac avec corrigés détaillés et accompagnement intelligent pour enseignants et élèves.",
      },
      {
        property: "og:title",
        content: "DjibEduc — Plateforme pédagogique intelligente",
      },
      {
        property: "og:description",
        content:
          "Plateforme éducative pour Djibouti : cours, exercices, QCM, sujets type Bac avec corrigés détaillés et accompagnement intelligent pour enseignants et élèves.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const SHARE_MESSAGE =
  "🎓 DjibEduc, la plateforme pédagogique de Djibouti : annales BEF & Bac (S, L, SG), Prof IA, réviser en jouant et fiches de cours téléchargeables.\n\n🆓 14 jours d'essai gratuit :\n👉 www.djiboutiai.app";

const SHARE_URL = `https://wa.me/?text=${encodeURIComponent(SHARE_MESSAGE)}`;

const features = [
  {
    icon: FileText,
    color: "text-icon-blue",
    bg: "bg-icon-blue-bg",
    title: "Import intelligent",
    description:
      "PDF, Word, images, scans — avec OCR et analyse de graphiques, tableaux et schémas",
  },
  {
    icon: Brain,
    color: "text-icon-green",
    bg: "bg-icon-green-bg",
    title: "Analyse automatique",
    description:
      "Matière, niveau, thème, notions — l'IA identifie tout dans votre document",
  },
  {
    icon: Wand2,
    color: "text-icon-amber",
    bg: "bg-icon-amber-bg",
    title: "Génération de ressources",
    description:
      "Cours, activités, QCM, exercices, fiches de révision et plus",
  },
  {
    icon: ClipboardCheck,
    color: "text-icon-rose",
    bg: "bg-icon-rose-bg",
    title: "Sujet type Bac Djibouti",
    description:
      "Sujet complet avec documents, barème /20, corrigé et raisonnement",
  },
  {
    icon: ScanSearch,
    color: "text-icon-violet",
    bg: "bg-icon-violet-bg",
    title: "Vérification automatique",
    description:
      "Contrôle scientifique, pédagogique et du barème avant validation",
  },
];

function DemoFallback() {
  return (
    <section id="demo" className="pb-20" aria-label="Démonstration DjibEduc">
      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="text-sm text-muted-foreground">La démonstration se charge quand vous approchez…</p>
      </div>
    </section>
  );
}

function DeferredDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || visible) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "300px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref}>
      {visible ? (
        <Suspense fallback={<DemoFallback />}><DemoSandbox /></Suspense>
      ) : <DemoFallback />}
    </div>
  );
}

function Index() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary shadow-md">
            <GraduationCap className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <p className="text-lg font-bold leading-tight tracking-tight text-foreground">
              DjibEduc
            </p>
            <p className="text-xs text-muted-foreground">
              Plateforme pédagogique intelligente
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 text-sm font-medium text-primary sm:flex">
            <MapPin className="h-4 w-4" />
            Adapté au contexte de Djibouti
          </div>
          <Link to="/auth" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90">
            Connexion
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-6">
        <section className="flex flex-col items-center pt-14 pb-16 text-center">
          <div className="mb-8 flex flex-col items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-primary shadow-sm">
              <Sparkles className="h-4 w-4" />
              Propulsé par l'intelligence artificielle
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground shadow-md">
              🎁 14 jours d'essai gratuit — sans engagement
            </div>
          </div>

          <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-5xl md:text-6xl">
            Réussir le Baccalauréat et le BEF{" "}
            <span className="hero-gradient-text">
              avec l'intelligence artificielle
            </span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            La plateforme pédagogique pensée pour Djibouti : cours, exercices,
            QCM, sujets type examen avec corrigés détaillés, correction de
            copies manuscrites et suivi de progression — pour les enseignants,
            les élèves et les candidats libres.
          </p>

          <div className="mt-10 grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
            <Link
              to="/enseignant"
              className="card-hover flex flex-col items-center gap-2 rounded-2xl bg-primary px-6 py-6 text-center shadow-lg transition-colors hover:bg-primary/90"
            >
              <Users className="h-7 w-7 text-primary-foreground" />
              <span className="text-base font-bold text-primary-foreground">Je suis enseignant</span>
              <span className="text-xs leading-snug text-primary-foreground/80">
                Générez vos ressources et corrigez les copies assistées par IA
              </span>
            </Link>
            <Link
              to="/eleve"
              className="card-hover flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-6 text-center shadow-sm transition-colors hover:bg-accent"
            >
              <BookOpen className="h-7 w-7 text-primary" />
              <span className="text-base font-bold text-foreground">Je suis élève</span>
              <span className="text-xs leading-snug text-muted-foreground">
                Révisez avec QCM, vidéos expliquées et tuteur IA
              </span>
            </Link>
            <Link
              to="/auth"
              search={{ candidate: true }}
              className="card-hover flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-6 text-center shadow-sm transition-colors hover:bg-accent"
            >
              <GraduationCap className="h-7 w-7 text-primary" />
              <span className="text-base font-bold text-foreground">Candidat libre</span>
              <span className="text-xs leading-snug text-muted-foreground">
                Préparez le Bac ou le BEF à votre rythme, sans classe
              </span>
            </Link>
          </div>
          <Link
            to="/primaire"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm"
          >
            <GraduationCap className="h-4 w-4" />
            Nouveau : École de Base (préscolaire à 5ème) — photo, correction, activité jumelle
          </Link>

          <div className="mt-6 flex justify-center">
            <Button asChild variant="secondary" size="lg" className="rounded-full px-7">
              <a href={SHARE_URL} target="_blank" rel="noopener noreferrer">
                <Share2 className="h-5 w-5" />
                Partager DjibEduc sur WhatsApp
              </a>
            </Button>
          </div>

          <div className="mt-8 flex flex-col items-center gap-2 sm:flex-row sm:gap-6">
            <a
              href="https://wa.me/25377121928?text=Bonjour%2C%20je%20souhaite%20en%20savoir%20plus%20sur%20DjibEduc."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              <MessageCircle className="h-4 w-4" />
              Une question ? WhatsApp +253 77 12 19 28
            </a>
            <span className="hidden text-muted-foreground sm:inline">•</span>
            <span className="text-sm text-muted-foreground">
              Conforme aux programmes MENFOP • Paiement Waafi / D-Money
            </span>
          </div>
        </section>

        <DeferredDemo />

        {/* Features */}
        <section id="fonctionnalites" className="pb-20">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Tout ce dont vous avez besoin
            </h2>
            <p className="mt-3 text-muted-foreground">
              Une plateforme complète pour créer, analyser et partager des
              ressources pédagogiques
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="card-hover rounded-2xl border border-border bg-card p-7 shadow-sm"
              >
                <div
                  className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${feature.bg}`}
                >
                  <feature.icon className={`h-6 w-6 ${feature.color}`} />
                </div>
                <h3 className="text-lg font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-6 sm:flex-row">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-primary" />
            <span className="text-sm font-bold text-foreground">
              DjibEduc
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Plateforme pédagogique intelligente — République de Djibouti
          </p>
        </div>
      </footer>
    </div>
  );
}
