import { z } from "zod";

export const personalRevisionSchema = z.object({
  type: z.enum(["cours", "fiche", "exercices", "qcm", "bac", "devoir"]),
  subject: z.string().trim().min(1).max(100),
  level: z.string().trim().min(1).max(100),
  text: z.string().trim().min(1).max(30000),
});