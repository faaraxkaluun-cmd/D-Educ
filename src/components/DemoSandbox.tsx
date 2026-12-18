import { useState } from "react";
import { Link } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, Loader2, ArrowRight } from "lucide-react";
import { generateDemo } from "@/lib/demo.functions";
import { DEMO_EXAMPLES, DEMO_TOPIC_MAX, DEMO_TYPES, type DemoType } from "@/lib/demo";

export function DemoSandbox() {
  const [topic, setTopic] = useState<string>(DEMO_EXAMPLES[0] ?? "");
  const [type, setType] = useState<DemoType>("qcm");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true); setError(""); setResult("");
    try {
      const r = await generateDemo({ data: { topic, type } });
      setResult(r.markdown);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inattendue");
    } finally { setLoading(false); }
  }

  return (
    <section id="demo" className="pb-20">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Essayez maintenant, sans inscription</h2>
          <p className="mt-2 text-muted-foreground">Choisissez un sujet et laissez l'IA préparer votre ressource en quelques secondes.</p>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          {DEMO_EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => setTopic(ex)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${topic === ex ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-accent"}`}>
              {ex}
            </button>
          ))}
        </div>
        <input value={topic} maxLength={DEMO_TOPIC_MAX} onChange={(e) => setTopic(e.target.value)}
          placeholder="Ou écrivez votre propre sujet…"
          className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground" />
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <select value={type} onChange={(e) => setType(e.target.value as DemoType)}
            className="rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground">
            {Object.entries(DEMO_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button type="button" onClick={run} disabled={loading || topic.trim().length < 3}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Génération en cours…" : "Générer gratuitement"}
          </button>
        </div>
        {error && <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {result && (
          <>
            <div className="md-content mt-6 rounded-xl border border-border bg-background p-5 text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{result}</ReactMarkdown>
            </div>
            <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-xl bg-accent p-5 sm:flex-row">
              <p className="text-sm font-medium text-foreground">Sauvegardez ce devoir, créez vos classes et corrigez les copies de vos élèves.</p>
              <Link to="/auth" className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
                Créer mon compte gratuit <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
