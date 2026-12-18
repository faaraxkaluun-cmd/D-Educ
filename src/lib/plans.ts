export const FREE_MONTHLY_LIMIT = 5;
export const PRO_PRICE_DJF = 500;
export const PRO_DAYS = 30;

export const FREE_CORRECTIONS = 2;
export const PRO_CORRECTIONS = 30;

export type PlanId = "enseignant" | "eleve" | "etablissement";
export const PLANS: Record<PlanId, { label: string; price: number; unit: string }> = {
  enseignant: { label: "Pro Enseignant", price: PRO_PRICE_DJF, unit: "FDJ / 30 jours" },
  eleve: { label: "Pro Élève", price: 250, unit: "FDJ / 30 jours" },
  etablissement: { label: "Établissement", price: 3000, unit: "FDJ / élève / an" },
};

export function planAmount(plan: string, seats?: number | null) {
  const p = PLANS[plan as PlanId] ?? PLANS.enseignant;
  return plan === "etablissement" ? p.price * Math.max(1, seats ?? 1) : p.price;
}

export function isPro(proUntil: string | null | undefined, now = new Date()) {
  return !!proUntil && new Date(proUntil) > now;
}

export function canGenerate(proUntil: string | null | undefined, usedThisMonth: number, now = new Date()) {
  return isPro(proUntil, now) || usedThisMonth < FREE_MONTHLY_LIMIT;
}

export function canCorrect(covered: boolean, usedThisMonth: number) {
  return usedThisMonth < (covered ? PRO_CORRECTIONS : FREE_CORRECTIONS);
}

export function extendPro(currentUntil: string | null | undefined, now = new Date()) {
  const base = isPro(currentUntil, now) ? new Date(currentUntil!) : now;
  return new Date(base.getTime() + PRO_DAYS * 86400000).toISOString();
}

export function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}
