import { describe, expect, it } from "vitest";
import { Packer } from "docx";
import { extractRawText } from "mammoth";
import { createLessonPlanDocument } from "@/lib/lesson-plan-docx";

describe("lesson plan Word download", () => {
  it("preserves sequence information and missing values in an editable Word document", async () => {
    const document = createLessonPlanDocument("# FICHE PÉDAGOGIQUE\nÉtablissement : —\nClasse : 5e année\n| Phase | Activités |\n| --- | --- |\n| Recherche | Observer **trois graines**<br>Comparer |\n- Durée : —");
    const buffer = await Packer.toBuffer(document);
    const { value } = await extractRawText({ buffer });
    expect(value).toContain("Établissement : —");
    expect(value).toContain("Classe : 5e année");
    expect(value).toContain("trois graines");
    expect(value).toContain("Comparer");
    expect(value).toContain("Durée : —");
  });
  it("exports a sequence-only fiche without adding an introduction or invented fields", async () => {
    const buffer = await Packer.toBuffer(createLessonPlanDocument("Objectif : reconnaître les voyelles."));
    const { value } = await extractRawText({ buffer });
    expect(value.trim()).toBe("Objectif : reconnaître les voyelles.");
  });
});