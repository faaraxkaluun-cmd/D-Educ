// Public demo (no account): limits shared by the client and the server.
export const DEMO_MAX_PER_HOUR = 3;
export const DEMO_TOPIC_MAX = 200;
export const DEMO_TYPES = {
  fiche: "Fiche de révision",
  qcm: "QCM (5 questions)",
  bac: "Sujet type Bac /20",
} as const;
export type DemoType = keyof typeof DEMO_TYPES;

export const DEMO_EXAMPLES = [
  "SVT Terminale : la génétique et l'hérédité",
  "Physique 1ère : l'énergie cinétique",
  "Français 3ème : le texte argumentatif",
];

// Sliding one-hour window; returns true when the call is allowed.
export function allowDemo(history: number[], now: number): boolean {
  const recent = history.filter((t) => now - t < 3600_000);
  return recent.length < DEMO_MAX_PER_HOUR;
}
