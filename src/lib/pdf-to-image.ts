// Browser-only: renders the first pages of a PDF into one stacked JPEG data URL,
// so PDFs are sent to the AI as an image (served by the owner's Gemini key).
const MAX_PAGES = 4;

export async function pdfToImage(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: HTMLCanvasElement[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
    const page = await pdf.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(2, 1400 / base.width) });
    const c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height;
    await page.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
    pages.push(c);
  }
  const out = document.createElement("canvas");
  out.width = Math.max(...pages.map((p) => p.width));
  out.height = pages.reduce((s, p) => s + p.height, 0);
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out.width, out.height);
  let y = 0;
  for (const p of pages) { ctx.drawImage(p, 0, y); y += p.height; }
  return out.toDataURL("image/jpeg", 0.8);
}

export const isPdf = (f: File) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

// Extracts the text layer of every page (whole chapter), with page markers.
// Returns "" for scanned PDFs without text, so callers can fall back to images.
export async function pdfToText(file: File, maxChars = 55000): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const tc = await (await pdf.getPage(i)).getTextContent();
    const t = tc.items.map((it: any) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join("").replace(/[ \t]+/g, " ").trim();
    if (t) parts.push(`[Page ${i}]\n${t}`);
  }
  const all = parts.join("\n\n");
  return all.replace(/\[Page \d+\]\s*/g, "").trim().length < 300 ? "" : all.slice(0, maxChars);
}
