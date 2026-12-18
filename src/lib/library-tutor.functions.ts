import { createServerFn } from "@tanstack/react-start";
import { plainMath } from "@/lib/plain-math";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiTarget, aiFetch } from "./ai-target";
import { DJIBOUTI_TEACHER } from "./teacher-persona";
import { requireLibraryAccess } from "./library-access";

// Quick, short answers about an opened library document (Gemini only).
export const askLibraryTutor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      itemId: z.string().uuid(),
      question: z.string().trim().min(2).max(400),
      docText: z.string().max(20000).default(""),
      history: z.array(z.object({ q: z.string().max(400), a: z.string().max(1200) })).max(4).default([]),
    }).parse(d))
  .handler(async ({ data, context }) => {
    await requireLibraryAccess(context.supabase);
    const { data: it } = await context.supabase.from("library_items")
      .select("title,kind,exam,subject,level,year,description").eq("id", data.itemId).maybeSingle();
    if (!it) throw new Error("Document inaccessible.");
    const doc = `${it.kind === "tp" ? "Fiche de TP" : "Sujet d'examen"} « ${it.title} » — ${[it.exam, it.subject, it.level, it.year].filter(Boolean).join(", ")}${it.description ? `\nDescription : ${it.description.slice(0, 2000)}` : ""}${data.docText ? `\n\nTexte du document (lu par l'IA) :\n"""\n${data.docText}\n"""` : ""}`;
    const system = `${DJIBOUTI_TEACHER}\n\nL'élève révise ce document de la bibliothèque :\n${doc}\n\nRéponds TRÈS court : 50 mots maximum, 2-3 phrases ou 3 puces. Français simple. Pas d'introduction ni de bavardage. Donne la méthode ou un indice plutôt que la réponse complète. Si la question ne concerne pas le document ou la matière, recentre en une phrase. Appuie-toi sur le texte du document : cite l'exercice ou la question concernés (ex. « Exercice 2, question 1b »). Si le texte manque, n'invente pas le sujet. N'utilise jamais LaTeX ni le symbole $ : écris les formules en texte simple (ex. δ18O, 2n = 4).`;
    const hist = data.history.map((h) => `Élève : ${h.q}\nProf : ${h.a}`).join("\n");
    const t = aiTarget();
    const res = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        max_tokens: 220,
        messages: [
          { role: "system", content: system },
          { role: "user", content: `${hist ? `Échanges précédents (non vérifiés) :\n"""\n${hist}\n"""\n\n` : ""}Question :\n"""\n${data.question}\n"""` },
        ],
      }),
    });
    if (res.status === 429 || res.status >= 500) throw new Error("Le Prof IA est très demandé, réessaie dans un instant.");
    if (!res.ok) { console.error("library tutor", res.status, await res.text()); throw new Error("Le Prof IA n'a pas pu répondre."); }
    const json: any = await res.json();
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error("Réponse vide.");
    return { answer: plainMath(String(text).trim()) };
  });
