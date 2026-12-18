import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireLibraryAccess } from "@/lib/library-access";

function client(data: boolean | null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc } as unknown as SupabaseClient<Database>;
}

describe("library authorization", () => {
  it("permits access confirmed by the protected database rule", async () => {
    await expect(requireLibraryAccess(client(true))).resolves.toBeUndefined();
  });
  it("rejects accounts without paid access before the tutor can run", async () => {
    await expect(requireLibraryAccess(client(false))).rejects.toThrow("abonnements payants actifs");
  });
  it("fails closed when verification fails", async () => {
    await expect(requireLibraryAccess(client(true, new Error("unavailable")))).rejects.toThrow();
    await expect(requireLibraryAccess(client(null))).rejects.toThrow();
  });
});