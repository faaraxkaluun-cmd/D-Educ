import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiFetch, aiTarget } from "./ai-target";
import { DJIBOUTI_TEACHER } from "./teacher-persona";

export const DEFAULT_MENFOP_MODEL = `FICHE PÉDAGOGIQUE
Établissement : | Discipline : | Classe : | Durée : | Date :
Chapitre : | Séance n° :
Compétence visée / Objectif général :
Objectifs opérationnels (savoirs, savoir-faire) :
Prérequis :
Matériel et supports didactiques :
DÉROULEMENT (tableau) : Phase et durée | Activités de l'enseignant | Activités des élèves | Supports
Phases : Rappel/Accroche ; Situation d'apprentissage ; Recherche et découverte ; Institutionnalisation/Synthèse ; Évaluation formative
Trace écrite :
Travail personnel / Prolongement :`;

// Fiche pédagogique : remplit strictement le modèle à partir de la séquence fournie, sans invention.
export const generateLessonPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      model: z.string().max(30_000),
      sequence: z.string().max(60_000),
      images: z.array(z.string().startsWith("data:image/").max(3_000_000)).max(5),
    }).refine((v) => v.images.length > 0 || !!v.sequence.trim(), "Ajoutez la séquence.").parse(d))
  .handler(async ({ data }) => {
    const prompt = `${DJIBOUTI_TEACHER}
Tu es un professeur expérimenté qui conçoit une fiche pédagogique pour un collègue.
DÉMARCHE (ne pas l'écrire, l'appliquer) : analyse d'abord la SÉQUENCE pour en dégager les savoirs, savoir-faire, prérequis et la progression ; puis conçois une séance adaptée : objectifs opérationnels avec verbes d'action mesurables, déroulement cohérent (amorce, situation d'apprentissage, recherche, synthèse, évaluation formative), consignes précises de l'enseignant, tâches concrètes des élèves, trace écrite et exercice d'évaluation tirés du contenu de la séquence.
RÈGLES STRICTES :
- Reproduis EXACTEMENT la structure, l'ordre, les intitulés et les tableaux du MODÈLE ci-dessous.
- Le contenu pédagogique doit découler fidèlement de la SÉQUENCE ; aucune notion hors séquence.
- N'invente aucune donnée administrative ou factuelle (nom, date, établissement, durée, chiffre, résultat expérimental) : si absente, écris « — ».
- Aucune introduction, aucune contextualisation, aucun commentaire, aucune conclusion : commence directement par le premier élément du modèle.
- Format : Markdown. Titres avec #, ##. Tableaux en Markdown (| ... |). Listes avec "- ".

MODÈLE :
${data.model.trim() || DEFAULT_MENFOP_MODEL}

SÉQUENCE :
${data.sequence.trim() || "(voir images)"}`;
    const t = aiTarget();
    const g = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        messages: [{ role: "user", content: [{ type: "text", text: prompt }, ...data.images.map((u) => ({ type: "image_url", image_url: { url: u } }))] }],
      }),
    });
    if (!g.ok) {
      console.error("Gemini error", g.status, await g.text());
      if (g.status === 429) throw new Error("Quota IA gratuit atteint pour le moment. Réessayez plus tard.");
      throw new Error("L'IA n'a pas pu répondre. Réessayez plus tard.");
    }
    const j: any = await g.json();
    const text = String(j.choices?.[0]?.message?.content ?? "").replace(/^```(?:markdown)?\s*|```\s*$/g, "").trim();
    if (!text) throw new Error("Réponse IA vide. Réessayez.");
    return { text };
  });
