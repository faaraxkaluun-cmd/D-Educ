import { describe, expect, it } from "vitest";
import { affectedQueries } from "@/lib/live-sync";

describe("targeted realtime refresh", () => {
  it("refreshes marks on correction changes without reloading resources", () => {
    const keys = affectedQueries(["submissions"]);
    expect(keys.has("class-copies")).toBe(true);
    expect(keys.has("my-copies")).toBe(true);
    expect(keys.has("my-resources")).toBe(false);
    expect(keys.has("resource")).toBe(false);
  });
  it("coalesces updates and refreshes progress readers", () => {
    const keys = affectedQueries(["progress", "progress", "resources"]);
    expect([...keys].filter((key) => key === "class")).toHaveLength(1);
    expect(keys.has("student-dashboard")).toBe(true);
    expect(keys.has("admin")).toBe(false);
  });
});