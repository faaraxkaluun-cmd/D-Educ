import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { personalRevisionSchema } from "./personal-revision";
import { DJIBOUTI_TEACHER } from "./teacher-persona";
import { curriculumFor } from "./curriculum";
import { bacContentProblem, examStandardsFor, isTerminaleS } from "./exam-standards";
import { isSvtCourse, svtAssessmentSchema, SVT_COMPETENCIES } from "./svt-course";
import { RESOURCE_VOCABULARY_INSTRUCTIONS, resourceVocabularyProblem } from "./resource-vocabulary";

const TYPES = {
  cours: "un cours préparé par un professeur expérimenté, structuré, précis et directement exploitable par l'élève, sans longue introduction",
  activite: "une activité pédagogique guidée avec consignes, documents à exploiter et questions",
  qcm: "un QCM de 10 questions à 4 choix avec la bonne réponse et une explication",
  exercices: "une série de 5 exercices progressifs avec corrigés détaillés",
  fiche: "une fiche de révision synthétique (notions clés, définitions, schémas décrits, à retenir)",
  devoir: "la correction détaillée et méthodique du devoir photographié par l'élève",
  bac: "un sujet complet type Bac Djibouti : documents, questions, barème détaillé sur 20, puis un CORRIGÉ INTÉGRAL qui répond à CHAQUE question de CHAQUE exercice avec le raisonnement attendu ; jamais de corrigé abrégé, partiel ou limité à un exemple",
} as const;

const Doc = z.object({
  title: z.string().max(200).optional(),
  text: z.string().max(30000).optional(),
  fileDataUrl: z.string().max(10_000_000).optional(),
});

const Input = z.object({
  type: z.enum(["cours", "activite", "qcm", "exercices", "fiche", "bac", "devoir"]),
  text: z.string().max(60000).optional(),
  fileDataUrl: z.string().max(14_000_000).optional(),
  extraImages: z.array(z.string().max(10_000_000)).max(4).optional(),
  level: z.string().max(100).optional(),
  subject: z.string().max(100).optional(),
  classId: z.string().uuid().optional(),
  templateId: z.string().uuid().optional(),
  documents: z.array(Doc).max(3).optional(),
  modalities: z.object({
    duration: z.string().max(100).optional(),
    coefficient: z.string().max(50).optional(),
    calculator: z.enum(["", "autorisee", "interdite"]).optional(),
    total: z.string().max(50).optional(),
    notes: z.string().max(2000).optional(),
  }).optional(),
});

