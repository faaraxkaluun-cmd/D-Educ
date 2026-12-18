import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SchoolMemberRow, SchoolRow } from "./school";

type MemberRow = SchoolMemberRow & { joined_at: string };

/** True when the signed-in user heads at least one establishment. Drives the header link. */
export const getSchoolAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("is_school_director_any");
    if (error) throw new Error("Impossible de vérifier votre accès. Réessayez.");
    return data === true;
  });

/** School, head-teacher schools and roster. Null when the user is not a head teacher. */
export const getSchoolDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ schoolId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("my_schools");
    if (error) throw new Error("Impossible de charger votre établissement. Réessayez.");
    const mine = (rows ?? []) as SchoolRow[];
    const headed = mine.filter((s) => s.member_role === "directeur");
    if (headed.length === 0) return null;
    const school = headed.find((s) => s.school_id === data.schoolId) ?? headed[0];
    if (!school) return null;
    const { data: roster, error: rosterError } = await context.supabase.rpc("school_roster", {
      _school: school.school_id,
    });
    if (rosterError) throw new Error("Impossible de charger la liste des membres. Réessayez.");
    return { school, schools: headed, members: (roster ?? []) as MemberRow[] };
  });

export const addSchoolMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        schoolId: z.string().uuid(),
        email: z.string().trim().email().max(200),
        role: z.enum(["eleve", "enseignant"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("director_add_member", {
      _school: data.schoolId,
      _email: data.email,
      _role: data.role,
    });
    if (error) throw new Error(error.message);
    return true;
  });

export const removeSchoolMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ schoolId: z.string().uuid(), userId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("director_remove_member", {
      _school: data.schoolId,
      _user: data.userId,
    });
    if (error) throw new Error(error.message);
    return true;
  });

/** Sends a renewal / extra-places request to the DjibEduc team for validation. */
export const requestSchoolRenewal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        schoolId: z.string().uuid(),
        seats: z.number().int().min(1).max(5000),
        method: z.enum(["waafi", "d-money"]),
        phone: z.string().trim().min(6).max(30),
        reference: z.string().trim().max(60).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: isDirector, error: checkError } = await context.supabase.rpc("is_school_director", {
      _user: context.userId,
      _school: data.schoolId,
    });
    if (checkError) throw new Error("Impossible de vérifier votre accès. Réessayez.");
    if (!isDirector) throw new Error("Action non autorisée.");

    const { data: school, error: schoolError } = await context.supabase
      .from("schools")
      .select("name")
      .eq("id", data.schoolId)
      .maybeSingle();
    if (schoolError || !school) throw new Error("Établissement introuvable.");

    const email = typeof context.claims?.["email"] === "string" ? context.claims["email"] : null;
    const { error } = await context.supabase.from("payment_requests").insert({
      user_id: context.userId,
      email,
      method: data.method,
      phone: data.phone,
      reference: data.reference ?? null,
      status: "pending",
      plan: "etablissement",
      school_name: school.name,
      seats: data.seats,
    });
    if (error) throw new Error(error.message);
    return true;
  });
