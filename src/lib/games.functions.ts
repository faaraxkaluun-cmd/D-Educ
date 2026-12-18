import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiTarget, aiFetch } from "./ai-target";
import { DJIBOUTI_TEACHER } from "./teacher-persona";
import { curriculumFor } from "./curriculum";
import { gameJsonSchema, parseGamePayload, schemaFor } from "./game-payload";
import {
  TIME_LIMIT, MATCH_PAIRS, ESCAPE_DOORS, isChoiceKind, DAILY_COIN_CAP, scoreSequence, scoreMatch, coinsFor, xpFor, type GameKind,
} from "./game-scoring";

const Kind = z.enum(["quiz", "vf", "relie", "schema", "evasion"]);
/** Removes anything executable from an AI-generated SVG. */
function safeSvg(svg: string) {
  return svg.replace(/<(script|foreignObject|iframe|image|use)[\s\S]*?(<\/\1>|\/>)/gi, "").replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "").replace(/(xlink:)?href\s*=\s*("[^"]*"|'[^']*')/gi, "");
}

const FORMAT: Record<GameKind, string> = {
  quiz: `{"questions":[{"q":"question","c":["A","B","C","D"],"a":0,"why":"explication courte de la bonne réponse et du piège"}]} — exactement 8 questions, "a" = index (0-3) de la bonne réponse, distracteurs plausibles.`,
  evasion: `{"intro":"mise en situation courte (max 40 mots) : l'élève est enfermé dans une salle (laboratoire, bibliothèque…) et doit ouvrir 5 portes","questions":[{"q":"énigme courte qui fait réfléchir (raisonnement, calcul simple, déduction ou indice à décoder) portant sur une notion du chapitre","c":["A","B","C","D"],"a":0,"why":"explication courte de la solution"}]} — exactement 5 énigmes de difficulté croissante, une par porte, "a" = index (0-3), une seule réponse juste, contenu scientifiquement exact.`,
  vf: `{"items":[{"s":"affirmation","v":true,"why":"explication courte ; si faux, donne la correction"}]} — exactement 10 affirmations, moitié vraies environ.`,
  relie: `{"pairs":[{"l":"notion courte (1-4 mots)","r":"définition courte (max 12 mots)","why":"rappel"}]} — exactement 5 paires sans ambiguïté.`,
  schema: `{"svg":"<svg viewBox='0 0 400 300' xmlns='http://www.w3.org/2000/svg'>…</svg>","pairs":[{"l":"Repère 1","r":"légende exacte (1-4 mots)","why":"rôle ou définition courte"}]} — un schéma classique et fiable du chapitre (ex. cellule, cœur, fleur, circuit, atome, œil), dessiné simplement avec formes géométriques (rect, circle, ellipse, path, line), traits noirs (stroke) et couleurs pastel ; AUCUN texte de légende dans le SVG, seulement 5 pastilles numérotées 1 à 5 (cercle blanc bord noir + <text> du numéro) reliées par un trait à la structure. Exactement 5 paires, "l" = "Repère N" dans l'ordre 1 à 5. Utilise des apostrophes simples dans le SVG.`,
};

