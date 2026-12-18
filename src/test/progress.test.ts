import { describe, expect, it, vi } from "vitest";
const insert = vi.fn();
const update = vi.fn();
const eq = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert, update }) } }));
import { markCompleted } from "@/lib/progress";
describe("completion without modifying protected marks", () => {
  it("updates only completion fields when progress already exists", async () => {
    insert.mockResolvedValue({ error: { code: "23505" } });
    update.mockReturnValue({ eq });
    eq.mockReturnValueOnce({ eq }).mockResolvedValueOnce({ error: null });
    await markCompleted("student", "resource");
    expect(Object.keys(update.mock.calls[0]?.[0] ?? {}).sort()).toEqual(["completed", "updated_at"]);
    expect(eq).toHaveBeenNthCalledWith(1, "resource_id", "resource");
    expect(eq).toHaveBeenNthCalledWith(2, "student_id", "student");
  });
});