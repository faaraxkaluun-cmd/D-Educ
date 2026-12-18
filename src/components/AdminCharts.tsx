import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { adminAudience } from "@/lib/admin-stats.functions";
import { isPro, planAmount } from "@/lib/plans";

const COLORS = ["var(--primary)", "var(--chart-2, #16a34a)", "var(--destructive)", "var(--chart-4, #f59e0b)"];

type U = { pro_until: string | null; plan: string | null; created_at: string };
type R = { status: string; method: string; plan: string; seats: number | null; created_at: string };

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-xl border border-border bg-card p-5"><h3 className="mb-3 font-semibold text-foreground">{title}</h3>{children}</div>;
}

export function AdminCharts({ users, reqs }: { users: U[]; reqs: R[] }) {
  const fetchAudience = useServerFn(adminAudience);
  const { data: a } = useQuery({ queryKey: ["admin-audience"], queryFn: () => fetchAudience() });
  const total = a ? a.enseignants + a.eleves + a.candidats : 0;
  const pie = a ? [
    { name: "Enseignants", value: a.enseignants },
    { name: "Élèves (classe)", value: a.eleves },
    { name: "Candidats libres", value: a.candidats },
  ] : [];
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);

  const plans = [
    { name: "Gratuit", value: users.filter((u) => !isPro(u.pro_until)).length },
    { name: "Pro Ens.", value: users.filter((u) => isPro(u.pro_until) && u.plan !== "eleve").length },
    { name: "Élève", value: users.filter((u) => isPro(u.pro_until) && u.plan === "eleve").length },
  ];
  const pay = (["waafi", "dmoney"] as const).map((m) => {
    const l = reqs.filter((r) => (m === "waafi" ? r.method === "waafi" : r.method !== "waafi"));
    return { name: m === "waafi" ? "Waafi" : "D-Money", Validés: l.filter((r) => r.status === "approved").length, "En attente": l.filter((r) => r.status === "pending").length, Refusés: l.filter((r) => r.status === "rejected").length };
  });
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i);
    const key = d.toISOString().slice(0, 7);
    return {
      name: d.toLocaleDateString("fr-FR", { month: "short" }),
      Inscriptions: users.filter((u) => u.created_at.startsWith(key)).length,
      Revenus: reqs.filter((r) => r.status === "approved" && r.created_at.startsWith(key)).reduce((s, r) => s + planAmount(r.plan, r.seats), 0),
    };
  });

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <Card title="Répartition des comptes">
        {!a ? <p className="text-sm text-muted-foreground">Chargement…</p> : (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3} label={({ value }) => `${pct(value as number)}%`}>
                  {pie.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
              {pie.map((p, i) => (
                <div key={p.name}><span className="mx-auto mb-1 block h-2 w-8 rounded-full" style={{ background: COLORS[i] }} /><p className="text-xl font-bold text-foreground">{pct(p.value)}%</p><p className="text-muted-foreground">{p.name} ({p.value})</p></div>
              ))}
            </div>
          </>
        )}
      </Card>
      <Card title="Formules actives">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={plans}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip />
            <Bar dataKey="value" name="Comptes" radius={[6, 6, 0, 0]}>{plans.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Paiements par moyen">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={pay}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Legend />
            <Bar dataKey="Validés" stackId="a" fill={COLORS[1]} /><Bar dataKey="En attente" stackId="a" fill={COLORS[3]} /><Bar dataKey="Refusés" stackId="a" fill={COLORS[2]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="6 derniers mois">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={months}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="name" /><YAxis yAxisId="l" allowDecimals={false} /><YAxis yAxisId="r" orientation="right" /><Tooltip /><Legend />
            <Bar yAxisId="l" dataKey="Inscriptions" fill={COLORS[0]} radius={[4, 4, 0, 0]} /><Bar yAxisId="r" dataKey="Revenus" name="Revenus (FDJ)" fill={COLORS[1]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
