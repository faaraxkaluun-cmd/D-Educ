import type { SupabaseClient } from "@supabase/supabase-js";

// Runs against the actual database with an authenticated browser client.
export async function verifyLibraryPaidRules(client: SupabaseClient) {
  const cases = [
    { name: "active paid subscription", until: "2026-12-01T00:00:00Z", trial: null, expected: true },
    { name: "free trial excluded", until: "2026-11-20T00:00:00Z", trial: "2026-11-20T00:00:00Z", expected: false },
    { name: "free account excluded", until: null, trial: null, expected: false },
    { name: "expired subscription excluded", until: "2026-11-14T00:00:00Z", trial: null, expected: false },
    { name: "paid extension during trial", until: "2026-12-01T00:00:00Z", trial: "2026-11-20T00:00:00Z", expected: true },
  ];
  for (const rule of cases) {
    const { data, error } = await client.rpc("library_subscription_is_paid", {
      _pro_until: rule.until,
      _trial_until: rule.trial,
      _at: "2026-11-14T00:00:00Z",
    });
    if (error || data !== rule.expected) throw new Error(`Library rule failed: ${rule.name}`);
  }
  return cases.length;
}