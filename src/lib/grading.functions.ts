import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiScoreFor } from "./copy-quality";
import { aiFetch, aiTarget } from "./ai-target";
import { DJIBOUTI_TEACHER } from "./teacher-persona";
import { curriculumFor } from "./curriculum";
import { examStandardsFor } from "./exam-standards";

const Schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    transcription: { type: "string" },
    legible: { type: "boolean" },
    score: { type: "number" },
    errors: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          question: { type: "string" },
          student_answer: { type: "string" },
          expected: { type: "string" },
          points: { type: "number" },
          max_points: { type: "number" },
          explanation: { type: "string" },
        },
        required: ["question", "student_answer", "expected", "points", "max_points", "explanation"],
      },
    },
    feedback: { type: "string" },
    remediation: { type: "string" },
  },
  required: ["transcription", "legible", "score", "errors", "feedback", "remediation"],
};

const Correction = z.object({
  transcription: z.string(),
  legible: z.boolean(),
  score: z.number().finite().min(0).max(20),
  errors: z.array(z.object({
    question: z.string(), student_answer: z.string(), expected: z.string(),
    points: z.number().finite().min(0), max_points: z.number().finite().min(0), explanation: z.string(),
  })),
  feedback: z.string(), remediation: z.string(),
});

export const gradeCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      resourceId: z.string().uuid(),
      images: z.array(z.string().startsWith("data:image/").max(3_000_000)).min(1).max(4),
      paths: z.array(z.string().max(300)).max(4),
      parentId: z.string().uuid().nullable().optional(),
    }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: r } = await supabase.from("resources").select("title,subject,level,content,class_id,owner_id").eq("id", data.resourceId).maybeSingle();
    if (!r) throw new Error("Ressource inaccessible.");
    if (r.class_id) {
      const { data: member } = await supabase.rpc("is_class_member", { _class: r.class_id, _user: userId });
      if (!member) throw new Error("Vous n'êtes pas membre de cette classe.");
    } else if (r.owner_id !== userId) throw new Error("Ressource inaccessible.");
    // Personal revisions store photos under <student>/<resource>/ (never matches a class teacher).
    const folder = r.class_id ?? data.resourceId;
    if (data.paths.some((p) => !p.startsWith(`${userId}/${folder}/`))) throw new Error("Photos invalides.");

    const { canCorrect, monthStart, FREE_CORRECTIONS, PRO_CORRECTIONS } = await import("./plans");
    const [{ data: covered }, { count }] = await Promise.all([
      supabase.rpc("is_covered", { _user: userId }),
      supabase.from("submissions").select("id", { count: "exact", head: true }).eq("student_id", userId).gte("created_at", monthStart()),
    ]);
    if (!canCorrect(!!covered, count ?? 0)) {
      throw new Error(`Limite atteinte (${covered ? PRO_CORRECTIONS : FREE_CORRECTIONS} corrections/mois).${covered ? "" : " Passez à Pro pour en avoir plus."}`);
    }

    let attempt = 1;
    let previous = "";
    if (data.parentId) {
      const { data: p } = await supabase.from("submissions").select("attempt,ai_score,teacher_score,errors,student_id,resource_id").eq("id", data.parentId).maybeSingle();
      if (!p || p.student_id !== userId || p.resource_id !== data.resourceId) throw new Error("Copie précédente introuvable.");
      attempt = p.attempt + 1;
      previous = `\n\nPREMIÈRE ÉVALUATION (note ${p.teacher_score ?? p.ai_score}/20), erreurs relevées :\n${JSON.stringify(p.errors).slice(0, 6000)}\nIndique dans feedback les progrès réalisés par rapport à cette évaluation.`;
    }

    // Corrigé et barème : invisibles pour l'élève, lus côté serveur après vérification d'appartenance.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: k } = await supabaseAdmin.from("resource_keys").select("answer_key,rubric").eq("resource_id", data.resourceId).maybeSingle();
    const answerKey = k?.answer_key?.trim() ? k.answer_key : `(Aucun corrigé fourni par l'enseignant : établis toi-même un corrigé rigoureux à partir de l'énoncé.)`;
    const rubric = k?.rubric?.trim() ? k.rubric : "(Aucun barème fourni : répartis 20 points équitablement entre les questions.)";

    const prompt = `${DJIBOUTI_TEACHER} Annote comme un correcteur d'examen djiboutien (méthode, rédaction, justification, conseils).
Tu es un professeur correcteur du programme de Djibouti (${r.level ?? ""}, ${r.subject ?? ""}). Les images sont les photos de la copie manuscrite d'un élève pour le sujet « ${r.title} » (tentative n°${attempt}).
1) Lis l'écriture manuscrite et transcris fidèlement la copie (transcription), en signalant [illisible] les passages indéchiffrables. legible=false uniquement si la photo est floue ou la copie globalement illisible (dans ce cas score=0, errors=[], remediation="" et explique brièvement dans feedback ce qui empêche la lecture). Une réponse lisible mais hors sujet reste legible=true et est notée selon le barème. Ne devine jamais le contenu illisible.
2) Compare chaque réponse au CORRIGÉ et applique strictement le BARÈME de l'enseignant.
3) errors : une entrée par question où des points sont perdus (question, réponse de l'élève, réponse attendue, points obtenus, points max, explication pédagogique claire de l'erreur).
4) score : note totale sur 20 (somme du barème ramenée sur 20).
5) feedback (Markdown, français, bienveillant) : points réussis, synthèse des erreurs, conseils.
6) remediation (Markdown) : 3 à 5 exercices de remédiation ciblés sur les erreurs relevées, du plus simple au plus exigeant, avec indices mais SANS les solutions.

ÉNONCÉ :
${String(r.content).slice(0, 15000)}

CORRIGÉ DE L'ENSEIGNANT :
${answerKey.slice(0, 10000)}

BARÈME :
${rubric.slice(0, 4000)}${previous}${curriculumFor(r.subject, r.level, r.title)}${examStandardsFor(r.subject, r.level)}`;

    // Gemini only: Lovable AI credits are never used.
    let text = "";
    const t = aiTarget();
    const g = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        messages: [{ role: "user", content: [{ type: "text", text: prompt }, ...data.images.map((u) => ({ type: "image_url", image_url: { url: u } }))] }],
        response_format: { type: "json_schema", json_schema: { name: "correction", strict: true, schema: Schema } },
      }),
    });
    if (g.ok) {
      const j: any = await g.json();
      text = j.choices?.[0]?.message?.content ?? "";
    } else {
      console.error("Gemini error", g.status, await g.text());
      if (g.status === 429) throw new Error("Quota IA gratuit atteint pour le moment. Réessayez plus tard.");
      throw new Error("Gemini n'a pas pu corriger la copie. Réessayez plus tard.");
    }
    if (!text) throw new Error("Réponse IA vide. La copie n'a pas été notée.");
    let out: { transcription: string; legible: boolean; score: number; errors: unknown[]; feedback: string; remediation: string };
    try { out = Correction.parse(JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""))); } catch { throw new Error("Réponse IA invalide. La copie n'a pas été notée."); }

    const { data: row, error } = await supabase.from("submissions").insert({
      resource_id: data.resourceId, class_id: r.class_id, student_id: userId, photos: data.paths,
      transcription: out.transcription, ai_score: aiScoreFor(!!out.legible, Number(out.score) || 0),
      ai_feedback: out.feedback, errors: out.errors as never, remediation: out.remediation,
      attempt, parent_id: data.parentId ?? null,
    }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id, legible: !!out.legible };
  });
