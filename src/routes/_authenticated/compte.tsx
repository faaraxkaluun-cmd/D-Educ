import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOGIN_DOMAIN } from "@/lib/accounts";

export const Route = createFileRoute("/_authenticated/compte")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Mon compte — DjibEduc" },
      { name: "description", content: "Modifiez votre e-mail et votre mot de passe." },
      { property: "og:title", content: "Mon compte — DjibEduc" },
      { property: "og:description", content: "Modifiez votre e-mail et votre mot de passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function PasswordInput({ id, label, value, onChange, autoComplete }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} name={id} type={show ? "text" : "password"} autoComplete={autoComplete} required minLength={6} value={value} onChange={(e) => onChange(e.target.value)} className="pr-10" />
        <button type="button" aria-label={show ? "Masquer le mot de passe" : "Voir le mot de passe"} onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function AccountPage() {
  const navigate = useNavigate();
  const { user } = Route.useRouteContext();
  const email = user.email ?? "";
  const isSynthetic = email.endsWith(`@${LOGIN_DOMAIN}`);
  const username = isSynthetic ? email.split("@")[0] : "";

  const [newEmail, setNewEmail] = useState(email);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  async function changeEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail.includes("@")) { toast.error("Saisissez un e-mail valide."); return; }
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    setSavingEmail(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Un e-mail de confirmation a été envoyé à la nouvelle adresse.");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== pw2) { toast.error("Les deux mots de passe ne correspondent pas."); return; }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setSavingPw(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Mot de passe modifié.");
    setPw(""); setPw2("");
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader student={user.user_metadata?.["role"] === "eleve"} right={<button className="text-muted-foreground hover:text-foreground" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth", replace: true }); }}>Déconnexion</button>} />
      <main className="mx-auto max-w-md px-6 py-10 space-y-6">
        <h1 className="text-3xl font-bold text-foreground">Mon compte</h1>

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold text-foreground">Identifiant de connexion</h2>
          {isSynthetic ? (
            <p className="mt-2 text-sm text-muted-foreground">Votre identifiant est <span className="font-medium text-foreground">{username}</span>. Il ne peut pas être modifié ; demandez à votre enseignant en cas de besoin.</p>
          ) : (
            <form onSubmit={changeEmail} className="mt-3 space-y-3">
              <div>
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" name="username" type="email" autoComplete="username" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              </div>
              <Button type="submit" disabled={savingEmail}>{savingEmail ? "…" : "Modifier mon e-mail"}</Button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold text-foreground">Mot de passe</h2>
          <form onSubmit={changePassword} className="mt-3 space-y-3">
            <PasswordInput id="new-pw" label="Nouveau mot de passe" value={pw} onChange={setPw} autoComplete="new-password" />
            <PasswordInput id="new-pw2" label="Confirmer le mot de passe" value={pw2} onChange={setPw2} autoComplete="new-password" />
            <Button type="submit" disabled={savingPw}>{savingPw ? "…" : "Modifier mon mot de passe"}</Button>
          </form>
        </section>
      </main>
    </div>
  );
}
