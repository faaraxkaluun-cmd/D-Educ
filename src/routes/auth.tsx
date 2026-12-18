import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { loginEmail } from "@/lib/accounts";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { candidate?: boolean } => ({ candidate: search["candidate"] === true || search["candidate"] === "true" }),
  head: () => ({
    meta: [
      { title: "Connexion — DjibEduc" },
      { name: "description", content: "Connexion enseignants, élèves et établissements à DjibEduc, sur tout appareil." },
      { property: "og:title", content: "Connexion — DjibEduc" },
      { property: "og:description", content: "Connexion enseignants, élèves et établissements à DjibEduc, sur tout appareil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { candidate } = Route.useSearch();
  const [accountType, setAccountType] = useState(candidate ? "eleve" : "enseignant");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  useEffect(() => { if (candidate) setAccountType("eleve"); }, [candidate]);

  // Already signed in on this device: skip the login form.
  useEffect(() => {
    setEmail(localStorage.getItem("djai-last-login") ?? "");
    const go = async (u: { user_metadata?: Record<string, unknown> } | null | undefined) => {
      if (!u) return;
      let role = u.user_metadata?.["role"];
      // Candidat libre arrivé par Google : compte neuf sans catégorie → espace élève (jamais pour un compte existant).
      if (!role && localStorage.getItem("djai-google-candidate") === "1") {
        const { error } = await supabase.auth.updateUser({ data: { role: "eleve" } });
        if (!error) role = "eleve";
      }
      localStorage.removeItem("djai-google-candidate");
      navigate({ to: role === "eleve" ? "/eleve" : "/enseignant" });
    };
    supabase.auth.getUser().then(({ data }) => go(data.user));
    // Email confirmation link lands here: open the account as soon as the session arrives.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN") go(session?.user);
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/auth`, data: { role: accountType === "eleve" ? "eleve" : "enseignant" } },
        });
        if (error) throw error;
        if (!data.session) { toast.success("Vérifiez votre e-mail pour confirmer le compte."); return; }
        localStorage.setItem("djai-last-login", email.trim());
        if (accountType === "eleve") { navigate({ to: "/eleve" }); return; }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail(email), password });
        if (error) throw new Error("Identifiant ou mot de passe incorrect.");
        localStorage.setItem("djai-last-login", email.trim());
        if (data.user?.user_metadata?.["role"] === "eleve") { navigate({ to: "/eleve" }); return; }
      }
      navigate({ to: "/enseignant" });
    } catch (err: any) {
      toast.error(err.message ?? "Erreur");
    } finally { setLoading(false); }
  }

  async function google() {
    if (candidate) localStorage.setItem("djai-google-candidate", "1"); else localStorage.removeItem("djai-google-candidate");
    // Sur le site publié : identifiants Google propres à DjibEduc. Dans l'aperçu (iframe) : module géré.
    const inIframe = window.self !== window.top;
    if (!inIframe) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth" },
      });
      if (error) toast.error("Connexion Google impossible");
      return;
    }
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { toast.error("Connexion Google impossible"); return; }
    if (r.redirected) return;
    const { data } = await supabase.auth.getUser();
    let role = data.user?.user_metadata?.["role"];
    if (!role && candidate) { const { error } = await supabase.auth.updateUser({ data: { role: "eleve" } }); if (!error) role = "eleve"; }
    localStorage.removeItem("djai-google-candidate");
    navigate({ to: role === "eleve" ? "/eleve" : "/enseignant" });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-md px-6 py-16">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-foreground">{mode === "in" ? (candidate ? "Connexion candidat libre" : "Connexion") : accountType === "eleve" ? "Créer un compte élève / candidat libre" : "Créer un compte enseignant"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{candidate || accountType === "eleve" && mode === "up" ? "Candidats libres : entrez en 1 clic avec Google, ou créez votre compte avec votre e-mail, sans professeur." : "Élèves : utilisez l'identifiant et le mot de passe remis par votre enseignant."}</p>
          {<><Button disabled={!ready} variant="outline" className="mt-6 w-full gap-[10px] border-[#747775] bg-white text-[#1F1F1F] hover:bg-white/90" onClick={google}><svg aria-hidden="true" className="h-[18px] w-[18px]" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continuer avec Google</Button><div className="my-5 text-center text-xs text-muted-foreground">ou</div></>}
          <form method="post" onSubmit={submit} className="mt-5 space-y-4">
            {mode === "up" && <div><Label htmlFor="account-type">Type de compte</Label><Select value={accountType} onValueChange={setAccountType}><SelectTrigger id="account-type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="enseignant">Enseignant</SelectItem><SelectItem value="eleve">Élève / candidat libre</SelectItem></SelectContent></Select></div>}
            <div><Label htmlFor="email">{mode === "in" ? "Identifiant ou e-mail" : "E-mail"}</Label><Input id="email" name="username" type={mode === "in" ? "text" : "email"} autoCapitalize="none" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div>
              <Label htmlFor="pw">Mot de passe</Label>
              <div className="relative">
                <Input id="pw" name="password" type={showPw ? "text" : "password"} autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
                <button type="button" aria-label={showPw ? "Masquer le mot de passe" : "Voir le mot de passe"} onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading || !ready}>{loading ? "…" : mode === "in" ? "Se connecter" : "S'inscrire"}</Button>
          </form>
          {mode === "in" && (
            <button className="mt-3 w-full text-sm text-muted-foreground underline" onClick={async () => {
              if (!email.includes("@")) { toast.error("Saisissez d'abord votre e-mail."); return; }
              const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
              if (error) toast.error(error.message); else toast.success("E-mail envoyé : suivez le lien pour définir votre mot de passe.");
            }}>Mot de passe oublié ?</button>
          )}
          <Button variant="link" disabled={!ready} className="mt-4 w-full text-sm text-primary" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "Pas de compte ? S'inscrire" : "Déjà inscrit ? Se connecter"}
          </Button>
        </div>
      </main>
    </div>
  );
}
