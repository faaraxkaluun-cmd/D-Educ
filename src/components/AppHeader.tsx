import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

function useIsAdmin() {
  const { data } = useQuery({
    queryKey: ["is-admin"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      // Local session avoids an extra auth request; the protected RPC still decides admin access.
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return false;
      const { data: ok } = await supabase.rpc("has_role", { _user_id: s.session.user.id, _role: "admin" });
      return !!ok;
    },
  });
  return !!data;
}

function useIsHeadTeacher() {
  const { data } = useQuery({
    queryKey: ["is-head-teacher"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return false;
      const { data: ok } = await supabase.rpc("is_school_director_any");
      return !!ok;
    },
  });
  return !!data;
}

export function AppHeader({ right, student = false }: { right?: ReactNode; student?: boolean }) {
  const isAdmin = useIsAdmin();
  const isHeadTeacher = useIsHeadTeacher();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-icon-green shadow-md">
            <GraduationCap className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold text-foreground">DjibEduc</span>
        </Link>
        <nav className="flex flex-wrap items-center justify-end gap-3 text-sm font-medium">
          {!student && <Link to="/enseignant" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Enseignant</Link>}
          <Link to="/eleve" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Élève</Link>
          <Link to="/bibliotheque" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Bibliothèque</Link>
          <Link to="/tarifs" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Tarifs</Link>
          <Link to="/compte" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Compte</Link>
          {isHeadTeacher && !right && <Link to="/etablissement" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Établissement</Link>}
          {isAdmin && !right && <Link to="/admin" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-primary" }}>Admin</Link>}
          {right}
        </nav>
      </div>
    </header>
  );
}

export const TYPE_LABELS: Record<string, string> = {
  cours: "Cours",
  activite: "Activité",
  qcm: "QCM",
  exercices: "Exercices",
  fiche: "Fiche de révision",
  bac: "Sujet type Bac",
  devoir: "Correction de devoir",
};
