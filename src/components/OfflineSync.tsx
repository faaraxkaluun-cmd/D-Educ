import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { submitQuiz } from "@/lib/tutor.functions";
import { clearOffline, flushOffline, readOffline } from "@/lib/offline";
import { initializeOfflineWorker } from "@/lib/pwa";
import { markCompleted } from "@/lib/progress";

export function OfflineSync() {
  const submit = useServerFn(submitQuiz);
  const qc = useQueryClient();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    let running = false;
    let alive = true;
    const refresh = () => { if (alive) { setOnline(navigator.onLine); setPending(readOffline()?.pending.length ?? 0); } };
    const sync = async () => {
      refresh();
      if (!navigator.onLine || running || !readOffline()?.pending.length) return;
      running = true;
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) return;
        const userId = data.user.id;
        if (readOffline()?.userId !== userId) { clearOffline(); return; }
        await flushOffline(userId, async (item) => {
          const { data: session } = await supabase.auth.getSession();
          if (session.session?.user.id !== userId) throw new Error("Compte modifié.");
          if (item.answers) await submit({ data: { resourceId: item.resourceId, answers: item.answers } });
          else await markCompleted(userId, item.resourceId);
        });
        void qc.invalidateQueries({ predicate: (q) => ["resource", "student-dashboard", "class"].includes(String(q.queryKey[0])) });
      } catch { /* Keep pending answers for the next reconnection; never invent a saved score. */ }
      finally { running = false; refresh(); }
    };
    // Let the visible page and its data load before registering the offline shell.
    const workerTimer = window.setTimeout(() => {
      void initializeOfflineWorker().catch(() => {});
    }, 1500);
    void sync();
    const changed = () => { void sync(); };
    const { data: auth } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session && readOffline() && readOffline()?.userId !== session.user.id)) clearOffline();
      if (event === "SIGNED_IN") setTimeout(changed, 0);
    });
    window.addEventListener("online", changed);
    window.addEventListener("offline", refresh);
    window.addEventListener("offline-data", changed);
    const timer = setInterval(changed, 30000);
    return () => { alive = false; clearTimeout(workerTimer); clearInterval(timer); auth.subscription.unsubscribe(); window.removeEventListener("online", changed); window.removeEventListener("offline", refresh); window.removeEventListener("offline-data", changed); };
  }, [submit, qc]);
  if (online && !pending) return null;
  return <div role="status" className="border-b border-border bg-accent px-4 py-2 text-center text-sm text-foreground">{online ? `${pending} résultat(s) en attente de synchronisation` : "Hors ligne — l’IA, les vidéos et les corrections nécessitent Internet."} <Link to="/hors-ligne" className="font-semibold text-primary underline">Mes révisions</Link></div>;
}