async function generate(kind: GameKind, subject: string, level: string, chapter: string, source: string) {
  const system = `${DJIBOUTI_TEACHER}${curriculumFor(subject, level, chapter)}\n\nTu crées un jeu de révision ludique pour des élèves djiboutiens. Reste strictement dans le programme et le chapitre demandés, niveau adapté (${level || "collège/lycée"}). Contenu exact et vérifiable, jamais inventé. Écris BEF (jamais BEM). Réponds UNIQUEMENT en JSON valide au format : ${FORMAT[kind]}`;
  const user = `Matière : ${subject}\nNiveau : ${level}\nChapitre : ${chapter}${source ? `\n\nCours de l'enseignant (base obligatoire) :\n"""\n${source.slice(0, 6000)}\n"""` : ""}`;
  const t = aiTarget();
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: t.model, max_tokens: 8000, response_format: { type: "json_schema", json_schema: { name: `revision_${kind}`, strict: true, schema: gameJsonSchema(kind) } }, messages: [{ role: "system", content: system }, { role: "user", content: user + (attempt ? "\nLa précédente réponse était incomplète ou invalide. Fournis le jeu entier, exactement au format demandé, avec toutes les réponses et explications. Les cinq paires doivent être distinctes. Ne complète jamais avec des éléments inventés." : "") }] }),
    });
    if (res.status === 429 || res.status >= 500) throw new Error("L'IA est très demandée, réessaie dans un instant.");
    if (!res.ok) { console.error("games ai status", res.status); throw new Error("La génération du jeu a échoué."); }
    const json: any = await res.json();
    const choice = json.choices?.[0];
    if (choice?.message?.refusal || choice?.finish_reason === "content_filter") throw new Error("L'IA ne peut pas générer ce jeu.");
    try {
      if (choice?.finish_reason === "length") throw new Error("Réponse tronquée");
      const out: any = parseGamePayload(kind, String(choice?.message?.content ?? ""));
      if (kind === "schema") {
        out.svg = safeSvg(out.svg);
        schemaFor(kind).parse(out);
      }
      return out;
    } catch {
      console.warn("Invalid generated game", { kind, attempt: attempt + 1, finishReason: choice?.finish_reason });
    }
  }
  throw new Error("Le jeu n'a pas pu être complété. Réessaie dans un instant.");
}

/** Strips answers before sending a game to the player. */
function publicView(g: { id: string; kind: string; title: string; subject: string; level: string; chapter: string; payload: any }) {
  const base = { id: g.id, kind: g.kind as GameKind, title: g.title, subject: g.subject, level: g.level, chapter: g.chapter };
  if (g.kind === "evasion") return { ...base, intro: String(g.payload.intro ?? ""), questions: (g.payload.questions as any[]).map((x) => ({ q: x.q, c: x.c })) };
  if (g.kind === "quiz") return { ...base, questions: (g.payload.questions as any[]).map((x) => ({ q: x.q, c: x.c })) };
  if (g.kind === "vf") return { ...base, items: (g.payload.items as any[]).map((x) => ({ s: x.s })) };
  const pairs = g.payload.pairs as any[];
  return { ...base, svg: g.kind === "schema" ? safeSvg(String(g.payload.svg ?? "")) : undefined, lefts: pairs.map((p) => p.l), rights: pairs.map((p) => p.r).sort(() => Math.random() - 0.5) };
}

async function admin() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }

async function loadPlayable(supabase: any, userId: string, id: string) {
  const db = await admin();
  const { data: g } = await db.from("learning_games").select("*").eq("id", id).maybeSingle();
  if (!g) throw new Error("Jeu introuvable.");
  if (g.owner_id === userId || g.owner_id === null) return g;
  if (g.published && g.class_id) {
    const { data: ok } = await supabase.rpc("is_class_member", { _class: g.class_id, _user: userId });
    if (ok) return g;
  }
  throw new Error("Jeu inaccessible.");
}

const nameOf = (claims: any) => String(claims?.user_metadata?.full_name || claims?.user_metadata?.name || String(claims?.email ?? "Élève").split("@")[0]).slice(0, 40);

// Student: pick subject/chapter → reuses a cached shared game (no AI cost) or generates one.
export const startGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ kind: Kind, subject: z.string().trim().min(2).max(60), level: z.string().trim().max(40), chapter: z.string().trim().min(2).max(120), fresh: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const key = [data.kind, data.subject, data.level, data.chapter].map((s) => s.toLowerCase().replace(/\s+/g, " ")).join("|");
    const { data: cached } = await db.from("learning_games").select("*").is("owner_id", null).eq("cache_key", key).limit(5);
    const playable = (cached ?? []).filter((game) => schemaFor(data.kind).safeParse(game.payload).success);
    const selected = playable[Math.floor(Math.random() * playable.length)];
    if (selected && (!data.fresh || playable.length >= 5)) return publicView(selected);
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await db.from("learning_games").select("id", { count: "exact", head: true }).eq("generated_by", context.userId).gte("created_at", since);
    if ((count ?? 0) >= 15) throw new Error("Limite de 15 nouveaux jeux par jour atteinte. Rejoue un jeu existant !");
    const payload = await generate(data.kind, data.subject, data.level, data.chapter, "");
    const { data: g, error } = await db.from("learning_games").insert({ owner_id: null, generated_by: context.userId, kind: data.kind, subject: data.subject, level: data.level, chapter: data.chapter, title: `${data.subject} — ${data.chapter}`, payload, cache_key: key, published: true }).select("*").single();
    if (error) throw new Error("Impossible d'enregistrer le jeu.");
    return publicView(g);
  });

