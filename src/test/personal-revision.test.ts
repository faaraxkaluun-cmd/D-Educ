import { describe, expect, it } from "vitest";
import { personalRevisionSchema } from "@/lib/personal-revision";

describe("personal revision", () => {
  it.each(["cours", "fiche", "exercices", "qcm", "bac"])("allows independent %s without a class", (type) => {
    expect(personalRevisionSchema.safeParse({ type, subject: "SVT", level: "Terminale", text: "Génétique" }).success).toBe(true);
  });
  it("requires a topic", () => {
    expect(personalRevisionSchema.safeParse({ type: "qcm", subject: "SVT", level: "Terminale", text: " " }).success).toBe(false);
  });
});