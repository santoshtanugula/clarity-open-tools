/**
 * Writes the clean CV as a PDF, in the browser: A4, one column, real text that can be
 * selected and read by software. The two font files come from this site (Inter, OFL).
 */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { printable, type CvDraft, type DraftLine } from "./draft";

/** Letters the font does not have, such as Devanagari. Word can show them; this PDF cannot. */
export class PdfLettersError extends Error {
  constructor() {
    super(
      "This PDF cannot show some of the letters in your CV. Download the Word file instead, and save it as PDF from there.",
    );
    this.name = "PdfLettersError";
  }
}

export interface PdfFonts {
  regular: ArrayBuffer | Uint8Array;
  semibold: ArrayBuffer | Uint8Array;
}

export async function loadFonts(): Promise<PdfFonts> {
  const load = async (name: string) => {
    const response = await fetch(`/fonts/cv-${name}.ttf`);
    if (!response.ok) throw new Error("font");
    return response.arrayBuffer();
  };
  const [regular, semibold] = await Promise.all([load("regular"), load("semibold")]);
  return { regular, semibold };
}

const A4 = { width: 595.28, height: 841.89 };
const SIDE = 50;
const TOP = 48;
const WIDTH = A4.width - 2 * SIDE;
const INK = rgb(0.1, 0.12, 0.15);
const SOFT = rgb(0.35, 0.38, 0.42);
const RULE = rgb(0.6, 0.63, 0.67);

/** Breaks a text into lines that fit. A single word wider than the line is cut. */
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const fits = (s: string) => font.widthOfTextAtSize(s, size) <= width;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (fits(longer)) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (!fits(line) && line.length > 1) {
      const share = width / font.widthOfTextAtSize(line, size);
      let cut = Math.min(line.length - 1, Math.max(1, Math.floor(line.length * share)));
      while (cut > 1 && !fits(line.slice(0, cut))) cut--;
      lines.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Emoji and pictures of symbols add nothing to a CV and are not in the font. */
const PICTOGRAPH = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;

export async function draftToPdf(
  whole: CvDraft,
  fonts: PdfFonts,
  what = "CV",
): Promise<Uint8Array> {
  const draft = printable(whole);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const plain = { features: { liga: false, calt: false, kern: true } };
  const regular = await pdf.embedFont(fonts.regular, plain);
  const bold = await pdf.embedFont(fonts.semibold, plain);
  if (draft.name) pdf.setTitle(`${draft.name} ${what}`);

  const known = new Set(regular.getCharacterSet());
  const clean = (text: string) => {
    const tidy = text.normalize("NFC").replace(PICTOGRAPH, " ").replace(/\s+/g, " ").trim();
    let out = "";
    for (const ch of tidy) {
      if (known.has(ch.codePointAt(0) ?? 0)) out += ch;
      else if (/[\p{L}\p{N}]/u.test(ch)) throw new PdfLettersError();
    }
    return out;
  };

  let page: PDFPage = pdf.addPage([A4.width, A4.height]);
  let y = A4.height - TOP;
  /** Starts a new page when `height` more points do not fit on this one. */
  const need = (height: number) => {
    if (y - height >= TOP) return;
    page = pdf.addPage([A4.width, A4.height]);
    y = A4.height - TOP;
  };
  const write = (
    raw: string,
    {
      font = regular,
      size = 10,
      leading = 1.42,
      indent = 0,
      bullet = false,
      after = 0,
      color = INK,
      keep = 0,
    } = {},
  ) => {
    const text = clean(raw);
    if (!text) return;
    const step = size * leading;
    wrap(text, font, size, WIDTH - indent).forEach((line, i) => {
      need(step + (i === 0 ? keep : 0));
      y -= step;
      if (bullet && i === 0) page.drawText("•", { x: SIDE + indent - 11, y, size, font, color });
      page.drawText(line, { x: SIDE + indent, y, size, font, color });
    });
    y -= after;
  };
  const line = (l: DraftLine) =>
    l.bullet ? write(l.text, { indent: 14, bullet: true, after: 2 }) : write(l.text, { after: 2 });

  write(draft.name, { font: bold, size: 20, leading: 1.25, after: 2 });
  write(draft.title, { size: 11.5, after: 2 });
  write(draft.contact.filter(Boolean).join("  |  "), { size: 9.5, color: SOFT });

  for (const section of draft.sections) {
    y -= 12;
    // The paragraphs of a letter have no heading, and no rule under it.
    if (section.heading) {
      write(section.heading, { font: bold, size: 12, leading: 1.3, keep: 44 });
      y -= 4;
      page.drawLine({
        start: { x: SIDE, y },
        end: { x: SIDE + WIDTH, y },
        thickness: 0.7,
        color: RULE,
      });
      y -= 3;
    }
    section.lines.forEach(line);
    section.roles.forEach((role, i) => {
      if (i > 0 || section.lines.length) y -= 6;
      const dates = clean(role.dates);
      const datesWidth = regular.widthOfTextAtSize(dates, 9.5);
      const heading = clean(role.heading);
      const room = WIDTH - datesWidth - 14;
      if (dates && bold.widthOfTextAtSize(heading, 10.5) <= room) {
        need(15 + 18);
        page.drawText(dates, {
          x: SIDE + WIDTH - datesWidth,
          y: y - 10.5 * 1.42,
          size: 9.5,
          font: regular,
          color: SOFT,
        });
        write(heading, { font: bold, size: 10.5, after: 2 });
      } else {
        // Too long to share a line: the dates go underneath.
        write(heading, { font: bold, size: 10.5, keep: 30 });
        write(dates, { size: 9.5, color: SOFT, after: 2 });
      }
      role.lines.forEach(line);
    });
  }
  return pdf.save();
}
