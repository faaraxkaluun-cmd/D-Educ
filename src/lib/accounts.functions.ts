import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LOGIN_DOMAIN, slugName } from "./accounts";

const CreateInput = z.object({
  role: z.enum(["eleve", "enseignant", "directeur"]),
  names: z.array(z.string().trim().min(1).max(80)).min(1).max(200),
  classId: z.string().uuid().optional(),
  schoolId: z.string().uuid().optional(),
});

function password() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const a = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(a, (b) => chars[b % chars.length]).join("");
}

export const createAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CreateInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    let teacherOk = false;
    if (data.classId) {
      const { data: c } = await context.supabase.from("classes").select("id").eq("id", data.classId).eq("teacher_id", context.userId).maybeSingle();
      teacherOk = !!c;
    }
    // A head teacher may create pupils/teachers for their own school, inside the paid places.
    let directorOk = false;
    if (data.schoolId && data.role !== "directeur") {
      const { data: isDir } = await context.supabase.rpc("is_school_director", { _user: context.userId, _school: data.schoolId });
      if (isDir) {
        const { data: sc } = await context.supabase.from("schools").select("seats").eq("id", data.schoolId).maybeSingle();
        const { data: roster } = await context.supabase.rpc("school_roster", { _school: data.schoolId });
        const used = (roster ?? []).filter((m: { role: string }) => m.role !== "directeur").length;
        const free = Math.max(0, (sc?.seats ?? 0) - used);
        if (data.names.length > free) throw new Error(`Il reste ${free} place(s) payée(s) libre(s) dans votre établissement.`);
        directorOk = true;
      }
    }
    if (!isAdmin && !(teacherOk && data.role === "eleve" && !data.schoolId) && !directorOk) throw new Error("Action non autorisée.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const out: { name: string; username: string; password: string; error?: string }[] = [];
    for (const name of data.names) {
      const pw = password();
      let username = "";
      let error: string | undefined;
      for (let i = 0; i < 5; i++) {
        username = `${slugName(name)}${Math.floor(100 + Math.random() * 900)}`;
        const r = await supabaseAdmin.auth.admin.createUser({
          email: `${username}@${LOGIN_DOMAIN}`, password: pw, email_confirm: true,
          user_metadata: { full_name: name, role: data.role, username },
        });
        error = r.error?.message;
        if (!r.error && r.data.user) {
          const uid = r.data.user.id;
          if (data.classId) await supabaseAdmin.from("class_members").insert({ class_id: data.classId, student_id: uid, display_name: name });
          if (data.schoolId) await supabaseAdmin.from("school_members").insert({ school_id: data.schoolId, user_id: uid, role: data.role });
          break;
        }
        if (!/already/i.test(error ?? "")) break;
      }
      out.push(error ? { name, username: "", password: "", error } : { name, username, password: pw });
    }
    return out;
  });

export const resetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid(), classId: z.string().uuid().optional(), schoolId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    let ok = !!isAdmin;
    if (!ok && data.classId) {
      const { data: m } = await context.supabase.from("class_members").select("student_id").eq("class_id", data.classId).eq("student_id", data.userId).maybeSingle();
      const { data: c } = await context.supabase.from("classes").select("id").eq("id", data.classId).eq("teacher_id", context.userId).maybeSingle();
      ok = !!m && !!c;
    }
    // A head teacher may reset the password of any member of their own school.
    if (!ok && data.schoolId) {
      const { data: isDir } = await context.supabase.rpc("is_school_director", { _user: context.userId, _school: data.schoolId });
      if (isDir) {
        const { data: roster } = await context.supabase.rpc("school_roster", { _school: data.schoolId });
        ok = (roster ?? []).some((m: { user_id: string }) => m.user_id === data.userId);
      }
    }
    if (!ok) throw new Error("Action non autorisée.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (!u.user?.email?.endsWith(`@${LOGIN_DOMAIN}`)) throw new Error("Ce compte utilise son propre e-mail : l'élève doit réinitialiser lui-même.");
    const pw = password();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: pw });
    if (error) throw new Error(error.message);
    return { username: u.user.email.split("@")[0] ?? "", password: pw };
  });

export const extractNames = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ imageDataUrl: z.string().max(14_000_000) }).parse(d))
  .handler(async ({ data }) => {
    const { aiTarget, aiFetch } = await import("./ai-target");
    const t = aiTarget("google/gemini-3-flash-preview");
    const res = await aiFetch(t, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: [
          { type: "text", text: 'Cette image est une liste d\'élèves (imprimée ou manuscrite). Extrais chaque nom complet d\'élève, dans l\'ordre. Réponds en JSON : {"names":["Prénom Nom", ...]}. Ignore titres, numéros et en-têtes.' },
          { type: "image_url", image_url: { url: data.imageDataUrl } },
        ] }],
      }),
    });
    if (res.status === 429) throw new Error("Trop de demandes, réessayez dans un instant.");
    if (res.status === 402) throw new Error("Crédits IA épuisés.");
    if (!res.ok) throw new Error("Lecture de la photo impossible.");
    const j = await res.json();
    try {
      const names = JSON.parse(j.choices[0].message.content).names;
      return (Array.isArray(names) ? names : []).map(String).map((s: string) => s.trim()).filter(Boolean).slice(0, 200) as string[];
    } catch { throw new Error("Aucun nom reconnu sur la photo."); }
  });
