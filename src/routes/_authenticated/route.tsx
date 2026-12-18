import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async ({ context }) => {
    // The local session prevents a stale cached identity after logout/account change.
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      context.queryClient.clear();
      throw redirect({ to: "/auth" });
    }
    // Keep server verification, but avoid a network round-trip on every tab change.
    const user = await context.queryClient.ensureQueryData({
      queryKey: ["verified-user", session.user.id],
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      queryFn: async () => {
        const { data, error } = await supabase.auth.getUser();
        return error ? null : data.user;
      },
    });
    if (!user) {
      context.queryClient.clear();
      throw redirect({ to: "/auth" });
    }
    return { user };
  },
  component: () => <Outlet />,
});
