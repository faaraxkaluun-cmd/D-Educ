import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — DjibEduc" },
      { name: "description", content: "Définissez un nouveau mot de passe pour votre compte DjibEduc." },
      { property: "og:title", content: "Nouveau mot de passe — DjibEduc" },
      { property: "og:description", content: "Définissez un nouveau mot de passe pour votre compte DjibEduc." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setLoading(false);
    if (error) { toast.error("Lien expiré ou invalide. Redemandez un e-mail."); return; }
    toast.success("Mot de passe enregistré.");
    navigate({ to: "/enseignant" });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-md px-6 py-16">
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-foreground">Nouveau mot de passe</h1>
          <div><Label htmlFor="pw">Mot de passe (6 caractères min.)</Label><Input id="pw" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? "…" : "Enregistrer"}</Button>
        </form>
      </main>
    </div>
  );
}