export const openGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => publicView(await loadPlayable(context.supabase, context.userId, data.id)));

// Immediate feedback for one step (no reward here; rewards are recomputed on submit).
export const checkStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), index: z.number().int().min(0).max(20), answer: z.union([z.number().int(), z.boolean(), z.string().max(300)]) }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await loadPlayable(context.supabase, context.userId, data.id);
    const p: any = g.payload;
    if (isChoiceKind(g.kind as GameKind)) { const x = p.questions[data.index]; if (!x) throw new Error("Question inconnue."); return { correct: x.a === data.answer, expected: x.c[x.a] as string, why: x.why as string }; }
    if (g.kind === "vf") { const x = p.items[data.index]; if (!x) throw new Error("Question inconnue."); return { correct: x.v === data.answer, expected: x.v ? "Vrai" : "Faux", why: x.why as string }; }
    const x = p.pairs[data.index]; if (!x) throw new Error("Paire inconnue.");
    return { correct: x.r === data.answer, expected: x.r as string, why: (x.why as string) || "" };
  });

export const submitGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    answers: z.array(z.object({ answer: z.union([z.number().int(), z.boolean(), z.string().max(300)]), seconds: z.number().min(0).max(120) })).max(12).default([]),
    pairs: z.array(z.object({ l: z.number().int().min(0).max(4), r: z.string().max(300) })).max(5).default([]),
    wrongTries: z.number().int().min(0).max(100).default(0),
    seconds: z.number().min(0).max(600).default(0),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await loadPlayable(context.supabase, context.userId, data.id);
    const p: any = g.payload;
    const kind = g.kind as GameKind;
    let score = 0, correct = 0, total = 0;
    const mistakes: { q: string; expected: string; why: string }[] = [];
    if (kind === "relie" || kind === "schema") {
      total = MATCH_PAIRS;
      const seen = new Set<number>();
      for (const x of data.pairs) { if (seen.has(x.l)) continue; seen.add(x.l); if (p.pairs[x.l]?.r === x.r) correct++; }
      p.pairs.forEach((x: any, i: number) => { if (!data.pairs.some((y) => y.l === i && y.r === x.r)) mistakes.push({ q: x.l, expected: x.r, why: x.why ?? "" }); });
      const wrong = Math.max(data.wrongTries, total - correct);
      score = scoreMatch(correct, wrong, Math.max(data.seconds, 3), TIME_LIMIT[kind]);
    } else {
      const list: any[] = isChoiceKind(kind) ? p.questions : p.items;
      total = list.length;
      const res = list.map((x, i) => {
        const a = data.answers[i];
        const ok = !!a && (isChoiceKind(kind) ? x.a === a.answer : x.v === a.answer);
        if (!ok) mistakes.push({ q: isChoiceKind(kind) ? x.q : x.s, expected: isChoiceKind(kind) ? x.c[x.a] : x.v ? "Vrai" : "Faux", why: x.why });
        return { correct: ok, seconds: Math.max(a?.seconds ?? TIME_LIMIT[kind], 0.8) };
      });
      ({ score, correct } = scoreSequence(res, TIME_LIMIT[kind]));
    }
    const db = await admin();
    const since = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();
    const { data: today } = await db.from("game_plays").select("game_id,coins").eq("user_id", context.userId).gte("created_at", since);
    const replay = (today ?? []).some((t) => t.game_id === g.id);
    const earnedToday = (today ?? []).reduce((s, t) => s + t.coins, 0);
    const coins = replay ? 0 : Math.max(0, Math.min(coinsFor(score), DAILY_COIN_CAP - earnedToday));
    const xp = replay ? Math.round(xpFor(score) / 4) : xpFor(score);
    const name = nameOf(context.claims);
    await db.from("game_plays").insert({ user_id: context.userId, game_id: g.id, display_name: name, score, correct, total, coins, xp, mistakes });
    const { data: prof } = await db.from("game_profiles").select("*").eq("user_id", context.userId).maybeSingle();
    const badges = new Set(prof?.badges ?? []);
    const played = (prof?.games_played ?? 0) + 1;
    const fresh: string[] = [];
    const add = (b: string) => { if (!badges.has(b)) { badges.add(b); fresh.push(b); } };
    add("premier-jeu");
    if (correct === total) add(kind === "relie" ? "maitre-relie" : kind === "schema" ? "as-schema" : kind === "evasion" ? "evade" : "sans-faute");
    if (kind !== "relie" && kind !== "schema" && kind !== "evasion" && correct === total && data.answers.every((a) => a.seconds <= 5)) add("eclair");
    if (played >= 10) add("assidu");
    await db.from("game_profiles").upsert({ user_id: context.userId, display_name: name, xp: (prof?.xp ?? 0) + xp, coins: (prof?.coins ?? 0) + coins, games_played: played, badges: [...badges], updated_at: new Date().toISOString() });
    return { score, correct, total, coins, xp, replay, newBadges: fresh, mistakes };
  });

