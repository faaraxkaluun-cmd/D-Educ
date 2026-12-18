import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, GraduationCap, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { askLibraryTutor } from "@/lib/library-tutor.functions";
import { extractTemplateText } from "@/lib/templates.functions";

async function readDoc(url: string, extract: (dataUrl: string) => Promise<string>): Promise<string> {
  const blob = await (await fetch(url)).blob();
  const name = new URL(url).pathname.toLowerCase();
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ arrayBuffer: await blob.arrayBuffer() })).value;
  }
  let dataUrl: string;
  if (name.endsWith(".pdf") || blob.type === "application/pdf") {
    const { pdfToImage } = await import("@/lib/pdf-to-image");
    dataUrl = await pdfToImage(new File([blob], "doc.pdf", { type: "application/pdf" }));
  } else {
    dataUrl = await new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = ko; r.readAsDataURL(blob); });
  }
  return extract(dataUrl);
}

type Doc = { id: string; title: string; kind: string; url: string; isImage: boolean };
const QUICK = ["Quelle méthode appliquer ?", "Explique-moi la consigne simplement.", "Rappelle-moi la notion ou la formule clé."];

export function LibraryViewer({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const ask = useServerFn(askLibraryTutor);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<{ q: string; a: string }[]>([]);
  const extract = useServerFn(extractTemplateText);
  const [docText, setDocText] = useState("");
  const [reading, setReading] = useState<"wait" | "ok" | "fail">("wait");

  useEffect(() => {
    const key = `lib-doc-${doc.id}`;
    const cached = sessionStorage.getItem(key);
    if (cached) { setDocText(cached); setReading("ok"); return; }
    let alive = true;
    readDoc(doc.url, async (d) => (await extract({ data: { fileDataUrl: d } })).text)
      .then((t) => { if (!alive) return; const v = t.slice(0, 20000); setDocText(v); setReading("ok"); try { sessionStorage.setItem(key, v); } catch { /* full */ } })
      .catch(() => alive && setReading("fail"));
    return () => { alive = false; };
  }, [doc.id, doc.url]);

  async function send(question: string) {
    const text = question.trim();
    if (text.length < 2 || busy) return;
    setBusy(true); setQ("");
    try {
      const { answer } = await ask({ data: { itemId: doc.id, question: text, history: msgs.slice(-4), docText } });
      setMsgs((m) => [...m, { q: text, a: answer }]);
    } catch (e) {
      setMsgs((m) => [...m, { q: text, a: e instanceof Error ? e.message : "Erreur, réessaie." }]);
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-background">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <h2 className="flex-1 truncate font-semibold text-foreground">{doc.title}</h2>
        <Button size="sm" variant="outline" asChild><a href={doc.url} target="_blank" rel="noopener"><Download className="h-4 w-4" /></a></Button>
        <Button size="sm" variant="ghost" aria-label="Fermer" onClick={onClose}><X className="h-5 w-5" /></Button>
      </div>
      <div className="flex min-h-0 flex-1">
      <div className="min-w-0 flex-1 overflow-auto bg-muted">
        {doc.isImage
          ? <img src={doc.url} alt={doc.title} className="mx-auto max-w-full" />
          : <iframe src={doc.url} title={doc.title} className="h-full w-full" />}
      </div>
      <div className="hidden w-[35%] max-w-md border-l border-border lg:flex">{panel(true)}</div>
      </div>

      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-[71] flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-primary-foreground shadow-lg lg:hidden">
          <GraduationCap className="h-5 w-5" /><span className="text-sm font-medium">Question rapide</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-x-0 bottom-0 z-[71] flex h-[50vh] flex-col rounded-t-2xl border-t border-border bg-card shadow-2xl lg:hidden">
          <button aria-label="Replier" onClick={() => setOpen(false)} className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-muted-foreground/40" />
          {panel(false)}
        </div>
      )}
    </div>
  );

  function panel(desktop: boolean) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col bg-card">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <GraduationCap className="h-5 w-5 text-primary" />
          <span className="flex-1 text-sm font-semibold text-foreground">Prof IA — réponses rapides</span>
          {!desktop && <button aria-label="Replier" onClick={() => setOpen(false)}><X className="h-4 w-4 text-muted-foreground" /></button>}
        </div>
        <p className="px-3 pt-2 text-xs text-muted-foreground">
          {reading === "wait" ? "Le Prof lit le sujet…" : reading === "ok" ? "Sujet lu ✓ Cite l'exercice ou la question." : "Lecture du sujet impossible : recopie la consigne dans ta question."}
        </p>
        <div className="min-h-0 flex-1 space-y-2 overflow-auto p-3 text-sm">
          {msgs.length === 0 && <p className="text-muted-foreground">Pose une question courte sur ce document.</p>}
          {msgs.map((m, i) => (
            <div key={i} className="space-y-1">
              <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-primary px-2 py-1 text-primary-foreground">{m.q}</p>
              <p className="w-fit max-w-[90%] whitespace-pre-line rounded-lg bg-secondary px-2 py-1 text-secondary-foreground">{m.a}</p>
            </div>
          ))}
          {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <div className="flex flex-wrap gap-1 px-3">
          {QUICK.map((s) => <button key={s} disabled={busy} onClick={() => send(s)} className="rounded-full border border-border px-2 py-0.5 text-xs text-foreground hover:bg-accent">{s}</button>)}
        </div>
        <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); send(q); }}>
          <Input value={q} maxLength={400} onChange={(e) => setQ(e.target.value)} placeholder="Ex. : Exercice 2, question 1b ?" />
          <Button type="submit" size="icon" disabled={busy}><Send className="h-4 w-4" /></Button>
        </form>
      </div>
    );
  }
}
