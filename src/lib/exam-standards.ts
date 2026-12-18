// Référentiels issus des annales et corrigés CRIPEN du Bac S de Djibouti.
// Ils servent de cadre par défaut ; les consignes explicites de l'enseignant restent prioritaires.
export const BAC_S_BLUEPRINTS = {
  maths: {
    duration: "4 h",
    coefficient: 9,
    exercisePoints: [4, 6, 5, 5],
  },
  pc: {
    duration: "3 h 30",
    coefficient: 8,
    // Chimie, mécanique/ondes, électricité, physique nucléaire/énergie.
    exercisePointDistributions: [[7, 5, 4, 4], [6, 5, 5, 4]],
  },
  svt: {
    duration: "3 h 30",
    coefficients: [6, 8],
    // Forme ROC 10 + QCM 3 + type 2B 7, ou forme des annales avec question courte.
    partPointDistributions: [[10, 3, 7], [4, 6, 3, 7], [4, 6, 4, 6]],
  },
} as const;

export function isTerminaleS(level?: string | null): boolean {
  const value = (level ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return /terminale\s+s\d*\b|terminale\s+scientifique\b|\btle?\s*s\d*\b|\bts\d*\b/.test(value);
}

/** Règles CRIPEN injectées uniquement dans les sujets et corrections de Terminale S. */
export function examStandardsFor(subject?: string | null, level?: string | null): string {
  if (!isTerminaleS(level)) return "";
  const s = (subject ?? "").toLowerCase();
  const priority = "\n\nRÉFÉRENTIEL CRIPEN — BAC S DE DJIBOUTI. Ces règles s'appliquent au sujet et à sa correction. Le modèle, le corrigé, le barème et les modalités fournis par l'enseignant sont prioritaires ; ne les contredis jamais. Les nombres d'exercices et répartitions de points ci-dessous valent pour un sujet complet type Bac : pour une série d'exercices ou la correction d'une copie, conserve le nombre d'exercices, les questions et le barème du support.";

  if (/math/.test(s)) return `${priority}
MATHÉMATIQUES — Pour un sujet complet : durée 4 h, coefficient 9, exactement 4 exercices notés 4 / 6 / 5 / 5, total 20 points.
Valorise toute trace de recherche pertinente, même incomplète ou non fructueuse. N'accepte jamais « d'après la calculatrice » comme démonstration : une valeur lue ou calculée doit être accompagnée de la méthode, des conditions d'application et de la justification attendues.
Dans le corrigé, fais apparaître les calculs intermédiaires, les théorèmes utilisés et leurs hypothèses. Une récurrence comporte initialisation, hérédité et conclusion. Une existence et une unicité ne sont affirmées qu'avec le théorème approprié. Attribue les points à la démarche autant qu'au résultat final, dans le respect du barème. Recalcule chaque dérivée, limite, valeur et affirmation avant de répondre ; ne laisse aucune note interne comme « vérifier la cohérence » dans le document remis à l'élève.`;

  if (/physique|chimie|\bpc\b/.test(s)) return `${priority}
PHYSIQUE-CHIMIE — Pour un sujet complet : durée 3 h 30, coefficient 8, exactement 4 exercices, total 20 points, dans cet ordre : chimie ; mécanique ou ondes ; électricité ; physique nucléaire ou énergie. Utilise l'une des deux répartitions officielles : 7 / 5 / 4 / 4 ou 6 / 5 / 5 / 4. Ne change pas cette structure sans consigne explicite de l'enseignant.
La chimie porte notamment sur dosages, pH, acide-base ou cinétique ; la mécanique et les ondes sur lois de Newton, mouvements ou propagation ; l'électricité sur RC, RL, RLC, équations différentielles ou oscillations ; la dernière partie sur radioactivité, défaut de masse, énergie de liaison ou énergie.
CORRECTION INTÉGRALE OBLIGATOIRE : corrige toutes les questions des quatre exercices, jamais seulement un exemple. Pose d'abord la relation littérale, puis isole la grandeur cherchée, et seulement ensuite effectue l'application numérique. Donne une unité à chaque résultat physique et respecte les chiffres significatifs imposés par les données. Dans un barème construit par toi, intègre l'évaluation des unités et des chiffres significatifs dans les points des exercices, sans ajouter de points au-delà du total de 20 ; avec un barème fourni, applique-le sans inventer de pénalité. Les schémas de montage sont titrés, orientés si nécessaire et légendés avec les symboles normalisés. Vérifie la cohérence entre relations, valeurs, unités, graphiques et réponses.`;

  if (/svt|science.*vie/.test(s)) return `${priority}
SVT — Pour un sujet complet : durée 3 h 30, coefficient 6 ou 8 selon l'épreuve, total 20 points.
Forme par défaut : Partie I ROC 10 points ; Partie II.1 QCM d'exploitation d'un document 3 points ; Partie II.2 raisonnement scientifique type 2B 7 points. Forme également admise par les annales : Partie I avec QCM 4 points et question courte de synthèse 6 points, puis Partie II.1 notée 3 ou 4 points et Partie II.2 notée 7 ou 6 points, pour un total exact de 20.
ROC : introduction avec définitions, problématique et annonce du plan ; axes titrés et connaissances exactes ; schéma-bilan fiable, titré et légendé ; conclusion qui répond à la problématique avec une ouverture courte et pertinente. Distingue les critères de forme et de contenu dans le corrigé.
Type 2B : pour chaque document, présenter sa nature et son intitulé, saisir les observations et valeurs sans les interpréter, puis interpréter en mobilisant explicitement une connaissance. Terminer par une synthèse globale qui relie les documents et répond directement au problème posé.
Le corrigé indique les notions attendues et le barème ligne par ligne, accepte les formulations scientifiquement équivalentes et vérifie que chaque sous-total et le total sur 20 sont exacts.`;
  return "";
}

/** Empêche d'enregistrer un Bac dont le corrigé annoncé est absent ou incomplet. */
export function bacContentProblem(content: string, subject?: string | null): string | null {
  if (!content.trim()) return "Le sujet est vide.";
  if (/vérifier la cohérence|\battendez\b/i.test(content)) return "Une note interne ou un brouillon de raisonnement doit être supprimé.";
  const headings = [...content.matchAll(/^#{1,6}\s+.*corrig[ée]e?.*$/gim)];
  const heading = headings.at(-1);
  if (!heading || heading.index === undefined) return "La section de corrigé intégral est absente.";
  const correction = content.slice(heading.index);
  if (/corrig[ée]e?\s+(abr[ée]g[ée]e?|partiel)/i.test(correction)) return "Le corrigé est abrégé ou partiel.";
  const s = (subject ?? "").toLowerCase();
  if (/physique|chimie|\bpc\b/.test(s) && /unités[^\n]*chiffres significatifs[^\n]*\(\s*\d+(?:[,.]\d+)?\s*pts?[^\n]*ensemble/i.test(correction)) {
    return "Le barème ajoute des points au-delà du total de 20.";
  }
  const required = /math|physique|chimie|\bpc\b/.test(s)
    ? ["Exercice 1", "Exercice 2", "Exercice 3", "Exercice 4"]
    : /svt|science.*vie/.test(s) ? ["Partie I", "Exercice 1", "Exercice 2"] : [];
  const missing = required.filter((label) => !new RegExp(label.replace(" ", "\\s+"), "i").test(correction));
  return missing.length ? `Le corrigé ne traite pas : ${missing.join(", ")}.` : null;
}
