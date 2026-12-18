import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarClock, GraduationCap, Loader2, RotateCcw, Users } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BulkAccounts } from "@/components/BulkAccounts";
import {
  addSchoolMember,
  getSchoolDashboard,
  removeSchoolMember,
  requestSchoolRenewal,
} from "@/lib/school.functions";
import { resetPassword } from "@/lib/accounts.functions";
import {
  canRemoveMember,
  countByRole,
  daysLeft,
  freeSeats,
  ROLE_LABEL,
  renewalAmount,
  schoolActive,
  seatPercent,
  usedSeats,
  type SchoolMemberRow,
  type SchoolRow,
} from "@/lib/school";

export const Route = createFileRoute("/_authenticated/etablissement")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Établissement — DjibEduc" },
      { name: "description", content: "Tableau de bord du chef d'établissement : places, enseignants et élèves." },
      { property: "og:title", content: "Établissement — DjibEduc" },
      { property: "og:description", content: "Gérez les accès de votre collège ou lycée : places, enseignants, élèves." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SchoolPage,
});

const TABS = ["Vue générale", "Enseignants", "Élèves"] as const;
type Tab = (typeof TABS)[number];
const WHATSAPP = "25377121928";

function SchoolPage() {
  const qc = useQueryClient();
  const { user } = Route.useRouteContext();
  const [tab, setTab] = useState<Tab>("Vue générale");
  const [schoolId, setSchoolId] = useState<string | undefined>(undefined);
  const fetchDashboard = useServerFn(getSchoolDashboard);

  const { data, isPending } = useQuery({
    queryKey: ["school-dashboard", user.id, schoolId ?? ""],
    queryFn: () => fetchDashboard({ data: schoolId ? { schoolId } : {} }),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["school-dashboard"] });

  if (isPending) return <Shell><p className="text-muted-foreground">Chargement…</p></Shell>;
  if (!data) return <Shell><NoAccess /></Shell>;

  const { school, schools, members } = data;
  const teachers = members.filter((m) => m.role === "enseignant");
  const pupils = members.filter((m) => m.role === "eleve");

  return (
    <Shell>
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>{t}</Button>
        ))}
        {schools.length > 1 && (
          <select
            className="ml-auto rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
            value={school.school_id}
            onChange={(e) => setSchoolId(e.target.value)}
          >
            {schools.map((s) => <option key={s.school_id} value={s.school_id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {tab === "Vue générale" && <Overview school={school} members={members} />}
      {tab === "Enseignants" && (
        <MembersTab
          school={school} members={teachers} me={user.id} role="enseignant" onChange={refresh}
          title="Enseignants de l'établissement"
        />
      )}
      {tab === "Élèves" && (
        <MembersTab
          school={school} members={pupils} me={user.id} role="eleve" onChange={refresh}
          title="Élèves de l'établissement"
        />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="mb-6 flex items-center gap-2 text-2xl font-bold text-foreground">
          <GraduationCap className="h-6 w-6 text-primary" /> Tableau de bord de l'établissement
        </h1>
        {children}
      </main>
    </div>
  );
}

function NoAccess() {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <p className="font-semibold text-foreground">Aucun accès établissement</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Ce tableau de bord est réservé au chef d'établissement d'un collège ou lycée inscrit sur DjibEduc.
        Demandez à l'administrateur de vous rattacher comme directeur de votre établissement.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/tarifs" className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Voir les formules
        </Link>
        <Link to="/eleve" className="inline-flex items-center rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground">
          Retour à mon espace
        </Link>
      </div>
    </div>
  );
}

function Overview({ school, members }: { school: SchoolRow; members: SchoolMemberRow[] }) {
  const active = schoolActive(school.active_until);
  const left = daysLeft(school.active_until);
  const used = usedSeats(members);
  const free = freeSeats(school, members);
  const counts = countByRole(members);
  const pct = seatPercent(school, members);

  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold text-foreground">{school.name}{school.city ? ` · ${school.city}` : ""}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {active
                ? <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    <CalendarClock className="h-3.5 w-3.5" /> Active jusqu'au {new Date(school.active_until!).toLocaleDateString("fr-FR")} · {left} jour(s) restants
                  </span>
                : <span className="inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                    Abonnement expiré
                  </span>}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Places payées</p>
            <p className="text-2xl font-bold text-foreground">{used} / {school.seats}</p>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full ${pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-icon-amber" : "bg-primary"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ["Élèves", counts.eleve],
            ["Enseignants", counts.enseignant],
            ["Places libres", free],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl border border-border bg-background p-4">
              <p className="text-sm text-muted-foreground">{k}</p>
              <p className="mt-1 text-xl font-bold text-foreground">{v}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Le compte du directeur n'occupe pas de place payée. Tout élève ou enseignant rattaché à un
          établissement actif bénéficie de l'accès Pro sans surcoût individuel.
        </p>
      </div>

      <RenewalForm school={school} />
    </div>
  );
}

function RenewalForm({ school }: { school: SchoolRow }) {
  const [seats, setSeats] = useState(String(school.seats));
  const [method, setMethod] = useState<"waafi" | "d-money">("waafi");
  const [phone, setPhone] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = useServerFn(requestSchoolRenewal);

  const n = Math.max(1, Number(seats) || 1);
  const amount = renewalAmount(n);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (phone.trim().length < 6) { toast.error("Indiquez le numéro qui a payé (Waafi ou D-Money)."); return; }
    setBusy(true);
    try {
      await ask({
        data: {
          schoolId: school.school_id,
          seats: n,
          method,
          phone: phone.trim(),
          ...(reference.trim() ? { reference: reference.trim() } : {}),
        },
      });
      toast.success("Demande transmise à l'équipe DjibEduc");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  const message = `Bonjour DjibEduc, je demande le renouvellement de l'établissement ${school.name} pour ${n} place(s) soit ${amount.toLocaleString("fr-FR")} FDJ. Paiement ${method === "waafi" ? "Waafi" : "D-Money"} depuis le ${phone}${reference.trim() ? ` · réf. ${reference.trim()}` : ""}.`;

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5">
      <p className="font-semibold text-foreground">Demander un renouvellement ou des places supplémentaires</p>
      <p className="mt-1 text-sm text-muted-foreground">
        La demande est transmise à l'équipe DjibEduc, qui active l'établissement après vérification du paiement.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        <label className="text-sm text-muted-foreground">
          Places
          <Input type="number" min={1} value={seats} onChange={(e) => setSeats(e.target.value)} className="mt-1" />
        </label>
        <label className="text-sm text-muted-foreground">
          Moyen de paiement
          <select
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground"
            value={method}
            onChange={(e) => setMethod(e.target.value as "waafi" | "d-money")}
          >
            <option value="waafi">Waafi</option>
            <option value="d-money">D-Money</option>
          </select>
        </label>
        <label className="text-sm text-muted-foreground">
          Numéro payeur
          <Input className="mt-1" placeholder="77 12 19 28" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label className="text-sm text-muted-foreground">
          Référence (facultatif)
          <Input className="mt-1" placeholder="Code transaction" value={reference} onChange={(e) => setReference(e.target.value)} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />} Envoyer la demande
        </Button>
        <span className="text-sm text-muted-foreground">
          Montant estimé : <span className="font-semibold text-foreground">{amount.toLocaleString("fr-FR")} FDJ</span>
        </span>
        <button
          type="button"
          onClick={() => window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`, "_blank")}
          className="text-sm font-medium text-primary hover:underline"
        >
          Prévenir l'équipe sur WhatsApp
        </button>
      </div>
    </form>
  );
}

function MembersTab({
  school, members, me, role, onChange, title,
}: {
  school: SchoolRow;
  members: SchoolMemberRow[];
  me: string;
  role: "eleve" | "enseignant";
  onChange: () => void;
  title: string;
}) {
  const [email, setEmail] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<{ username: string; password: string } | null>(null);
  const add = useServerFn(addSchoolMember);
  const remove = useServerFn(removeSchoolMember);
  const resetFn = useServerFn(resetPassword);
  const qc = useQueryClient();

  const list = members.filter((m) => m.display_name.toLowerCase().includes(q.toLowerCase()) || m.email.toLowerCase().includes(q.toLowerCase()));
  const free = freeSeats(school, members);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (free <= 0) { toast.error("Toutes les places payées sont occupées."); return; }
    setBusy(true);
    try {
      await add({ data: { schoolId: school.school_id, email: email.trim(), role } });
      toast.success("Membre rattaché");
      setEmail("");
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rattachement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(uid: string) {
    try {
      await remove({ data: { schoolId: school.school_id, userId: uid } });
      toast.success("Membre retiré — la place est libérée");
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Retrait impossible.");
    }
  }

  async function onReset(uid: string) {
    try {
      const r = await resetFn({ data: { userId: uid, schoolId: school.school_id } });
      setReset(r);
      toast.success("Nouveau mot de passe généré");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Réinitialisation impossible.");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {members.length} membre(s) · {free} place(s) payée(s) encore libre(s)
        </p>
        <form onSubmit={onAdd} className="mt-3 flex flex-wrap gap-2">
          <Input
            className="min-w-56 flex-1" type="email" required placeholder="E-mail du compte existant"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" disabled={busy || free <= 0}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Rattacher
          </Button>
        </form>
      </div>

      <Input className="max-w-sm" placeholder="Rechercher un nom ou un e-mail" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm text-foreground">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="p-3">Nom</th><th className="p-3">Identifiant</th><th className="p-3">Rattaché le</th><th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">Aucun membre pour l'instant.</td></tr>}
            {list.map((m) => {
              const removable = canRemoveMember(school, m, me);
              return (
                <tr key={m.user_id} className="border-t border-border">
                  <td className="p-3">{m.display_name}<span className="ml-2 text-xs text-muted-foreground">{ROLE_LABEL[m.role] ?? m.role}</span></td>
                  <td className="p-3 font-mono text-xs">{m.email.split("@")[0]}</td>
                  <td className="p-3">{new Date(m.joined_at).toLocaleDateString("fr-FR")}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => onReset(m.user_id)}>
                        <RotateCcw className="h-3.5 w-3.5" /> Mot de passe
                      </Button>
                      {removable && (
                        <Button size="sm" variant="ghost" onClick={() => onRemove(m.user_id)}>Retirer</Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {reset && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm font-medium text-foreground">Nouveaux identifiants à remettre à l'intéressé(e)</p>
          <p className="mt-1 font-mono text-sm text-foreground">{reset.username} · {reset.password}</p>
          <p className="mt-1 text-xs text-muted-foreground">Ce mot de passe ne sera plus affiché ensuite.</p>
        </div>
      )}

      <BulkAccounts key={`${role}-${school.school_id}`} role={role} schoolId={school.school_id} onDone={onChange} />
    </div>
  );
}
