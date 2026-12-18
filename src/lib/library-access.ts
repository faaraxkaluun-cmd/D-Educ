import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function requireLibraryAccess(client: SupabaseClient<Database>) {
  const { data, error } = await client.rpc("has_library_access");
  if (error || data !== true) {
    throw new Error("La bibliothèque est réservée aux abonnements payants actifs. L'essai gratuit ne donne pas accès à la bibliothèque.");
  }
}