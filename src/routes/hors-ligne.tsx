import { createFileRoute } from "@tanstack/react-router";
import { OfflineLibrary } from "@/components/OfflineLibrary";

export const Route = createFileRoute("/hors-ligne")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Révisions hors ligne — DjibEduc" },
    { name: "description", content: "Retrouvez vos cours et QCM enregistrés sur cet appareil." },
    { property: "og:title", content: "Révisions hors ligne — DjibEduc" },
    { property: "og:description", content: "Vos ressources de révision disponibles sans réseau." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: OfflineLibrary,
});