// Gaps: chapters with the lowest success rate, plus profile & leaderboard.
export const myGameStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const [{ data: prof }, { data: plays }, { data: board }] = await Promise.all([
      context.supabase.from("game_profiles").select("*").eq("user_id", context.userId).maybeSingle(),
      db.from("game_plays").select("correct,total,learning_games(kind,subject,level,chapter)").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(60),
      context.supabase.rpc("game_leaderboard"),
    ]);
    const by = new Map<string, { subject: string; level: string; chapter: string; kind: string; c: number; t: number }>();
    for (const p of (plays ?? []) as any[]) {
      const g = p.learning_games; if (!g) continue;
      const k = `${g.subject}|${g.level}|${g.chapter}`;
      const v = by.get(k) ?? { subject: g.subject, level: g.level, chapter: g.chapter, kind: g.kind, c: 0, t: 0 };
      v.c += p.correct; v.t += p.total; by.set(k, v);
    }
    const gaps = [...by.values()].filter((v) => v.t && v.c / v.t < 0.7).sort((a, b) => a.c / a.t - b.c / b.t).slice(0, 3).map((v) => ({ ...v, rate: Math.round((100 * v.c) / v.t) }));
    return { profile: prof ?? { xp: 0, coins: 0, games_played: 0, badges: [] as string[] }, gaps, board: board ?? [] };
  });

// Teacher: generate from one of their resources (draft, editable).
export const teacherGenerateGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ resourceId: z.string().uuid(), kind: Kind }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("resources").select("id,title,subject,level,theme,content,owner_id,class_id").eq("id", data.resourceId).eq("owner_id", context.userId).maybeSingle();
    if (!r) throw new Error("Cours introuvable.");
    const subject = r.subject || "Général", level = r.level || "", chapter = r.theme || r.title;
    const payload = await generate(data.kind, subject, level, chapter, r.content || r.title);
    const { data: g, error } = await context.supabase.from("learning_games").insert({ owner_id: context.userId, generated_by: context.userId, resource_id: r.id, kind: data.kind, subject, level, chapter, title: `${r.title}`, payload, published: false }).select("id").single();
    if (error) throw new Error("Impossible d'enregistrer le jeu.");
    return { id: g.id };
  });

export const teacherSaveGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), title: z.string().trim().min(2).max(150), payload: z.unknown(), classId: z.string().uuid().nullable(), published: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: g } = await context.supabase.from("learning_games").select("kind").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (!g) throw new Error("Jeu introuvable.");
    const parsed = schemaFor(g.kind as GameKind).safeParse(data.payload);
    if (!parsed.success) throw new Error("Contenu invalide : vérifie chaque question.");
    if (g.kind === "schema") (parsed.data as any).svg = safeSvg((parsed.data as any).svg);
    if (data.published && !data.classId) throw new Error("Choisis une classe pour publier.");
    const { error } = await context.supabase.from("learning_games").update({ title: data.title, payload: parsed.data, class_id: data.classId, published: data.published }).eq("id", data.id);
    if (error) throw new Error("Enregistrement refusé.");
    return { ok: true };
  });
