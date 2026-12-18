import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FREE_CORRECTIONS, FREE_MONTHLY_LIMIT, PLANS, type PlanId, isPro, monthStart, planAmount } from "@/lib/plans";

export const Route = createFileRoute("/_authenticated/abonnement")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Mon abonnement — DjibEduc" },
      { name: "description", content: "Gérez votre abonnement Pro DjibEduc." },
      { property: "og:title", content: "Mon abonnement — DjibEduc" },
      { property: "og:description", content: "Gérez votre abonnement Pro DjibEduc." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SubscriptionPage,
});

const WHATSAPP_ADMIN = "25377432615";
const WHATSAPP_PAYMENT = "25377587068";

function SubscriptionPage() {
  const qc = useQueryClient();
  const { user } = Route.useRouteContext();
  const [method, setMethod] = useState<"waafi" | "dmoney">("waafi");
  const [plan, setPlan] = useState<PlanId>("enseignant");
  const [phone, setPhone] = useState("");
  const [reference, setReference] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [seats, setSeats] = useState("30");
  const [sending, setSending] = useState(false);
  const [waLink, setWaLink] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["my-sub", user.id],
    queryFn: async () => {
      const uid = user.id;
      const [sub, used, reqs, admin, covered] = await Promise.all([
        supabase.from("subscriptions").select("pro_until,plan").eq("user_id", uid).maybeSingle(),
        supabase.from("resources").select("id", { count: "exact", head: true }).eq("owner_id", uid).gte("created_at", monthStart()),
        supabase.from("payment_requests").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
        supabase.rpc("has_role", { _user_id: uid, _role: "admin" }),
        supabase.rpc("is_covered", { _user: uid }),
      ]);
      return { uid, email: user.email, proUntil: sub.data?.pro_until, plan: sub.data?.plan, used: used.count ?? 0, reqs: reqs.data ?? [], isAdmin: !!admin.data, covered: !!covered.data };
    },
  });

  async function send(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!data) return;
    setSending(true);
    const isSchool = plan === "etablissement";
    const { error } = await supabase.from("payment_requests").insert({
      user_id: data.uid, email: data.email ?? null, method, phone, reference: reference || null, plan,
      school_name: isSchool ? schoolName : null, seats: isSchool ? Number(seats) : null,
    });
    setSending(false);
    if (error) { toast.error(error.message); return; }
    const msg = `Bonjour, je viens de payer mon abonnement DjibEduc.\nFormule : ${PLANS[plan].label}${isSchool ? ` (${schoolName}, ${seats} élèves)` : ""}\nMontant : ${planAmount(plan, Number(seats)).toLocaleString("fr-FR")} FDJ via ${method === "waafi" ? "Waafi" : "D-Money"}\nNuméro : ${phone}\nRéférence : ${reference || "-"}\nCompte : ${data.email ?? ""}\nMerci d'activer mon compte.`;
    setWaLink(`https://wa.me/${WHATSAPP_PAYMENT}?text=${encodeURIComponent(msg)}`);
    toast.success("Demande envoyée. Prévenez-nous sur WhatsApp pour une activation rapide.");
    setPhone(""); setReference("");
    qc.invalidateQueries({ queryKey: ["my-sub"] });
  }

  const pro = isPro(data?.proUntil);
  const amount = planAmount(plan, Number(seats));
  return (
    <div className="min-h-screen bg-background">
      <AppHeader right={data?.isAdmin ? <Link to="/admin" className="text-primary">Admin</Link> : undefined} />
      <main className="mx-auto max-w-2xl space-y-6 px-6 py-10">
        <section className="rounded-2xl border border-border bg-card p-6">
          <h1 className="text-2xl font-bold text-foreground">Mon abonnement</h1>
          {pro ? (
            <p className="mt-2 text-foreground">Formule <b>{PLANS[(data?.plan as PlanId) ?? "enseignant"]?.label ?? "Pro"}</b> active jusqu'au {new Date(data!.proUntil!).toLocaleDateString("fr-FR")}.</p>
          ) : data?.covered ? (
            <p className="mt-2 text-foreground">Vous êtes couvert par l'abonnement de votre <b>établissement</b>.</p>
          ) : (
            <p className="mt-2 text-foreground">Formule <b>Gratuite</b> : {data?.used ?? 0} / {FREE_MONTHLY_LIMIT} ressources ce mois-ci, {FREE_CORRECTIONS} corrections de copies par mois.</p>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold text-foreground">Choisir une formule</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {(Object.keys(PLANS) as PlanId[]).map((p) => (
              <button type="button" key={p} onClick={() => setPlan(p)} className={`rounded-xl border px-3 py-2 text-left text-sm ${plan === p ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>
                <span className="block font-semibold">{PLANS[p].label}</span>{PLANS[p].price} {PLANS[p].unit}
              </button>
            ))}
          </div>
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Envoyez <b className="text-foreground">{amount.toLocaleString("fr-FR")} FDJ</b> par Waafi ou D-Money au <b className="text-foreground">77 58 70 68</b> (numéro de paiement DjibEduc).</li>
            <li>Remplissez le formulaire ci-dessous avec votre numéro et la référence de la transaction.</li>
            <li>Votre compte est activé dès la vérification du paiement.</li>
          </ol>
          <form onSubmit={send} className="mt-5 space-y-4">
            {plan === "etablissement" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div><Label htmlFor="sn">Nom de l'établissement</Label><Input id="sn" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} /></div>
                <div><Label htmlFor="se">Nombre d'élèves</Label><Input id="se" type="number" min={1} required value={seats} onChange={(e) => setSeats(e.target.value)} /></div>
              </div>
            )}
            <div className="flex gap-2">
              {(["waafi", "dmoney"] as const).map((m) => (
                <button type="button" key={m} onClick={() => setMethod(m)} className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium ${method === m ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>
                  {m === "waafi" ? "Waafi" : "D-Money"}
                </button>
              ))}
            </div>
            <div><Label htmlFor="ph">Numéro utilisé pour payer</Label><Input id="ph" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="77 xx xx xx" /></div>
            <div><Label htmlFor="ref">Référence de la transaction</Label><Input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} /></div>
            <Button type="submit" className="w-full" disabled={sending}>J'ai payé — envoyer la demande</Button>
          </form>
          {waLink && (
            <div className="mt-4 rounded-xl border border-primary bg-accent p-4 text-sm text-foreground">
              <p>Demande enregistrée ✅ Envoyez-nous un message WhatsApp (avec la capture du paiement) pour une activation rapide.</p>
              <Button asChild className="mt-3 w-full"><a href={waLink} target="_blank" rel="noopener noreferrer">Notifier sur WhatsApp</a></Button>
            </div>
          )}
          <p className="mt-4 text-center text-xs text-muted-foreground">Assistance WhatsApp : <a className="text-primary" href={`https://wa.me/${WHATSAPP_ADMIN}`} target="_blank" rel="noopener noreferrer">+253 77 43 26 15</a></p>
        </section>

        {!!data?.reqs.length && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground">Mes demandes</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {data.reqs.map((r) => (
                <li key={r.id} className="flex justify-between text-foreground">
                  <span>{new Date(r.created_at).toLocaleDateString("fr-FR")} · {r.method === "waafi" ? "Waafi" : "D-Money"}</span>
                  <span className="text-muted-foreground">{r.status === "pending" ? "En attente" : r.status === "approved" ? "Validée" : "Refusée"}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
