// Every AI call uses the owner's own Google Gemini keys. Lovable AI credits are
// NEVER used (owner rule): without a Gemini key, AI features stop with a message.
// Optional GEMINI_API_KEY_2.._6 are backup keys, tried on quota (429) or saturation (5xx).
// Call only from server handlers (reads process.env).
export function aiTarget(_legacyModel?: string, _opts: { allowGoogle?: boolean } = {}) {
  const all = ["GEMINI_API_KEY", "GEMINI_API_KEY_2", "GEMINI_API_KEY_3", "GEMINI_API_KEY_4", "GEMINI_API_KEY_5", "GEMINI_API_KEY_6"]
    .map((n) => process.env[n])
    .filter((k): k is string => !!k);
  // Start on a random key so traffic is spread instead of always draining key 1.
  const start = all.length ? Math.floor(Math.random() * all.length) : 0;
  const keys = [...all.slice(start), ...all.slice(0, start)];
  const key = keys[0];
  if (!key) throw new Error("L'IA n'est pas configurée (clé Gemini manquante).");
  return {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    key,
    backups: keys.slice(1),
    model: "gemini-3.5-flash",
    google: true,
  };
}

type Target = { url: string; key: string; backups?: string[] };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function withKey(init: RequestInit, key: string): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${key}`);
  return { ...init, headers };
}

// One retry layer for all features, including backup keys and models (not nested
// queues). Keep the main model; only fall back on transient Google failures.
// Lite models have separate availability and quotas: reach them before another
// full Flash model when the primary model is exhausted. Keep the primary intact.
const MODEL_CASCADE = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3.5-flash"];

function withModel(init: RequestInit, model: string): RequestInit | null {
  if (typeof init.body !== "string") return null;
  try {
    const body = JSON.parse(init.body);
    if (!String(body.model ?? "").startsWith("gemini")) return null;
    return { ...init, body: JSON.stringify({ ...body, model }) };
  } catch { return null; }
}

export async function aiFetch(t: Target, init: RequestInit): Promise<Response> {
  // The same validated model spends less time on hidden reasoning. Preserve
  // explicit per-feature effort, output budgets, tools, prompts and signals.
  if (typeof init.body === "string") {
    try {
      const body = JSON.parse(init.body);
      if (String(body.model ?? "").startsWith("gemini") && body.reasoning_effort === undefined) {
        init = { ...init, body: JSON.stringify({ ...body, reasoning_effort: "low" }) };
      }
    } catch { /* Non-JSON requests keep their original body. */ }
  }
  // Every untried (key, model) pair is tried immediately: each key has its own
  // quota per model, so a 429/503 on one pair says little about the others.
  const keys = [t.key, ...(t.backups ?? [])];
  const current = (() => { try { return String(JSON.parse(String(init.body)).model ?? ""); } catch { return ""; } })();
  const models = current.startsWith("gemini") ? [current, ...MODEL_CASCADE.filter((m) => m !== current)] : [null];
  const pairs: Array<[string, string | null]> = [];
  for (const m of models) for (const k of keys) pairs.push([k, m]);
  pairs.shift();
  let res = await fetch(t.url, init);
  let waited = 0;
  while (res.status === 429 || res.status >= 500) {
    const next = pairs.shift();
    if (next) {
      await res.body?.cancel();
      init = withKey(init, next[0]);
      if (next[1]) init = withModel(init, next[1]) ?? init;
      res = await fetch(t.url, init);
      continue;
    }
    if (waited >= 2) return res;
    const header = res.headers.get("retry-after");
    const seconds = header === null ? NaN : Number(header);
    const retryAfter = Number.isFinite(seconds) ? seconds * 1000 : header ? Date.parse(header) - Date.now() : NaN;
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 1000 * 2 ** waited + Math.floor(Math.random() * 500);
    if (wait > 8000) return res;
    await res.body?.cancel();
    await sleep(wait);
    waited++;
    res = await fetch(t.url, init);
  }
  return res;
}
