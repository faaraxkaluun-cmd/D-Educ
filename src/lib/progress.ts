import { supabase } from "@/integrations/supabase/client";

// Column grants intentionally forbid updating resource_id/student_id and all marks.
export async function markCompleted(userId: string, resourceId: string) {
  const { error: insertError } = await supabase.from("progress").insert({ resource_id: resourceId, student_id: userId, completed: true, updated_at: new Date().toISOString() });
  if (!insertError) return;
  if (insertError.code !== "23505") throw insertError;
  const { error } = await supabase.from("progress").update({ completed: true, updated_at: new Date().toISOString() }).eq("resource_id", resourceId).eq("student_id", userId);
  if (error) throw error;
}