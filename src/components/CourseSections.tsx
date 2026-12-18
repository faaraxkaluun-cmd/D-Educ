import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { AlertTriangle, Brain, ClipboardList, Footprints, Lightbulb, PenLine, Pin, Star, Target, Trophy, type LucideIcon } from "lucide-react";
import { mdFigureComponents } from "@/components/MdFigures";
import { useId } from "react";
import { Button } from "@/components/ui/button";

type Kind = "intro" | "axe" | "exercice" | "retenir" | "carte" | "enonce" | "regle" | "resolution" | "redaction" | "piege" | "bilan";
const STYLE: Record<Kind, { icon: LucideIcon; cls: string }> = {
  intro: { icon: Lightbulb, cls: "course-intro" },
  axe: { icon: Pin, cls: "course-axe" },
  exercice: { icon: Target, cls: "course-exercice" },
  retenir: { icon: Star, cls: "course-retenir" },
  carte: { icon: Brain, cls: "course-carte" },
  enonce: { icon: ClipboardList, cls: "hw-enonce" },
  regle: { icon: Lightbulb, cls: "hw-regle" },
  resolution: { icon: Footprints, cls: "hw-resolution" },
  redaction: { icon: PenLine, cls: "hw-redaction" },
  piege: { icon: AlertTriangle, cls: "hw-piege" },
  bilan: { icon: Trophy, cls: "hw-bilan" },
};

export function sectionKind(title: string): Kind {
  const t = title.toLowerCase();
  if (t.includes("objectif") || t.includes("évaluation")) return "exercice";
  if (t.includes("prérequis") || t.includes("définitions")) return "regle";
  if (t.includes("roc")) return "redaction";
  if (t.includes("schémas explicatifs")) return "carte";
  if (t.includes("synthèse") || t.includes("conclusion") || t.includes("réponses justifiées")) return "redaction";
  if (t.includes("présentation") || t.includes("exploitation")) return "enonce";
  if (t.includes("saisie")) return "regle";
  if (t.includes("interprétation") || t.includes("développement")) return "resolution";
  if (t.includes("énoncé")) return "enonce";
  if (t.includes("règle du cours")) return "regle";
  if (t.includes("résolution")) return "resolution";
  if (t.includes("rédaction modèle")) return "redaction";
  if (t.includes("piège")) return "piege";
  if (t.includes("schéma-bilan")) return "retenir";
  if (t.includes("bilan")) return "bilan";
  if (t.includes("introduction") || t.includes("problématique")) return "intro";
  if (t.includes("exercice") || t.includes("application")) return "exercice";
  if (t.includes("retenir")) return "retenir";
  if (t.includes("carte mentale")) return "carte";
  return "axe";
}

const Md = ({ children }: { children: string }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={mdFigureComponents}>{children}</ReactMarkdown>
);

export function CourseSections({ content, navigation = false }: { content: string; navigation?: boolean }) {
  const prefix = useId();
  const parts = content.split(/^## +/m);
  const head = parts.shift() ?? "";
  if (!parts.length) return <div className="md-content mt-6 overflow-x-auto"><Md>{content}</Md></div>;
  return (
    <div className="mt-6 space-y-5">
      {navigation && <nav aria-label="Parties du cours" className="flex flex-wrap gap-2 print:hidden">
        {parts.map((p, i) => <Button key={i} variant="outline" size="sm" className="h-auto max-w-full whitespace-normal text-left" onClick={() => document.getElementById(`${prefix}-${i}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" })}>{p.split("\n")[0]?.trim()}</Button>)}
      </nav>}
      {head.replace(/^# .*$/m, "").trim() && <div className="md-content"><Md>{head.replace(/^# .*$/m, "")}</Md></div>}
      {parts.map((p, i) => {
        const nl = p.indexOf("\n");
        const title = (nl < 0 ? p : p.slice(0, nl)).trim();
        const body = nl < 0 ? "" : p.slice(nl + 1);
        const { icon: Icon, cls } = STYLE[sectionKind(title)];
        return (
          <section key={i} id={`${prefix}-${i}`} className={`course-card scroll-mt-24 ${cls}`}>
            <h2 className="flex items-center gap-2 text-lg font-bold"><span className="course-icon"><Icon className="h-5 w-5" /></span>{title}</h2>
            <div className="md-content mt-2 overflow-x-auto"><Md>{body}</Md></div>
          </section>
        );
      })}
    </div>
  );
}
