import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { affectedQueries, SYNC_TABLES } from "@/lib/live-sync";

/** Refreshes on-screen data whenever a visible row changes (RLS filters events per user). */
export function LiveSync() {
  const qc = useQueryClient();
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    let ch: ReturnType<typeof supabase.channel> | null = null;
    const pending = new Set<string>();
    const refresh = (table: string) => {
      pending.add(table);
      if (t) return;
      t = setTimeout(() => {
        t = undefined;
        const keys = affectedQueries(pending);
        pending.clear();
        void qc.invalidateQueries({ predicate: (query) => keys.has(String(query.queryKey[0])) });
      }, 400);
    };
    const stop = () => {
      clearTimeout(t);
      t = undefined;
      pending.clear();
      if (ch) void supabase.removeChannel(ch);
      ch = null;
    };
    const start = () => {
      if (ch) return;
      ch = supabase.channel("live-sync");
      for (const table of SYNC_TABLES) ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, () => refresh(table));
      ch.subscribe();
    };
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
        start();
      } else {
        stop();
        supabase.realtime.setAuth(null);
      }
    });
    return () => { stop(); sub.subscription.unsubscribe(); };
  }, [qc]);
  return null;
}
