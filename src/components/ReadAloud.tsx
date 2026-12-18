import { useEffect, useState } from "react";
import { Volume2, Square } from "lucide-react";

// Free on-device French speech (Web Speech API): no AI credits used.
export function ReadAloud({ text, label = "Écouter la consigne" }: { text: string; label?: string }) {
  const [on, setOn] = useState(false);
  const [ok, setOk] = useState(false);
  useEffect(() => { setOk(typeof window !== "undefined" && "speechSynthesis" in window); return () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); }; }, []);
  useEffect(() => { if (ok) { speechSynthesis.cancel(); setOn(false); } }, [text, ok]);
  if (!ok || !text.trim()) return null;
  const clean = text.replace(/[#*_`>|]/g, " ").replace(/\$/g, "");
  function toggle() {
    speechSynthesis.cancel();
    if (on) { setOn(false); return; }
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = "fr-FR"; u.rate = 0.9;
    const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith("fr"));
    if (v) u.voice = v;
    u.onend = u.onerror = () => setOn(false);
    setOn(true); speechSynthesis.speak(u);
  }
  return (
    <button type="button" onClick={toggle} aria-label={on ? "Arrêter la lecture" : label} className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary">
      {on ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}{on ? "Arrêter" : "Écouter"}
    </button>
  );
}
