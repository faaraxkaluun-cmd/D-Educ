import type { Tables } from "@/integrations/supabase/types";

export type SavedResource = Pick<Tables<"resources">, "id" | "title" | "content" | "questions" | "type" | "subject" | "level"> & { savedAt: number };
export type PendingResult = { id: string; resourceId: string; answers?: number[] };
type OfflineData = { userId: string; resources: SavedResource[]; pending: PendingResult[] };
const KEY = "djibouti-ai-offline-v1";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export function readOffline(userId?: string): OfflineData | null {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null") as OfflineData | null;
    if (!data || (userId && data.userId !== userId)) return null;
    data.resources = data.resources.filter((r) => r.savedAt > Date.now() - MAX_AGE);
    data.pending = data.pending.filter((p) => data.resources.some((r) => r.id === p.resourceId));
    return data;
  } catch { return null; }
}
function write(data: OfflineData) {
  localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("offline-data"));
}
export function clearOffline() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("offline-data"));
}
export function saveOfflineResource(userId: string, resource: Tables<"resources">) {
  const data = readOffline(userId) ?? { userId, resources: [], pending: [] };
  const { id, title, content, questions, type, subject, level } = resource;
  const saved = { id, title, content, questions, type, subject, level, savedAt: Date.now() };
  data.resources = [saved, ...data.resources.filter((r) => r.id !== id)].slice(0, 30);
  write(data);
}
export function removeOfflineResource(id: string) {
  const data = readOffline();
  if (!data) return;
  data.resources = data.resources.filter((r) => r.id !== id);
  data.pending = data.pending.filter((r) => r.resourceId !== id);
  write(data);
}
export function queueOfflineResult(userId: string, resourceId: string, answers?: number[]) {
  const data = readOffline(userId);
  if (!data?.resources.some((r) => r.id === resourceId)) throw new Error("Ouvrez cette ressource avec Internet avant de continuer hors ligne.");
  data.pending = [...data.pending.filter((p) => p.resourceId !== resourceId), { id: crypto.randomUUID(), resourceId, ...(answers ? { answers } : {}) }];
  write(data);
}
export async function flushOffline(userId: string, send: (item: PendingResult) => Promise<void>) {
  for (const item of readOffline(userId)?.pending ?? []) {
    if (readOffline()?.userId !== userId) return;
    await send(item);
    const current = readOffline(userId);
    if (!current) return;
    current.pending = current.pending.filter((p) => p.id !== item.id);
    write(current);
  }
}