import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiFetch, aiTarget } from "./ai-target";
import { DJIBOUTI_TEACHER } from "./teacher-persona";

// École de base (préscolaire à 5e année) : correction expliquée ou activité jumelle à partir de photos.
export const primaryHelp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      mode: z.enum(["correct", "twin"]),
      level: z.string().max(40),
      subject: z.string().max(40),
      images: z.array(z.string().startsWith("data:image/").max(3_000_000)).max(4),
      text: z.string().max(20_000).optional(),
    }).refine((v) => v.images.length > 0 || !!v.text?.trim(), "Ajoutez une photo ou un document.").parse(d))
  .handler(async ({ data }) => {
    const task = data.mode === "correct"
      ? `Corrige l'exercice photographié. Pour chaque question : réponse de l'enfant, ✔ ou ✘, bonne réponse et explication très simple pas à pas. Termine par un encouragement et « Conseil pour le parent » (2 phrases, sans donner les réponses à la place de l'enfant). Si la photo est illisible, dis-le gentiment et demande une photo plus nette.`
      : `Crée une « activité jumelle » : même type d'exercice, même difficulté et même consigne, mais avec d'autres nombres, mots ou phrases (contexte djiboutien : FDJ, prénoms locaux, quartiers). Puis « Conseil pour le parent » (2 phrases), puis « Corrigé » à la fin, séparé.`;
    const prompt = `${DJIBOUTI_TEACHER}
Tu es un instituteur bienveillant de l'école de base à Djibouti (programme MENFOP). Niveau : ${data.level}. Matière : ${data.subject}.
Parle à un enfant avec des phrases courtes et simples. Réponds en Markdown clair, sans symboles décoratifs.
${task}${data.text?.trim() ? `\n\nTexte de l'exercice importé (document Word) :\n${data.text.trim()}` : ""}`;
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
    const text = String(j.choices?.[0]?.message?.content ?? "").trim();
    if (!text) throw new Error("Réponse IA vide. Réessayez avec une photo plus nette.");
    return { text };
  });
