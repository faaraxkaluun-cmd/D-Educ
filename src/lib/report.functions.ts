import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiTarget, aiFetch } from "./ai-target";
import { buildGradebook } from "./gradebook";

export const classReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ classId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { data: c } = await sb.from("classes").select("id,name,teacher_id").eq("id", data.classId).maybeSingle();
    if (!c || (c as any).teacher_id !== context.userId) throw new Error("Classe inaccessible.");
    const [{ data: members }, { data: res }, { data: subs }] = await Promise.all([
      sb.from("class_members").select("student_id,display_name").eq("class_id", data.classId),
      sb.from("resources").select("id,title,type,subject,level").eq("class_id", data.classId).order("created_at"),
      sb.from("submissions").select("student_id,resource_id,attempt,ai_score,teacher_score,errors,ai_feedback").eq("class_id", data.classId),
    ]);
    const ids = (res ?? []).map((r) => r.id);
    const { data: prog } = ids.length ? await sb.from("progress").select("student_id,resource_id,score,total").in("resource_id", ids) : { data: [] as any[] };
    const g = buildGradebook(members ?? [], res ?? [], prog ?? [], (subs ?? []) as any);
    if (!g.rows.some((r) => r.average != null)) throw new Error("Pas encore de notes à analyser.");

    const table = g.rows.map((r) => `${r.display_name} : ${r.marks.map((m, i) => `${res?.[i]?.title ?? "Devoir"}=${m ?? "—"}`).join(", ")} | moyenne ${r.average ?? "—"}`).join("\n");
    const errors = (subs ?? []).flatMap((s: any) => (Array.isArray(s.errors) ? s.errors : []).map((e: any) => typeof e === "string" ? e : JSON.stringify(e))).slice(0, 150).join("\n").slice(0, 12000);
    const assigns = (res ?? []).map((r: any, i) => `- ${r.title} (${r.type}, ${r.subject ?? ""} ${r.level ?? ""}) moyenne ${g.columnAverages[i] ?? "—"}/20`).join("\n");

    const t = aiTarget("openai/gpt-6-astra");
    const resp = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        ...(t.google ? {} : { reasoning_effort: "low" }),
        messages: [
          { role: "system", content: "Tu es conseiller pédagogique à Djibouti. Tu rédiges pour l'enseignant un bilan clair, en français, en Markdown simple (titres ##, listes), sans emoji ni symbole décoratif. Sois concret et bienveillant." },
          { role: "user", content: `Classe « ${c.name} », moyenne générale ${g.classAverage ?? "—"}/20.\n\nDEVOIRS :\n${assigns}\n\nNOTES /20 :\n${table}\n\nERREURS RELEVÉES SUR LES COPIES :\n${errors || "aucune"}\n\nRédige le bilan avec ces sections : ## Synthèse de la classe, ## Notions acquises, ## Notions à consolider en classe (par priorité, avec l'erreur typique), ## Activités de remédiation proposées pour la prochaine séance, ## Élèves à accompagner (nom et point à travailler).` },
        ],
      }),
    });
    if (resp.status === 429) throw new Error("Trop de demandes, réessayez dans un instant.");
    if (resp.status === 402) throw new Error("Crédits IA épuisés.");
    if (!resp.ok) { console.error("report AI", resp.status, await resp.text()); throw new Error("Le rapport n'a pas pu être généré. Réessayez plus tard."); }
    const json: any = await resp.json();
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error("Réponse IA vide.");
    return { report: String(text) };
  });
