import { describe, expect, it } from "vitest";
import { chaptersFor, chaptersInText } from "@/lib/chapters";
import { curriculumFor } from "@/lib/curriculum";

const OFFICIAL_MATHS_9 = [
  "Calcul numérique",
  "Trigonométrie",
  "Calcul littéral",
  "Équation-inéquation",
  "Vecteurs et repérages",
  "Thalès",
  "PGCD",
  "Statistiques et Probabilités",
  "Fonctions affines",
  "Sphère et boule",
  "Angles inscrits et angles au centre",
  "Algorithme et programmation",
  "STIM (Science, technologie, ingénierie et mathématiques)",
];

describe("Programme officiel Maths 9e", () => {
  it("propose exactement les 13 chapitres du manuel CRIPEN 2023", () => {
    expect(chaptersFor("Mathématiques", "9e (BEF)")).toEqual(OFFICIAL_MATHS_9);
  });

  it("retire les anciens chapitres autonomes qui ne figurent pas dans le sommaire", () => {
    const chapters = chaptersFor("Maths", "9e");
    expect(chapters).not.toContain("Théorème de Pythagore");
    expect(chapters).not.toContain("Géométrie dans l'espace");
    expect(chapters).not.toContain("Systèmes d'équations");
  });

  it("fournit les objectifs officiels du chapitre demandé aux générateurs", () => {
    const instructions = curriculumFor("Mathématiques", "9e (BEF)", "Chapitre 7 : PGCD");
    expect(instructions).toContain("manuel CRIPEN Djibouti, édition 2023");
    expect(instructions).toContain("algorithmes des soustractions et d'Euclide");
    expect(instructions).toContain("Ch13 STIM");
    expect(instructions).toContain("traduire un algorithme Scratch en programme Python");
  });

  it("n'injecte pas le programme de 9e dans les autres niveaux", () => {
    expect(curriculumFor("Mathématiques", "Terminale S", "PGCD")).toBe("");
  });

  it("reconnaît aussi les chapitres PGCD et STIM dans la bibliothèque", () => {
    expect(chaptersInText("Mathématiques", "9e", "Exercices de PGCD avec l'algorithme d'Euclide")).toContain("PGCD");
    expect(chaptersInText("Mathématiques", "9e", "Projet STIM : science et ingénierie")).toContain("STIM (Science, technologie, ingénierie et mathématiques)");
  });
});