export const generateResource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    if (data.classId) {
      const { data: cls } = await context.supabase.from("classes").select("id").eq("id", data.classId).eq("teacher_id", context.userId).maybeSingle();
      if (!cls) throw new Error("Classe introuvable.");
    } else {
      personalRevisionSchema.parse(data);
      if (data.documents?.length || data.templateId || data.modalities) throw new Error("Révision personnelle : indiquez une matière, un niveau et un thème.");
    }
    const docs = (data.documents ?? []).filter((d) => d.text?.trim() || d.fileDataUrl);
    if (!data.text?.trim() && !data.fileDataUrl && docs.length === 0) throw new Error("Ajoutez un texte, un fichier ou un document.");

    const { monthStart, FREE_MONTHLY_LIMIT } = await import("./plans");
    const [coverage, usage] = await Promise.all([
      context.supabase.rpc("is_covered", { _user: context.userId }),
      context.supabase.from("resources").select("id", { count: "exact", head: true })
        .eq("owner_id", context.userId).gte("created_at", monthStart()),
    ]);
    if (coverage.error || usage.error) throw new Error("Impossible de vérifier votre quota. Réessayez.");
    const covered = coverage.data;
    const count = usage.count;
    if (!covered && (count ?? 0) >= FREE_MONTHLY_LIMIT) {
      throw new Error(`Limite gratuite atteinte (${FREE_MONTHLY_LIMIT} ressources/mois). Passez à Pro pour continuer.`);
    }

    const instructions = `${DJIBOUTI_TEACHER} Tu es un expert pédagogique du système éducatif de la République de Djibouti. Analyse le document fourni (identifie matière, niveau, thème, notions) puis génère ${TYPES[data.type]}, adapté(e) au programme scolaire de Djibouti, en français. Vérifie l'exactitude scientifique et la cohérence du barème.${data.level ? ` Niveau visé : ${data.level}.` : ""}${data.subject ? ` Matière : ${data.subject}.` : ""} Le contenu doit être en Markdown propre (titres, listes, gras), sans emoji ni symbole décoratif. Pour les sujets et exercices, construis un dossier documentaire varié comme au Bac de Djibouti : Document 1, Document 2... avec au moins un document visuel (schéma légendé, graphique de données, carte simplifiée, circuit, figure géométrique ou courbe) écrit en SVG autonome dans un bloc de code \`\`\`svg (viewBox, width 100%, fond blanc, texte lisible en français, aucune image externe ni script), plus si utile un tableau de données Markdown ou un court texte source. Les questions doivent exploiter ces documents. DOCUMENTS VISUELS OBLIGATOIRES pour sujets, exercices et examens : au moins UN graphique de données ET UN schéma légendé, chacun introduit par un titre « **Document N : intitulé** » puis son bloc \`\`\`svg complet ; n'écris jamais « [insérer schéma] » ni une simple description. Graphique : repère avec axes gradués réguliers, origine, noms des grandeurs et unités entre parenthèses, quadrillage léger, points de mesure marqués et courbe(s) tracée(s) avec <polyline> ou <path> à partir de valeurs numériques cohérentes et réalistes, légende si plusieurs courbes ; en Maths repère (O, i, j), asymptotes en pointillés. Schéma : formes nettes, traits de légende reliés aux éléments, libellés sans chevauchement, symboles normalisés en Physique-Chimie (générateur, lampe, résistor, ampèremètre, voltmètre, verrerie). SVG valide : xmlns, viewBox (ex. 0 0 600 400), fond blanc <rect>, police sans-serif taille 13 à 16, couleurs sobres contrastées, aucun <script>, <foreignObject> ni image externe. Vérifie que les questions et le corrigé utilisent exactement les valeurs lues sur ces documents.${data.type === "qcm" ? " Remplis le tableau questions (10 questions). Dans content, mets une courte introduction." : " Laisse questions vide."}${curriculumFor(data.subject, data.level, `${data.text ?? ""} ${docs.map((d) => `${d.title ?? ""} ${d.text ?? ""}`).join(" ")}`.slice(0, 8000))}`;

    const examStandards = ["bac", "devoir", "exercices"].includes(data.type)
      ? examStandardsFor(data.subject, data.level)
      : "";
    const devoirInstructions = data.type === "devoir" ? `

CONSIGNES PRIORITAIRES : CORRECTION GUIDÉE DU DEVOIR DE L'ÉLÈVE.
Ne crée AUCUN nouvel exercice ni dossier documentaire. Corrige uniquement les exercices visibles dans le support (photos ou texte). Si une partie est illisible, écris-le clairement et demande une photo plus nette. Phrases simples (sujet, verbe, complément), français simple, sans bavardage.
Structure Markdown stricte : un titre "# Correction de mon devoir", puis pour CHAQUE exercice ou question, ces sous-titres exacts, dans cet ordre :
## Exercice N — Énoncé et données
(ce que donne l'énoncé, ce qu'on cherche)
## Exercice N — Règle du cours
(notion, définition ou formule à utiliser)
## Exercice N — Résolution pas à pas
(Étape 1, Étape 2... calculs et justifications détaillés ; si l'élève a écrit une réponse, indique si elle est juste ou fausse et pourquoi)
## Exercice N — Rédaction modèle
(la réponse finale rédigée comme attendu au BEF ou au Bac)
## Exercice N — Piège à éviter
(l'erreur fréquente et le conseil du prof)
EXCEPTION SVT (méthodologie officielle Bac, prioritaire sur la structure ci-dessus pour ces exercices uniquement) :
- Restitution organisée de connaissances (ROC) : "## Exercice N — Introduction" (notions clés définies, problématique, annonce du plan), "## Exercice N — Développement" (parties structurées, schéma bilan légendé si fiable), "## Exercice N — Conclusion" (réponse à la problématique, brève ouverture).
- Exercice d'exploitation de plusieurs documents (type 2B) : pour CHAQUE document, "## Exercice N — Document K : Présentation" (nature exacte et intitulé), "## Exercice N — Document K : Saisie des données" (relevé précis « On observe que... », sans interpréter), "## Exercice N — Document K : Interprétation" (« Or on sait que... donc... ») ; puis "## Exercice N — Synthèse globale" qui répond à la question posée.
- QCM avec document : "## Exercice N — Exploitation du document", puis "## Exercice N — Réponses justifiées" (réponse exacte justifiée par le document, propositions fausses expliquées).
Ajoute ensuite "## Exercice N — Piège à éviter". Les autres exercices gardent la structure standard.
Termine par "## Bilan et conseil du prof" (2 à 3 phrases encourageantes). Utilise LaTeX ($...$) pour les formules.` : "";
    const svtBacCorrige = data.type === "bac" && /svt|sciences de la vie/i.test(data.subject ?? "") ? `

FORMAT OFFICIEL DU CORRIGÉ SVT BAC (modèle des corrigés de Bac blanc de Djibouti, prioritaire) :
Le sujet compte 3 parties sur 20 : Partie I ROC (10 pts), Partie II Exercice 1 QCM d'exploitation d'un document (3 pts), Partie II Exercice 2 type 2B (7 pts).
Le corrigé est présenté en tableaux Markdown à deux colonnes « Notions attendues | Barème ».
- Partie I ROC : d'abord 3 lignes de forme à 1 pt chacune (qualité de la langue et de l'orthographe ; structuration de l'exposé : introduction + plan + conclusion ; clarté des idées et rigueur de l'argumentation). Puis Introduction (définition des mots clés, problématique en question, annonce du plan, 0,75 pt), parties I, II, a, b titrées avec points répartis par 0,25/0,5 pt, schémas notés séparément (titre 0,25 pt, légende 0,25 pt, schéma correct 0,25 à 0,5 pt), Conclusion répondant à la problématique (0,5 pt). Ajoute des lignes « NB : » pour le correcteur (variantes acceptées, points perdus si erreur clé).
- Exercice 1 QCM : liste des réponses attendues (1. A, 2. B...) avec le barème de chaque item, total 3 pts.
- Exercice 2 type 2B : pour chaque document, Présentation (nature du document et ce qu'il montre, 0,25 pt), Analyse / saisie des données chiffrées « On constate que... » (0,25 à 0,75 pt), Interprétation « Sachant que... on en déduit que... » (0,25 à 0,5 pt) ; puis Synthèse (1,5 à 2 pts) qui répond au problème posé en reliant les déductions des documents.
Vérifie que la somme des barèmes fait exactement 10, 3 et 7 points.` : "";
    const mathsBac = data.type === "bac" && isTerminaleS(data.level) && /math/i.test(data.subject ?? "") ? `

FORMAT OFFICIEL DU SUJET ET DU CORRIGÉ BAC MATHÉMATIQUES SÉRIE S DE DJIBOUTI (modèle Bac 1er tour 2018, prioritaire) :
En-tête : Baccalauréat, Série S, Épreuve de Mathématiques, Durée 4 H, Coefficient 9, Session. Consignes : « L'utilisation d'une calculatrice est autorisée. Le candidat doit traiter les quatre exercices. Le candidat est invité à faire figurer sur la copie toute trace de recherche, même incomplète ou non fructueuse, qu'il aura développée. »
EXACTEMENT 4 exercices, total 20 points :
- Exercice 1 (4 points) QCM : 4 questions, quatre réponses a) b) c) d), une seule exacte. Rappelle la règle : 1 point si exacte et justifiée, 0,5 point si exacte mais non ou mal justifiée, aucun point enlevé sinon. Questions 1-2 : probabilités (loi normale, intervalle de fluctuation à 95 %) dans une situation contextualisée ; questions 3-4 : géométrie dans l'espace (plans, vecteurs normaux, droite d'intersection paramétrique).
- Exercice 2 (6 points) Étude de fonctions en 3 parties : Partie A fonction auxiliaire g (variations, limites, équation à solution unique α, arrondi à 10^-2 à la calculatrice, signe de g) ; Partie B primitive G puis aire exprimée en fonction de α ; Partie C fonction f (limites et interprétation graphique des asymptotes, f'(x) exprimée avec g(x), variations).
- Exercice 3 (5 points) Nombres complexes : repère orthonormal direct, points A, B, C (placer, nature du triangle), transformation z' = az + b, point invariant Ω, calcul de (z'−ω)/(z−ω), module et argument, nature de ΩMM', cercle.
- Exercice 4 (5 points) Suites : suite récurrente, premiers termes, encadrement démontré par récurrence et limite, suite auxiliaire géométrique, expression de u_n et limite, plus petit entier seuil avec démarche, algorithme en pseudo-code à compléter (Variables, Entrée, Traitement avec « Pour k allant de 1 à n − 1 », Sortie, affectations « → »).
Vérifie que les données numériques sont cohérentes et que chaque réponse du QCM est réellement unique.
CORRIGÉ (même numérotation) : pour le QCM « La bonne réponse est ... » suivi de la justification complète (conditions n ≥ 30, np ≥ 5, n(1−p) ≥ 5 et calcul de l'intervalle ; produit scalaire des vecteurs normaux ; vérification de la droite dans les deux plans) ; limites détaillées « par somme / produit / quotient de limites » et interprétation des asymptotes ; théorème de la bijection pour α ; récurrence rédigée en initialisation, hérédité, conclusion ; calculs intermédiaires visibles ; algorithme complété. Barème indiqué pour chaque exercice. Utilise LaTeX ($...$).` : "";
    const svtCourse = isSvtCourse(data.type, data.subject);
    const courseInstructions = svtCourse ? (await import("./svt-course.server")).SVT_COURSE_INSTRUCTIONS : data.type === "cours" ? `

CONSIGNES PRIORITAIRES POUR LE COURS (elles précisent la posture générale ci-dessus) :
Analyse d'abord attentivement tout le support fourni (texte et images) comme un professeur expérimenté de cette discipline : identifie la notion centrale, les grands axes, les liens entre les idées et les difficultés des élèves. Ne raconte pas cette analyse. Reste fidèle au support et au niveau indiqué ; n'invente ni faits, ni sources, ni données administratives. Si un passage est illisible ou ambigu, signale brièvement cette limite sans en deviner le contenu.
Le cours s'adresse à des élèves de niveau moyen : français simple, phrases courtes, une idée par phrase, mots techniques définis à leur première utilisation, explications progressives. Simplifie la formulation, pas l'exactitude des notions. Produis directement le cours, pas une dissertation ni un discours sur l'éducation.
Structure inspirée du modèle de cours de l'enseignant. Commence content par le titre « # Chapitre N — Titre du chapitre » (numéro seulement s'il figure dans le support), puis une ligne simple « **Thème :** niveau — thème » (seulement si identifiable). Ensuite chaque rubrique est un titre de niveau 2 (## ...), dans cet ordre exact, sans prérequis, objectifs ni questions flash :
## Problématique du chapitre
## I. <titre-phrase de la première idée> (Séquence 1), ## II. <...> (Séquence 2), etc. (n'écris JAMAIS de titre « Introduction » ni « Développement »)
## Schéma-bilan à retenir
## Exercice d'application
Détails de chaque rubrique :
1. Problématique du chapitre : une seule question claire, qui relie les grandes idées du chapitre.
2. Parties (I, II, III...) : une partie par séquence ou grande idée, dans l'ordre du support ; le titre est une phrase affirmative qui énonce l'idée (ex. « La diversité génétique vient des mutations »), suivi de « (Séquence N) ». Commence par définir en gras les mots-clés à leur première apparition. Phrases courtes sujet + verbe + complément, une idée par phrase. Utilise des listes à puces pour les types, étapes ou conséquences (« **mot** : explication »), des flèches « → » pour les conséquences. Chaque affirmation appuyée sur le support cite son repère entre parenthèses exactement comme dans le support (ex. « (doc. 1 p. 76) ») ; n'invente jamais un numéro de document ou de page. Ajoute un « Exemple : » concret tiré du support, avec résultats chiffrés s'il y en a. Si le support n'a pas d'exemple, propose un exemple neutre présenté comme tel. Ajoute un schéma SVG simple et légendé (bloc \`\`\`svg autonome, viewBox, width="100%", texte lisible, aucune image externe ni script) seulement s'il est fiable.
3. Schéma-bilan à retenir : courtes listes qui regroupent les mécanismes ou idées essentielles du chapitre, puis une carte mentale de ces seules notions en SVG autonome (bloc \`\`\`svg, branches explicites, libellés français lisibles sans chevauchement) ou, si non fiable, en listes Markdown hiérarchisées ; jamais Mermaid. Renvoie au schéma-bilan du support avec sa page s'il existe.
4. Exercice d'application (dernière rubrique) : un exercice court type BEF/Bac sur la notion, résolu de façon méthodique avec ces sous-titres ### dans cet ordre : ### Énoncé ; ### Étape 1 — Analyser l'énoncé (ce que je sais / ce que je cherche) ; ### Étape 2 — Notion ou formule à utiliser ; ### Étape 3 — Résolution pas à pas (étapes numérotées, calculs intermédiaires, unités, justifications) ; ### Étape 4 — Rédaction finale (réponse modèle attendue sur la copie) ; ### Piège à éviter (l'erreur fréquente et comment l'éviter).
CHAPITRE ENTIER OBLIGATOIRE : lis le support de la première à la dernière page (repères [Page N]) avant d'écrire. Le cours couvre TOUTES les séquences, parties et notions du support, dans l'ordre : une partie I, II, III... par séquence présente (ex. 4 séquences → 4 parties). Ne t'arrête jamais à la première séquence ou à la première page ; la dernière partie du cours correspond à la dernière séquence du support.
Laisse le tableau questions vide. Aucun préambule, salutations, commentaire sur ta démarche, longue introduction ou conclusion rhétorique, même en lettres. La règle générale introduction/argumentation/conclusion concerne les productions rédigées, pas la structure de ce cours ; les rubriques ci-dessus sont prioritaires.
COURS SVT : si une SYNTHÈSE OFFICIELLE DU MANUEL CRIPEN ou un programme officiel est fourni plus haut, construis le cours à partir de ce manuel (contenu, vocabulaire, ordre des notions, expériences et exemples du manuel), en gardant exactement la structure ci-dessus ; cite les pages du manuel quand elles sont indiquées (ex. « (manuel p. 158) ») ; si l'enseignant fournit aussi un support, combine-les sans contredire le manuel. Si aucun support n'est fourni, le manuel suffit.
N'évoque Djibouti, ses villes ou ses particularités que si cela éclaire réellement la notion ou figure dans le support. Pour les notions universelles, utilise des exemples neutres ; aucune référence locale ajoutée pour décorer.
` : "";

    let model = "";
    if (data.templateId) {
      // RLS: only national templates or the teacher's own are readable.
      const { data: tpl } = await context.supabase.from("exam_templates").select("title,content").eq("id", data.templateId).maybeSingle();
      if (!tpl) throw new Error("Modèle introuvable.");
      model = `\n\nSUJET MODÈLE « ${tpl.title} » (reproduis exactement sa structure, sa présentation, sa numérotation, son style de consignes et son type de barème, mais avec un contenu nouveau tiré du document ; ne copie pas ses questions) :\n"""\n${tpl.content.slice(0, 20000)}\n"""`;
    }

    const m = data.modalities;
    const mod = m && (m.duration || m.coefficient || m.calculator || m.total || m.notes)
      ? `\n\nMODALITÉS DE L'ÉPREUVE fixées par l'enseignant (à respecter strictement et à afficher dans l'en-tête du sujet) :${m.duration ? `\n- Durée : ${m.duration}` : ""}${m.coefficient ? `\n- Coefficient : ${m.coefficient}` : ""}${m.calculator ? `\n- Calculatrice : ${m.calculator === "autorisee" ? "autorisée" : "interdite"}` : ""}${m.total ? `\n- Barème total : ${m.total} points` : ""}${m.notes ? `\n- Consignes : ${m.notes}` : ""}`
      : "";
    const dossier = docs.length
      ? `\n\nDOSSIER DOCUMENTAIRE FOURNI PAR L'ENSEIGNANT (${docs.length} document(s)). Construis le sujet à partir de CES documents, dans cet ordre, en les présentant comme Document 1, Document 2... ; n'invente pas d'autres documents. Chaque question doit y faire explicitement référence (« À partir du Document 1... »).` +
        docs.map((d, i) => `\n\nDocument ${i + 1}${d.title ? ` — ${d.title}` : ""} :${d.text?.trim() ? `\n${d.text}` : " (voir fichier joint n°" + (i + 1) + ")"}`).join("")
      : "";

    const baseUserText = instructions + examStandards + devoirInstructions + svtBacCorrige + mathsBac + courseInstructions + model + mod + dossier + (data.text ? `\n\nDOCUMENT :\n${data.text}` : "") + RESOURCE_VOCABULARY_INSTRUCTIONS;
    const files = [data.fileDataUrl, ...(data.extraImages ?? []), ...docs.map((d) => d.fileDataUrl)].filter((f): f is string => !!f);
    if (!files.every((f) => f.startsWith("data:image/"))) throw new Error("Format de fichier non pris en charge. Réimportez le PDF ou utilisez une photo.");
    const imageContent = files.map((f) => ({ type: "image_url", image_url: { url: f } }));

    const { aiTarget, aiFetch } = await import("./ai-target");
    const t = aiTarget();
    let out: any = null;
    let qualityIssue = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      const retry = qualityIssue ? `\n\nREPRISE OBLIGATOIRE : la réponse précédente ne respecte pas les contrôles (${qualityIssue}). Génère de nouveau la ressource complète et son corrigé éventuel, sans abréger, en respectant strictement le vocabulaire de la source et en remplissant le contrôle lexical.` : "";
      const userContent: any[] = [{ type: "text", text: baseUserText + retry }, ...imageContent];
      const res = await aiFetch(t, {
        method: "POST",
        headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: t.model,
          messages: [{ role: "user", content: userContent }],
          tools: [{
            type: "function",
            function: {
              name: "save_resource",
              description: "Enregistre la ressource pédagogique générée",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  subject: { type: "string" },
                  level: { type: "string" },
                  theme: { type: "string" },
                  content: { type: "string", description: "Markdown" },
                  vocabulary_check: {
                    type: "object",
                    properties: { unverified_terms: { type: "array", items: { type: "string" }, description: "Termes disciplinaires de la réponse non attestés dans la source lexicale ; vide seulement après vérification." } },
                    required: ["unverified_terms"],
                  },
                  questions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        question: { type: "string" },
                        options: { type: "array", items: { type: "string" } },
                        answer_index: { type: "integer" },
                        explanation: { type: "string" },
                        ...(svtCourse ? { competency: { type: "string", enum: [...SVT_COMPETENCIES] } } : {}),
                      },
                      required: ["question", "options", "answer_index", "explanation", ...(svtCourse ? ["competency"] : [])],
                    },
                  },
                },
                required: ["title", "subject", "level", "theme", "content", "vocabulary_check"],
              },
            },
          }],
          tool_choice: { type: "function", function: { name: "save_resource" } },
        }),
      });
      if (res.status === 429) throw new Error("Quota IA gratuit atteint pour le moment. Réessayez plus tard.");
      if (res.status === 402) throw new Error("Crédits IA épuisés.");
      if (res.status >= 500) throw new Error("Serveurs Google temporairement saturés. Réessayez dans quelques instants.");
      if (!res.ok) {
        console.error("AI error", res.status, await res.text());
        throw new Error("La génération a échoué.");
      }
      const json: any = await res.json();
      const args = json.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
      if (!args) throw new Error("Réponse IA invalide.");
      const candidate = JSON.parse(args);
      if (svtCourse) {
        const assessment = svtAssessmentSchema.safeParse(candidate.questions);
        if (!assessment.success) throw new Error("L'évaluation SVT générée est incomplète ou incohérente. Réessayez.");
        candidate.questions = assessment.data;
      }
      qualityIssue = resourceVocabularyProblem(candidate.vocabulary_check)
        ?? (data.type === "bac" ? bacContentProblem(String(candidate.content ?? ""), data.subject) ?? "" : "");
      if (!qualityIssue) { out = candidate; break; }
    }
    if (!out) throw new Error(`La ressource générée ne respecte pas les contrôles. ${qualityIssue} Réessayez avec les pages du manuel.`);

    const { data: row, error } = await context.supabase
      .from("resources")
      .insert({
        owner_id: context.userId,
        class_id: data.classId ?? null,
        published: Boolean(data.classId),
        type: data.type,
        title: out.title,
        subject: out.subject,
        level: out.level,
        theme: out.theme,
        content: out.content,
        questions: data.type === "qcm" || svtCourse ? out.questions ?? [] : null,
        attachments: files.slice(0, 8),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });
