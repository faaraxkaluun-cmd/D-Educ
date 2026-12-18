import { z } from "zod";

export const RESOURCE_VOCABULARY_INSTRUCTIONS = `
RÈGLE PRIORITAIRE — VOCABULAIRE DES MANUELS.
Pour toutes les ressources, utilise uniquement les mots, expressions et termes disciplinaires attestés dans le manuel fourni pour ce niveau et ce chapitre. Conserve les désignations du manuel : aucun synonyme technique extérieur, aucune notion supplémentaire, aucun terme plus avancé issu de tes connaissances générales. Cette règle concerne le titre, les explications, définitions, exemples, corrigés, questions, toutes les propositions du QCM (même fausses) et les légendes des schémas/graphiques.
Les mots courants nécessaires aux phrases et les intitulés pédagogiques imposés servent seulement à organiser le contenu ; ils n'autorisent aucun nouveau vocabulaire disciplinaire. Simplifie les phrases sans remplacer les termes du manuel. Explique les termes avec les formulations disponibles dans la source.
Source lexicale : pages du manuel jointes en priorité ; à défaut, synthèse CRIPEN du chapitre disponible ci-dessus ; à défaut, support fourni, sans prétendre qu'il s'agit d'un manuel officiel. Une synthèse ne permet pas de garantir les mots du PDF intégral. Si aucun manuel, synthèse ou support exploitable n'est disponible (un thème seul n'est pas un manuel), indique cette limite dans content et demande les pages du manuel ; ne complète pas avec du vocabulaire supposé officiel.
Les modèles d'examens et consignes de mise en forme ne sont pas une source de nouveaux termes scientifiques. N'ajoute pas d'exemples extérieurs ni de données inventées pour satisfaire une demande de documents visuels : utilise les données et notions de la source, ou signale leur absence. Cette règle prime sur les consignes d'enrichissement et les exemples neutres ou locaux.
RÈGLE PRIORITAIRE — PROGRAMME DU MANUEL.
Limite strictement le contenu aux notions, objectifs et savoir-faire du chapitre demandé tels qu'ils figurent dans le programme et le manuel de ce niveau (chapitres et objectifs officiels listés ci-dessus, pages ou synthèse du manuel). N'ajoute aucune notion d'un autre chapitre non encore étudié, d'un niveau supérieur ou de culture générale, même pour approfondir, illustrer, comparer ou proposer un exercice « bonus ». Les exercices, questions, QCM, corrigés et documents ne mobilisent que ces notions. Si une demande dépasse le programme, traite seulement la partie conforme et signale brièvement la limite dans content.
Avant d'enregistrer, vérifie aussi chaque notion par rapport à ce programme ; toute notion hors programme que tu n'as pas pu retirer doit figurer dans vocabulary_check.unverified_terms.
Avant d'enregistrer, compare tous les termes disciplinaires de ta réponse à cette source. Remplace ou retire tout terme non attesté sans modifier le sens scientifique. Remplis vocabulary_check.unverified_terms avec les termes extérieurs que tu n'as pas pu retirer. Ne déclare pas une liste vide si tu n'as pas vérifié les termes. Ce contrôle interne n'apparaît pas dans le cours.
`;

const vocabularyCheckSchema = z.object({
  unverified_terms: z.array(z.string().trim().min(1)).max(100),
});

/** Fail closed on missing self-audit; never store a response admitting outside terms. */
export function resourceVocabularyProblem(check: unknown): string | null {
  const parsed = vocabularyCheckSchema.safeParse(check);
  if (!parsed.success) return "Le contrôle du vocabulaire du manuel est absent ou invalide.";
  if (parsed.data.unverified_terms.length) return "La ressource contient des termes non attestés dans le manuel ou le support disponible.";
  return null;
}