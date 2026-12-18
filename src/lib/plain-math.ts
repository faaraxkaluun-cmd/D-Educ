// Converts the simple LaTeX the model sometimes emits into readable plain text for chat bubbles.
const SYMBOLS: Record<string, string> = {
  delta: "δ", Delta: "Δ", alpha: "α", beta: "β", gamma: "γ", lambda: "λ", mu: "µ", pi: "π",
  sigma: "σ", theta: "θ", omega: "ω", times: "×", cdot: "·", div: "÷", leq: "≤", geq: "≥",
  neq: "≠", approx: "≈", rightarrow: "→", to: "→", infty: "∞", pm: "±",
};
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", n: "ⁿ" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "+": "₊", "-": "₋" };
const map = (s: string, t: Record<string, string>, mark: string) =>
  [...s].every((c) => t[c]) ? [...s].map((c) => t[c]).join("") : `${mark}${s}`;

export function plainMath(text: string): string {
  return text
    .replace(/\$\$?([^$]+)\$\$?/g, "$1")
    .replace(/\\(?:text|mathrm|mathbf)\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\([A-Za-z]+)/g, (m, w: string) => SYMBOLS[w] ?? w)
    .replace(/\^\{([^}]*)\}|\^(\S)/g, (_m, a?: string, b?: string) => map(a ?? b ?? "", SUP, "^"))
    .replace(/_\{([^}]*)\}|_(\d)/g, (_m, a?: string, b?: string) => map(a ?? b ?? "", SUB, "_"))
    .replace(/δ\s+(?=[A-Z])/g, "δ");
}
