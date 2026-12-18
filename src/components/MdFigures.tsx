import { useState } from "react";
import type { Components } from "react-markdown";

/** Renders ```svg blocks as images. Using <img> means any script inside the SVG never runs. */
function SvgFigure({ svg }: { svg: string }) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
  const [big, setBig] = useState(false);
  return (
    <>
    {big && (
      <div role="dialog" aria-label="Document agrandi" onClick={() => setBig(false)} className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/80 p-3">
        <img src={src} alt="Document agrandi" className="max-h-full max-w-full rounded-lg bg-card" />
      </div>
    )}
    <figure className="my-4 flex flex-col items-center rounded-lg border border-border bg-card p-3">
      <button type="button" onClick={() => setBig(true)} title="Agrandir" className="w-full cursor-zoom-in">
        <img src={src} alt="Document : schéma ou graphique" className="h-auto max-h-[420px] w-full object-contain" />
      </button>
      <figcaption className="mt-2 text-center text-xs">
        <a href={src} download="document-djibeduc.svg" className="font-medium text-primary underline">Télécharger le document</a>
      </figcaption>
    </figure>
    </>
  );
}

export const mdFigureComponents: Components = {
  code({ className, children, ...props }) {
    const text = String(children ?? "");
    if (/language-svg/.test(className ?? "") || (/^\s*<svg[\s>]/.test(text) && /<\/svg>\s*$/.test(text))) {
      return <SvgFigure svg={text} />;
    }
    return <code className={className} {...props}>{children}</code>;
  },
};
