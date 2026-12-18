import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Prompt = Event & { prompt: () => Promise<void> };

export function InstallButton() {
  const [show, setShow] = useState(false);
  const [evt, setEvt] = useState<Prompt | null>(null);
  const [help, setHelp] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setShow(true);
    const h = (e: Event) => { e.preventDefault(); setEvt(e as Prompt); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  if (!show) return null;

  const install = async () => {
    if (evt) { await evt.prompt(); setEvt(null); setShow(false); }
    else setHelp(true);
  };

  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 w-[calc(100%-2rem)] max-w-sm">
      {help && (
        <div className="mb-2 rounded-lg border bg-card p-3 text-sm text-card-foreground shadow-lg">
          {ios
            ? "Appuyez sur le bouton Partager (carré avec flèche ↑) en bas de Safari, puis « Sur l'écran d'accueil »."
            : "Ouvrez le menu du navigateur (⋮), puis « Installer l'application » ou « Ajouter à l'écran d'accueil »."}
        </div>
      )}
      <div className="flex items-center gap-2 rounded-full border bg-primary p-1 pl-2 text-primary-foreground shadow-lg">
        <Button onClick={install} variant="ghost" className="flex-1 animate-bounce justify-start gap-2 hover:bg-transparent hover:text-primary-foreground">
          <Download className="h-5 w-5" /> Télécharger DjibEduc
        </Button>
        <button aria-label="Fermer" onClick={() => setShow(false)} className="rounded-full p-2 opacity-80 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
