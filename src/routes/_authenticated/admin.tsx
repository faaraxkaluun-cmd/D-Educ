import { createFileRoute, redirect, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BulkAccounts } from "@/components/BulkAccounts";
import { MissionAdmin } from "@/components/missions/MissionAdmin";
import { ArenaAdmin } from "@/components/StudentArena";
import { AdminCharts } from "@/components/AdminCharts";
import { useServerFn } from "@tanstack/react-start";
import { adminUsage } from "@/lib/admin-usage.functions";
import { PLANS, type PlanId, extendPro, isPro, monthStart, planAmount } from "@/lib/plans";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  beforeLoad: ({ context }) => {
    if (context.user.user_metadata?.["role"] === "eleve") throw redirect({ to: "/eleve" });
  },
  head: () => ({
    meta: [
      { title: "Administration — DjibEduc" },
      { name: "description", content: "Gestion commerciale : écoles, utilisateurs et paiements." },
      { property: "og:title", content: "Administration — DjibEduc" },
      { property: "og:description", content: "Gestion commerciale : écoles, utilisateurs et paiements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const TABS = ["Tableau de bord", "Paiements", "Suivi Pro", "Écoles", "Utilisateurs", "Identifiants", "Missions"] as const;
const planLabel = (p?: string | null) => PLANS[(p as PlanId) ?? "enseignant"]?.label ?? p ?? "—";

function notifyWhatsApp(r: { phone: string; plan: string }) {
  const msg = `Bonjour ! 🎉 Votre abonnement ${planLabel(r.plan)} sur DjibEduc a été validé. Votre compte Pro est actif pour 30 jours. Bonne utilisation ! https://www.djiboutiai.app`;
  window.open(`https://wa.me/${r.phone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank");
}

function AdminPage() {
  const qc = useQueryClient();
  const { user } = Route.useRouteContext();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tableau de bord");
  const { data } = useQuery({
    queryKey: ["admin", user.id],
    queryFn: async () => {
      const { data: ok } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (!ok) return null;
      const [reqs, schools, members, users] = await Promise.all([
        supabase.from("payment_requests").select("*").order("created_at", { ascending: false }),
        supabase.from("schools").select("*").order("created_at", { ascending: false }),
        supabase.from("school_members").select("school_id,user_id,role"),
        supabase.rpc("admin_list_users"),
      ]);
      return { reqs: reqs.data ?? [], schools: schools.data ?? [], members: members.data ?? [], users: users.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });

  async function decide(r: { id: string; user_id: string; plan: string }, approve: boolean) {
    if (approve && r.plan !== "etablissement") {
      const { data: sub } = await supabase.from("subscriptions").select("pro_until").eq("user_id", r.user_id).maybeSingle();
      const { error } = await supabase.from("subscriptions").upsert({ user_id: r.user_id, plan: r.plan, pro_until: extendPro(sub?.pro_until), updated_at: new Date().toISOString() });
      if (error) { toast.error(error.message); return; }
    }
    const { error } = await supabase.from("payment_requests").update({ status: approve ? "approved" : "rejected" }).eq("id", r.id);
    if (error) { toast.error(error.message); return; }
    toast.success(approve ? (r.plan === "etablissement" ? "Validée — créez l'école dans l'onglet Écoles" : "Compte activé (30 jours)") : "Demande refusée");
    refresh();
  }

  async function extendUser(uid: string, current: string | null, plan: string | null) {
    const { error } = await supabase.from("subscriptions").upsert({ user_id: uid, plan: plan ?? "enseignant", pro_until: extendPro(current), updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else { toast.success("+30 jours"); refresh(); }
  }
  async function suspendUser(uid: string) {
    const { error } = await supabase.from("subscriptions").update({ pro_until: new Date().toISOString() }).eq("user_id", uid);
    if (error) toast.error(error.message); else { toast.success("Abonnement suspendu"); refresh(); }
  }

  if (data === null) return <Navigate to="/" replace />;
  if (!data) return <Shell><p className="text-muted-foreground">Chargement…</p></Shell>;

  const ms = monthStart();
  const approved = data.reqs.filter((r) => r.status === "approved");
  const revenueMonth = approved.filter((r) => r.created_at >= ms).reduce((s, r) => s + planAmount(r.plan, r.seats), 0);
  const revenueTotal = approved.reduce((s, r) => s + planAmount(r.plan, r.seats), 0);
  const activePro = data.users.filter((u) => isPro(u.pro_until)).length;
  const activeSchools = data.schools.filter((s) => isPro(s.active_until)).length;
  const pending = data.reqs.filter((r) => r.status === "pending").length;

  return (
    <Shell>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>{t}{t === "Paiements" && pending ? ` (${pending})` : ""}</Button>)}
      </div>

      {tab === "Tableau de bord" && <div className="mt-6"><ArenaAdmin /></div>}
      {tab === "Tableau de bord" && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[["Revenus du mois", `${revenueMonth.toLocaleString("fr-FR")} FDJ`], ["Revenus totaux", `${revenueTotal.toLocaleString("fr-FR")} FDJ`], ["Demandes en attente", pending],
            ["Utilisateurs", data.users.length], ["Abonnés Pro actifs", activePro], ["Écoles actives", activeSchools]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{k}</p><p className="mt-1 text-2xl font-bold text-foreground">{v}</p></div>
          ))}
        </div>
      )}
      {tab === "Tableau de bord" && <AdminCharts users={data.users} reqs={data.reqs} />}

      {tab === "Paiements" && (
        <div className="mt-6 space-y-3">
          {data.reqs.length === 0 && <p className="text-muted-foreground">Aucune demande.</p>}
          {data.reqs.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <div className="text-sm text-foreground">
                <p className="font-medium">{r.email} · {planLabel(r.plan)}{r.school_name ? ` · ${r.school_name} (${r.seats} élèves)` : ""} · {planAmount(r.plan, r.seats).toLocaleString("fr-FR")} FDJ</p>
                <p className="text-muted-foreground">{r.method === "waafi" ? "Waafi" : "D-Money"} · {r.phone} · réf. {r.reference || "—"} · {new Date(r.created_at).toLocaleString("fr-FR")}</p>
              </div>
              {r.status === "pending" ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => decide(r, true)}>Valider</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(r, false)}>Refuser</Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{r.status === "approved" ? "Validée" : "Refusée"}</span>
                  {r.status === "approved" && <Button size="sm" variant="outline" onClick={() => notifyWhatsApp(r)}>Notifier sur WhatsApp</Button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "Suivi Pro" && <ProTracking reqs={data.reqs} users={data.users} />}

      {tab === "Écoles" && <Schools schools={data.schools} members={data.members} users={data.users} onChange={refresh} />}

      {tab === "Identifiants" && <Ids schools={data.schools} onDone={refresh} />}
      {tab === "Missions" && <MissionAdmin />}

      {tab === "Utilisateurs" && <Users users={data.users} onExtend={extendUser} onSuspend={suspendUser} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="mb-6 text-2xl font-bold text-foreground">Administration commerciale</h1>
        {children}
      </main>
    </div>
  );
}

type U = { id: string; email: string; pro_until: string | null; plan: string | null; is_admin: boolean; school: string | null; created_at: string };

type R = { id: string; user_id: string; email: string | null; plan: string; seats: number | null; method: string; phone: string; reference: string | null; status: string; created_at: string; school_name: string | null };

function ProTracking({ reqs, users }: { reqs: R[]; users: U[] }) {
  const [filter, setFilter] = useState<"all" | "approved" | "pending" | "rejected">("all");
  const [q, setQ] = useState("");
  const statusLabel: Record<string, string> = { approved: "Payé", pending: "En attente", rejected: "Refusé" };
  const statusClass: Record<string, string> = {
    approved: "bg-primary/10 text-primary",
    pending: "bg-muted text-muted-foreground",
    rejected: "bg-destructive/10 text-destructive",
  };
  const list = reqs
    .filter((r) => filter === "all" || r.status === filter)
    .filter((r) => r.email?.toLowerCase().includes(q.toLowerCase()));
  const total = list.filter((r) => r.status === "approved").reduce((s, r) => s + planAmount(r.plan, r.seats), 0);
  const proUntilOf = (uid: string) => users.find((u) => u.id === uid)?.pro_until ?? null;
  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input className="max-w-xs" placeholder="Rechercher par e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        {(["all", "approved", "pending", "rejected"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {f === "all" ? "Tous" : statusLabel[f]}
          </Button>
        ))}
        <span className="ml-auto text-sm text-muted-foreground">Total encaissé : <span className="font-semibold text-foreground">{total.toLocaleString("fr-FR")} FDJ</span></span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm text-foreground">
          <thead className="text-left text-muted-foreground">
            <tr><th className="p-3">Abonné</th><th className="p-3">Formule</th><th className="p-3">Montant</th><th className="p-3">Date</th><th className="p-3">Statut</th><th className="p-3">Pro jusqu'au</th></tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">Aucun paiement.</td></tr>}
            {list.map((r) => {
              const until = proUntilOf(r.user_id);
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3">{r.email}{r.school_name ? <span className="block text-xs text-muted-foreground">{r.school_name}{r.seats ? ` · ${r.seats} élèves` : ""}</span> : null}</td>
                  <td className="p-3">{planLabel(r.plan)}</td>
                  <td className="p-3 font-medium">{planAmount(r.plan, r.seats).toLocaleString("fr-FR")} FDJ</td>
                  <td className="p-3">{new Date(r.created_at).toLocaleDateString("fr-FR")}</td>
                  <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClass[r.status] ?? ""}`}>{statusLabel[r.status] ?? r.status}</span></td>
                  <td className="p-3">{r.status === "approved" ? (until && isPro(until) ? new Date(until).toLocaleDateString("fr-FR") : "—") : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Users({ users, onExtend, onSuspend }: { users: U[]; onExtend: (id: string, cur: string | null, plan: string | null) => void; onSuspend: (id: string) => void }) {
  const [q, setQ] = useState("");
  const fetchUsage = useServerFn(adminUsage);
  const { data: usage } = useQuery({ queryKey: ["admin-usage"], queryFn: () => fetchUsage() });
  const list = users.filter((u) => u.email?.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mt-6">
      <Input placeholder="Rechercher par e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm text-foreground">
          <thead className="text-left text-muted-foreground"><tr><th className="p-3">E-mail</th><th className="p-3">Profil</th><th className="p-3">Dernière connexion</th><th className="p-3">Ressources</th><th className="p-3">Exercices</th><th className="p-3">Copies</th><th className="p-3">Formule</th><th className="p-3">École</th><th className="p-3"></th></tr></thead>
          <tbody>
            {list.map((u) => { const a = usage?.[u.id]; return (
              <tr key={u.id} className="border-t border-border">
                <td className="p-3">{u.email}{u.is_admin && <span className="ml-2 text-xs text-primary">admin</span>}</td>
                <td className="p-3">{a?.role ?? "…"}</td>
                <td className="p-3">{a?.lastSeen ? new Date(a.lastSeen).toLocaleDateString("fr-FR") : "Jamais"}</td>
                <td className="p-3">{a?.resources ?? 0}</td>
                <td className="p-3">{a?.exercises ?? 0}</td>
                <td className="p-3">{a?.copies ?? 0}</td>
                <td className="p-3">{isPro(u.pro_until) ? `${planLabel(u.plan)} → ${new Date(u.pro_until!).toLocaleDateString("fr-FR")}` : "Gratuit"}</td>
                <td className="p-3">{u.school ?? "—"}</td>
                <td className="flex gap-2 p-3">
                  <Button size="sm" variant="outline" onClick={() => onExtend(u.id, u.pro_until, u.plan)}>+30 j</Button>
                  {isPro(u.pro_until) && <Button size="sm" variant="ghost" onClick={() => onSuspend(u.id)}>Suspendre</Button>}
                </td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type S = { id: string; name: string; city: string | null; contact: string | null; seats: number; active_until: string | null };

function Schools({ schools, members, users, onChange }: { schools: S[]; members: { school_id: string; user_id: string; role: string }[]; users: U[]; onChange: () => void }) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [seats, setSeats] = useState("30");
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const until = new Date(Date.now() + 365 * 86400000).toISOString();
    const { error } = await supabase.from("schools").insert({ name, city: city || null, seats: Number(seats), active_until: until });
    if (error) { toast.error(error.message); return; }
    toast.success("École créée (active 1 an)"); setName(""); setCity(""); onChange();
  }
  return (
    <div className="mt-6 space-y-4">
      <form onSubmit={create} className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-4">
        <Input className="flex-1" required placeholder="Nom de l'école" value={name} onChange={(e) => setName(e.target.value)} />
        <Input className="w-40" placeholder="Ville" value={city} onChange={(e) => setCity(e.target.value)} />
        <Input className="w-28" type="number" min={1} placeholder="Places" value={seats} onChange={(e) => setSeats(e.target.value)} />
        <Button type="submit">Créer l'école</Button>
      </form>
      {schools.map((s) => <SchoolCard key={s.id} s={s} members={members.filter((m) => m.school_id === s.id)} users={users} onChange={onChange} />)}
    </div>
  );
}

function SchoolCard({ s, members, users, onChange }: { s: S; members: { user_id: string; role: string }[]; users: U[]; onChange: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("eleve");
  const emailOf = (id: string) => users.find((u) => u.id === id)?.email ?? id;
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (members.length >= s.seats) { toast.error("Toutes les places sont occupées."); return; }
    const { error } = await supabase.rpc("add_school_member", { _school: s.id, _email: email, _role: role });
    if (error) { toast.error(error.message); return; }
    setEmail(""); onChange();
  }
  async function renew() {
    const base = isPro(s.active_until) ? new Date(s.active_until!).getTime() : Date.now();
    const { error } = await supabase.from("schools").update({ active_until: new Date(base + 365 * 86400000).toISOString() }).eq("id", s.id);
    if (error) toast.error(error.message); else { toast.success("Renouvelée 1 an"); onChange(); }
  }
  async function remove(uid: string) {
    await supabase.from("school_members").delete().eq("school_id", s.id).eq("user_id", uid);
    onChange();
  }
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-foreground">{s.name}{s.city ? ` · ${s.city}` : ""} <span className="text-sm font-normal text-muted-foreground">· {members.length}/{s.seats} places · {isPro(s.active_until) ? `active jusqu'au ${new Date(s.active_until!).toLocaleDateString("fr-FR")}` : "expirée"}</span></p>
        <Button size="sm" variant="outline" onClick={renew}>Renouveler 1 an</Button>
      </div>
      <ul className="mt-2 space-y-1 text-sm text-foreground">
        {members.map((m) => <li key={m.user_id} className="flex justify-between"><span>{emailOf(m.user_id)} <span className="text-muted-foreground">({m.role})</span></span><button className="text-muted-foreground hover:text-destructive" onClick={() => remove(m.user_id)}>Retirer</button></li>)}
      </ul>
      <form onSubmit={add} className="mt-3 flex flex-wrap gap-2">
        <Input className="flex-1" type="email" required placeholder="E-mail du membre" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-md border border-border bg-background px-2 text-sm text-foreground">
          <option value="eleve">Élève</option><option value="enseignant">Enseignant</option><option value="directeur">Directeur</option>
        </select>
        <Button size="sm" type="submit">Ajouter</Button>
      </form>
    </div>
  );
}

function Ids({ schools, onDone }: { schools: S[]; onDone: () => void }) {
  const [role, setRole] = useState<"enseignant" | "eleve" | "directeur">("enseignant");
  const [school, setSchool] = useState("");
  const sel = "rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground";
  return (
    <div className="mt-6 space-y-3">
      <div className="flex flex-wrap gap-2">
        <select className={sel} value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
          <option value="enseignant">Enseignants</option><option value="eleve">Élèves</option><option value="directeur">Établissement (directeur)</option>
        </select>
        <select className={sel} value={school} onChange={(e) => setSchool(e.target.value)}>
          <option value="">Sans école</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <BulkAccounts key={role + school} role={role} schoolId={school || undefined} onDone={onDone} />
    </div>
  );
}
