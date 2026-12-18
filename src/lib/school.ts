import { planAmount } from "./plans";

/** A school member row as returned by the roster (roles are free text in the database). */
export type SchoolMemberRow = {
  user_id: string;
  role: string;
  joined_at: string;
  email: string;
  display_name: string;
};

export type SchoolRow = {
  school_id: string;
  name: string;
  city: string | null;
  seats: number;
  active_until: string | null;
  member_role: string;
};

export const ROLE_LABEL: Record<string, string> = {
  eleve: "Élève",
  enseignant: "Enseignant",
  directeur: "Directeur",
};

/** Only pupils and teachers consume a paid seat; the head teacher's own account is free. */
export function usedSeats(members: Pick<SchoolMemberRow, "role">[]) {
  return members.filter((m) => m.role !== "directeur").length;
}

export function freeSeats(school: Pick<SchoolRow, "seats">, members: Pick<SchoolMemberRow, "role">[]) {
  return Math.max(0, school.seats - usedSeats(members));
}

/** The head teacher may only add pupils and teachers, and never beyond the paid places. */
export function canAddMembers(school: Pick<SchoolRow, "seats">, members: Pick<SchoolMemberRow, "role">[], count = 1) {
  return count > 0 && count <= freeSeats(school, members);
}

export function seatPercent(school: Pick<SchoolRow, "seats">, members: Pick<SchoolMemberRow, "role">[]) {
  if (school.seats <= 0) return 100;
  return Math.min(100, Math.round((usedSeats(members) / school.seats) * 100));
}

export function schoolActive(active_until: string | null | undefined, now = new Date()) {
  return !!active_until && new Date(active_until) > now;
}

export function daysLeft(active_until: string | null | undefined, now = new Date()) {
  if (!active_until) return 0;
  return Math.max(0, Math.ceil((new Date(active_until).getTime() - now.getTime()) / 86_400_000));
}

/** Renewal is billed per pupil per year, exactly like the establishment plan. */
export function renewalAmount(seats: number) {
  return planAmount("etablissement", Math.max(1, seats));
}

/** A head teacher can never remove their own account nor another head teacher. */
export function canRemoveMember(school: SchoolRow, target: Pick<SchoolMemberRow, "user_id" | "role">, me: string) {
  if (target.user_id === me) return false;
  if (target.role === "directeur") return false;
  return school.member_role === "directeur";
}

export function countByRole(members: Pick<SchoolMemberRow, "role">[]) {
  return {
    eleve: members.filter((m) => m.role === "eleve").length,
    enseignant: members.filter((m) => m.role === "enseignant").length,
    directeur: members.filter((m) => m.role === "directeur").length,
  };
}
