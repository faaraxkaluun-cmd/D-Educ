import { describe, it, expect } from "vitest";
import {
  canAddMembers,
  canRemoveMember,
  countByRole,
  daysLeft,
  freeSeats,
  renewalAmount,
  schoolActive,
  seatPercent,
  usedSeats,
  type SchoolMemberRow,
  type SchoolRow,
} from "@/lib/school";

const now = new Date("2026-11-22T00:00:00Z");

const school = (over: Partial<SchoolRow> = {}): SchoolRow => ({
  school_id: "11111111-1111-1111-1111-111111111111",
  name: "Lycée de Djibouti-Ville",
  city: "Djibouti",
  seats: 200,
  active_until: "2027-06-30T00:00:00Z",
  member_role: "directeur",
  ...over,
});

const member = (role: string, i: number): SchoolMemberRow => ({
  user_id: `u${i}`,
  role,
  joined_at: "2026-09-01T00:00:00Z",
  email: `u${i}@comptes.djibouti-ai.app`,
  display_name: `Élève ${i}`,
});

const roster = (eleves: number, profs = 0, directeurs = 0): SchoolMemberRow[] => [
  ...Array.from({ length: eleves }, (_, i) => member("eleve", i)),
  ...Array.from({ length: profs }, (_, i) => member("enseignant", 1000 + i)),
  ...Array.from({ length: directeurs }, (_, i) => member("directeur", 2000 + i)),
];

describe("establishment seat rules", () => {
  it("only pupils and teachers occupy a paid seat", () => {
    expect(usedSeats(roster(185, 14, 1))).toBe(199);
    expect(freeSeats(school(), roster(185, 14, 1))).toBe(1);
  });

  it("the head teacher can add while places remain and is blocked at the quota", () => {
    expect(canAddMembers(school(), roster(199, 0, 1), 1)).toBe(true);
    expect(canAddMembers(school(), roster(200, 0, 1), 1)).toBe(false);
    expect(canAddMembers(school({ seats: 5 }), roster(3, 0, 1), 3)).toBe(false);
    expect(canAddMembers(school({ seats: 5 }), roster(3, 0, 1), 2)).toBe(true);
  });

  it("the gauge never exceeds the paid places", () => {
    expect(seatPercent(school(), roster(100, 0, 1))).toBe(50);
    expect(seatPercent(school({ seats: 10 }), roster(12, 0, 1))).toBe(100);
  });

  it("an expired establishment is no longer active", () => {
    expect(schoolActive("2027-06-30T00:00:00Z", now)).toBe(true);
    expect(schoolActive("2026-06-30T00:00:00Z", now)).toBe(false);
    expect(schoolActive(null, now)).toBe(false);
    expect(daysLeft("2026-11-24T00:00:00Z", now)).toBe(2);
    expect(daysLeft("2026-06-30T00:00:00Z", now)).toBe(0);
  });

  it("a head teacher cannot remove their own account nor another head teacher", () => {
    const me = "u0";
    expect(canRemoveMember(school(), member("eleve", 1), me)).toBe(true);
    expect(canRemoveMember(school(), member("enseignant", 2), me)).toBe(true);
    expect(canRemoveMember(school(), member("eleve", 0), me)).toBe(false);
    expect(canRemoveMember(school(), member("directeur", 3), me)).toBe(false);
  });

  it("a renewal is billed per pupil per year", () => {
    expect(renewalAmount(40)).toBe(120000);
    expect(renewalAmount(0)).toBe(3000);
  });

  it("counts members by role", () => {
    expect(countByRole(roster(185, 14, 1))).toEqual({ eleve: 185, enseignant: 14, directeur: 1 });
  });
});
