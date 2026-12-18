import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function AnswerKeyEditor({ resourceId }: { resourceId: string }) {
  const { data } = useQuery({
    queryKey: ["resource-key", resourceId],
    queryFn: async () => (await supabase.from("resource_keys").select("*").eq("resource_id", resourceId).maybeSingle()).data,
  });
  const [answerKey, setAnswerKey] = useState("");
  const [rubric, setRubric] = useState("");
  useEffect(() => { if (data) { setAnswerKey(data.answer_key); setRubric(data.rubric); } }, [data]);

  async function save() {
    const { error } = await supabase.from("resource_keys").upsert({ resource_id: resourceId, answer_key: answerKey, rubric, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else toast.success("Corrigé et barème enregistrés");
  }
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-6">
      <h2 className="flex items-center gap-2 font-semibold text-foreground"><KeyRound className="h-5 w-5 text-primary" /> Corrigé et barème (invisibles pour les élèves)</h2>
      <p className="text-sm text-muted-foreground">L'IA s'en sert pour corriger les copies photographiées.</p>
      <Textarea className="mt-4 min-h-32" placeholder="Corrigé : 1) x = 3 ; 2) …" value={answerKey} onChange={(e) => setAnswerKey(e.target.value)} aria-label="Corrigé" />
      <Textarea className="mt-3 min-h-20" placeholder="Barème : Q1 = 4 pts, Q2 = 6 pts…" value={rubric} onChange={(e) => setRubric(e.target.value)} aria-label="Barème" />
      <Button className="mt-3" onClick={save}>Enregistrer</Button>
    </section>
  );
}
