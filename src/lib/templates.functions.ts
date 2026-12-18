import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Turns a PDF or photo of a model exam into plain text once, at upload time,
// so later generations only send the (cheap) text as a format reference.
export const extractTemplateText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ fileDataUrl: z.string().max(14_000_000) }).parse(d))
  .handler(async ({ data }) => {
    const isImage = data.fileDataUrl.startsWith("data:image/");
    if (!isImage) throw new Error("Format non pris en charge. Réimportez le PDF ou utilisez une photo.");
    const part = { type: "image_url", image_url: { url: data.fileDataUrl } };
    const { aiTarget, aiFetch } = await import("./ai-target");
    const t = aiTarget();
    const res = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        messages: [{ role: "user", content: [
          { type: "text", text: "Retranscris fidèlement ce sujet d'examen en Markdown simple (en-tête, parties, numérotation, barème, consignes), sans emoji et sans commentaire." },
          part,
        ] }],
      }),
    });
    if (res.status === 429) throw new Error("Trop de demandes, réessayez dans un instant.");
    if (res.status === 402) throw new Error("Crédits IA épuisés.");
    if (!res.ok) { console.error("template AI", res.status, await res.text()); throw new Error("Lecture du document impossible."); }
    const json: any = await res.json();
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error("Document illisible.");
    return { text: String(text).slice(0, 30000) };
  });
