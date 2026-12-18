import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Usage = { lastSeen: string | null; role: string; resources: number; exercises: number; copies: number };

/** Per-user activity counts (admin only). */
export const adminUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Action non autorisée.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [r, p, s] = await Promise.all([
      supabaseAdmin.from("resources").select("owner_id").limit(50000),
      supabaseAdmin.from("progress").select("student_id").eq("completed", true).limit(50000),
      supabaseAdmin.from("submissions").select("student_id").limit(50000),
    ]);
    const out: Record<string, Usage> = {};
    const get = (id: string) => (out[id] ??= { lastSeen: null, role: "", resources: 0, exercises: 0, copies: 0 });
    for (let page = 1; page < 50; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error(error.message);
      for (const u of data.users) {
        const x = get(u.id);
        x.lastSeen = u.last_sign_in_at ?? null;
        x.role = u.user_metadata?.["role"] === "eleve" ? "Élève" : "Enseignant";
      }
      if (data.users.length < 1000) break;
    }
    for (const x of r.data ?? []) get(x.owner_id).resources++;
    for (const x of p.data ?? []) get(x.student_id).exercises++;
    for (const x of s.data ?? []) get(x.student_id).copies++;
    return out;
  });
