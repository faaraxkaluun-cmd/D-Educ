import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, WidthType, BorderStyle, type FileChild } from "docx";

const CONTENT_WIDTH = 9638;
const textRuns = (text: string) => text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((part) =>
  part.startsWith("**") ? new TextRun({ text: part.slice(2, -2), bold: true }) : new TextRun(part),
);

export function createLessonPlanDocument(markdown: string): Document {
  const border = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
  const children: FileChild[] = [];
  const lines = markdown.replace(/^```(?:markdown)?\s*|```\s*$/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? "").trimEnd();
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        const cells = (lines[i] ?? "").trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
        if (!cells.every((cell) => /^:?-{2,}:?$/.test(cell))) rows.push(cells);
        i++;
      }
      i--;
      if (!rows.length) continue;
      const count = Math.max(...rows.map((row) => row.length));
      const widths = Array.from({ length: count }, (_, index) => Math.floor(CONTENT_WIDTH / count) + (index < CONTENT_WIDTH % count ? 1 : 0));
      children.push(new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA }, columnWidths: widths,
        rows: rows.map((row, rowIndex) => new TableRow({ children: widths.map((width, columnIndex) => new TableCell({
          width: { size: width, type: WidthType.DXA },
          borders: { top: border, bottom: border, left: border, right: border },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: (row[columnIndex] ?? "").split(/<br\s*\/?>/i).map((text) => new Paragraph({
            children: rowIndex === 0 ? [new TextRun({ text: text.replace(/\*\*/g, ""), bold: true })] : textRuns(text),
          })),
        })) })),
      }), new Paragraph(""));
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)/);
    if (heading) {
      children.push(new Paragraph({
        heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][(heading[1] ?? "#").length - 1] ?? HeadingLevel.HEADING_1,
        children: textRuns(heading[2] ?? ""),
      }));
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.*)/);
    children.push(new Paragraph({ ...(bullet ? { bullet: { level: 0 } } : {}), children: textRuns(bullet?.[1] ?? line) }));
  }
  return new Document({
    styles: {
      default: { document: { run: { font: "Arial", size: 22 } } },
      paragraphStyles: [1, 2, 3].map((level) => ({
        id: `Heading${level}`, name: `Heading ${level}`, basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Arial", bold: true, color: "000000", size: 30 - level * 2 },
        paragraph: { outlineLevel: level - 1, spacing: { before: 180, after: 120 } },
      })),
    },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }],
  });
}

export async function lessonPlanToBlob(markdown: string): Promise<Blob> {
  return Packer.toBlob(createLessonPlanDocument(markdown));
}