// Chapter menus for revision pickers. SVT/PC/Maths 9e follow CRIPEN documents exactly.
export const REVISION_SUBJECTS = ["SVT", "Mathématiques", "Physique-Chimie"];
export const REVISION_LEVELS = ["6e", "7e", "8e", "9e (BEF)", "Seconde", "Première", "Terminale S", "Terminale L", "Terminale SG"];

const SVT_9 = ["Les risques infectieux", "Les défenses immunitaires de l'organisme", "Les autres moyens de soins et de prévention", "La communication nerveuse et hormonale", "Les caractères et leur support", "Gènes et information génétique", "Transmission et maintien de l'information génétique", "Réchauffement climatique", "Empreinte écologique et biocapacité"];
const SVT_TS = ["L'eau, ressource géologique", "Disparition des reliefs et sédimentation", "Climats passés", "Climat actuel et futur", "Stabilité et diversité du génome", "Autres mécanismes de diversification", "Évolution de la biodiversité", "Évolution de l'Homme", "Du sexe génétique au sexe phénotypique", "Régulation de la reproduction chez l'homme", "Régulation de la reproduction chez la femme", "Sexualité et procréation", "Réaction inflammatoire", "Immunité adaptative", "Phénotype immunitaire"];
const PC_9 = ["Tension continue et tension alternative", "Production d'énergie et énergie électrique", "Tension du secteur", "Combustion des matériaux", "L'air et ses propriétés", "Corrosion des métaux", "Action des solutions acides et basiques sur les métaux", "Actions mécaniques et forces", "Poids et masse", "Équilibre d'un objet soumis à deux forces", "Poussée d'Archimède"];
const PC_TS = ["Physique 1 · Chute verticale d'un solide", "Physique 2 · Mouvements des projectiles dans un champ de pesanteur uniforme", "Physique 3 · Mouvements des satellites et des planètes", "Physique 4 · Principe de repérage par GPS", "Physique 5 · Oscillateurs mécaniques", "Physique 6 · Ondes mécaniques", "Physique 7 · Sons et ultrasons", "Physique 8 · Ondes électromagnétiques", "Physique 9 · Champ électrique et champ magnétique", "Physique 10 · Dipôle RC", "Physique 11 · Dipôle RL et RLC", "Physique 12 · Chaîne de transmission d'informations", "Physique 13 · Signal analogique et signal numérique", "Physique 14 · Images numériques et stockage optique", "Chimie 1 · Pollution de l'air", "Chimie 2 · Pollution de l'eau", "Chimie 3 · Traitement des eaux et production d'eau potable", "Chimie 4 · Ressources minérales, organiques et énergétiques des océans", "Chimie 5 · Cinétique chimique", "Chimie 6 · Catalyse", "Chimie 7 · Équilibre chimique", "Chimie 8 · Constante d'acidité", "Chimie 9 · Estérification ; hydrolyse d'un ester", "Chimie 10 · Rendement de l'estérification et de l'hydrolyse", "Chimie 11 · Spectres UV-visible et infrarouge", "Chimie 12 · Spectres RMN et analyse spectrale", "Chimie 13 · Contrôler la qualité par dosages chimiques", "Chimie 14 · Contrôler la qualité par des méthodes physiques"];
const M_9 = ["Calcul numérique", "Trigonométrie", "Calcul littéral", "Équation-inéquation", "Vecteurs et repérages", "Thalès", "PGCD", "Statistiques et Probabilités", "Fonctions affines", "Sphère et boule", "Angles inscrits et angles au centre", "Algorithme et programmation", "STIM (Science, technologie, ingénierie et mathématiques)"];
const M_TS = ["Limites et continuité", "Dérivation et étude de fonctions", "Fonction logarithme népérien", "Fonction exponentielle", "Primitives et intégrales", "Suites numériques et récurrence", "Nombres complexes", "Géométrie dans l'espace", "Probabilités", "Algorithmique"];

export function chaptersFor(subject: string, level: string): string[] {
  const s = subject.toLowerCase(); const l = level.toLowerCase();
  const nine = /9|bef/.test(l); const ts = /terminale s\b|^terminale s$/.test(l);
  if (/svt/.test(s)) return nine ? SVT_9 : ts ? SVT_TS : [];
  if (/physique/.test(s)) return nine ? PC_9 : ts ? PC_TS : [];
  if (/math/.test(s)) return nine ? M_9 : ts ? M_TS : [];
  return [];
}

// Competency index: matches a document's title/description against official chapters.
const STOP = new Set(["leur", "dans", "avec", "des", "les", "une", "sur", "autres", "moyens", "fonction", "fonctions", "action", "actions", "objet", "soumis", "deux", "calcul"]);
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function chaptersInText(subject: string, level: string, text: string): string[] {
  const t = norm(text);
  return chaptersFor(subject, level).filter((c) => {
    const title = norm(c);
    const shortTitle = (title.split("(")[0] ?? title).trim();
    return (shortTitle.length >= 4 && shortTitle.length <= 20 && t.includes(shortTitle))
      || title.split(/[^a-z]+/).some((w) => w.length > 4 && !STOP.has(w) && t.includes(w));
  });
}
