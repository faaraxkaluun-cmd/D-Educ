import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Camera, FileSpreadsheet, Loader2, Printer, UserPlus } from "lucide-react";
import { createAccounts, extractNames } from "@/lib/accounts.functions";
import { Button } from "@/components/ui/button";

type Created = { name: string; username: string; password: string; error?: string };

/** Create login identifiers from a manual list, an Excel file or a photo of a list. */
export function BulkAccounts({ role = "eleve", classId, schoolId, onDone }: { role?: "eleve" | "enseignant" | "directeur"; classId?: string | undefined; schoolId?: string | undefined; onDone?: () => void }) {
  const create = useServerFn(createAccounts);
  const extract = useServerFn(extractNames);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [created, setCreated] = useState<Created[]>([]);

  const names = text.split("\n").map((s) => s.trim()).filter(Boolean);

  async function onExcel(f?: File) {
    if (!f) return;
    setBusy("excel");
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer());
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0] ?? ""]!, { header: 1 });
      const list = rows.map((r) => (r ?? []).filter((c) => typeof c === "string" && c.trim()).slice(0, 2).join(" ").trim())
        .filter((s) => s && !/^(nom|name|pr[ée]nom|élève|eleve)/i.test(s));
      setText((t) => [t, ...list].filter(Boolean).join("\n"));
      toast.success(`${list.length} noms importés`);
    } catch { toast.error("Fichier illisible"); } finally { setBusy(null); }
  }

  async function onPhoto(f?: File) {
    if (!f) return;
    setBusy("photo");
    try {
      const url = await new Promise<string>((ok, ko) => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, 1600 / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = img.width * s; c.height = img.height * s;
          c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL("image/jpeg", 0.8));
        };
        img.onerror = ko;
        img.src = URL.createObjectURL(f);
      });
      const list = await extract({ data: { imageDataUrl: url } });
      setText((t) => [t, ...list].filter(Boolean).join("\n"));
      toast.success(`${list.length} noms reconnus — vérifiez la liste`);
    } catch (e: any) { toast.error(e.message ?? "Erreur"); } finally { setBusy(null); }
  }

  async function submit() {
    if (!names.length) { toast.error("Ajoutez au moins un nom."); return; }
    setBusy("create");
    try {
      const r = await create({ data: { role, names, ...(classId ? { classId } : {}), ...(schoolId ? { schoolId } : {}) } });
      setCreated((c) => [...r, ...c]);
      setText("");
      toast.success(`${r.filter((x) => !x.error).length} identifiant(s) créé(s)`);
      onDone?.();
    } catch (e: any) { toast.error(e.message ?? "Erreur"); } finally { setBusy(null); }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-semibold text-foreground">Créer des identifiants</h2>
      <p className="mt-1 text-sm text-muted-foreground">Un nom par ligne, ou importez un fichier Excel (noms en 1re colonne) ou une photo de la liste.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground">
          {busy === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel
          <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onExcel(e.target.files?.[0])} />
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground">
          {busy === "photo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Photo
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </label>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={"Amina Hassan\nOmar Ali"}
        className="mt-3 w-full rounded-md border border-border bg-background p-3 text-sm text-foreground" />
      <Button className="mt-2" onClick={submit} disabled={!!busy}>
        {busy === "create" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Créer {names.length || ""} compte(s)
      </Button>

      {created.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Identifiants à remettre (notez-les, les mots de passe ne seront plus affichés)</p>
            <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</Button>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm text-foreground">
              <thead className="text-left text-muted-foreground"><tr><th className="p-2">Nom</th><th className="p-2">Identifiant</th><th className="p-2">Mot de passe</th></tr></thead>
              <tbody>{created.map((c, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="p-2">{c.name}</td>
                  {c.error ? <td colSpan={2} className="p-2 text-destructive">{c.error}</td> : <>
                    <td className="p-2 font-mono">{c.username}</td><td className="p-2 font-mono">{c.password}</td></>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Connexion sur n'importe quel appareil : {typeof window !== "undefined" ? window.location.origin : ""}/auth</p>
        </div>
      )}
    </div>
  );
}
