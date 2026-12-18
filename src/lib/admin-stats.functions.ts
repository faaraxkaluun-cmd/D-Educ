import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Counts teachers, class students and independent candidates (admin only). */
export const adminAudience = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Action non autorisée.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: members }, { data: schoolMembers }] = await Promise.all([
      supabaseAdmin.from("class_members").select("student_id"),
      supabaseAdmin.from("school_members").select("user_id,role"),
    ]);
    const inClass = new Set([...(members ?? []).map((m) => m.student_id), ...(schoolMembers ?? []).filter((m) => m.role === "eleve").map((m) => m.user_id)]);
    let enseignants = 0, eleves = 0, candidats = 0;
    for (let page = 1; page < 50; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error(error.message);
      for (const u of data.users) {
        if (u.user_metadata?.["role"] !== "eleve") enseignants++;
        else if (inClass.has(u.id)) eleves++;
        else candidats++;
      }
      if (data.users.length < 1000) break;
    }
    return { enseignants, eleves, candidats };
  });
