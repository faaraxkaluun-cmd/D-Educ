import { beforeEach, describe, expect, it } from "vitest";
import { clearOffline, flushOffline, queueOfflineResult, readOffline, removeOfflineResource, saveOfflineResource } from "@/lib/offline";
import { refuseOfflineWorker } from "@/lib/pwa";
import type { Tables } from "@/integrations/supabase/types";

const resource = { id: "course-1", title: "Méiose", content: "Cours", questions: [], type: "cours", subject: "SVT", level: "Terminale", owner_id: "teacher", class_id: "class-1", answer_key: "Never persist" } as unknown as Tables<"resources">;
beforeEach(() => localStorage.clear());
describe("offline revisions", () => {
  it("isolates saved class resources by account and does not persist answer keys", () => {
    saveOfflineResource("student-1", resource);
    expect(readOffline("student-1")?.resources[0]?.title).toBe("Méiose");
    expect(readOffline("student-2")).toBeNull();
    expect(JSON.stringify(readOffline())).not.toContain("Never persist");
    saveOfflineResource("student-2", { ...resource, id: "course-2" });
    expect(readOffline("student-2")?.resources.map((r) => r.id)).toEqual(["course-2"]);
    clearOffline();
    expect(readOffline()).toBeNull();
  });
  it("keeps raw QCM answers until successful authorized synchronization, never a client score", async () => {
    saveOfflineResource("student-1", resource);
    queueOfflineResult("student-1", resource.id, [0, 2]);
    expect(readOffline()?.pending[0]?.answers).toEqual([0, 2]);
    expect(readOffline()?.pending[0]).not.toHaveProperty("score");
    await expect(flushOffline("student-1", async () => { throw new Error("offline"); })).rejects.toThrow("offline");
    expect(readOffline()?.pending).toHaveLength(1);
    const sent: number[][] = [];
    await flushOffline("student-1", async (item) => { sent.push(item.answers ?? []); });
    expect(sent).toEqual([[0, 2]]);
    expect(readOffline()?.pending).toHaveLength(0);
  });
  it("does not replay another student's results and deletes pending results with a resource", async () => {
    saveOfflineResource("student-1", resource);
    queueOfflineResult("student-1", resource.id);
    let sent = false;
    await flushOffline("student-2", async () => { sent = true; });
    expect(sent).toBe(false);
    removeOfflineResource(resource.id);
    expect(readOffline()?.pending).toHaveLength(0);
    expect(() => queueOfflineResult("student-1", resource.id)).toThrow();
  });
  it("expires device resources after 30 days", () => {
    saveOfflineResource("student-1", resource);
    const data = readOffline();
    if (!data?.resources[0]) throw new Error("Missing test resource");
    data.resources[0].savedAt = Date.now() - 31 * 86400000;
    localStorage.setItem("djibouti-ai-offline-v1", JSON.stringify(data));
    expect(readOffline()?.resources).toHaveLength(0);
  });
});
describe("PWA preview safety", () => {
  it.each(["id-preview--abc.lovable.app", "preview-v2--abc.gpt-eng.com", "project--abc-dev.lovable.app", "editor.lovableproject.com", "x.beta.lovable.dev", "lovableproject-dev.com"])("refuses %s", (host) => {
    expect(refuseOfflineWorker(true, host, false, "")).toBe(true);
  });
  it("allows published domains but refuses dev, iframes, delegated preview and kill switch", () => {
    expect(refuseOfflineWorker(true, "www.djiboutiai.app", false, "")).toBe(false);
    expect(refuseOfflineWorker(true, "preview-v2--shop.example.com", false, "")).toBe(false);
    expect(refuseOfflineWorker(false, "localhost", false, "")).toBe(true);
    expect(refuseOfflineWorker(true, "www.djiboutiai.app", true, "")).toBe(true);
    expect(refuseOfflineWorker(true, "www.djiboutiai.app", false, "?sw=off")).toBe(true);
    expect(refuseOfflineWorker(true, "delegated.example.com", false, "", "delegated.example.com")).toBe(true);
  });
});