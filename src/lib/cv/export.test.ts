import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { DEMO_CV } from "./demo";
import { buildDraft, scoredLines } from "./draft";
import { readDocxLayout } from "./docx-layout";
import { draftToDocx } from "./export-docx";
import { draftToPdf, PdfLettersError } from "./export-pdf";
import { parseCv } from "./parse";

const draft = buildDraft(parseCv(DEMO_CV));
const fonts = {
  regular: Uint8Array.from(readFileSync("public/fonts/cv-regular.ttf")),
  semibold: Uint8Array.from(readFileSync("public/fonts/cv-semibold.ttf")),
};

async function pdfText(bytes: Uint8Array) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  let text = "";
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    text += content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
  }
  return { text: text.replace(/\s+/g, " "), pages: pdf.numPages };
}

describe("Word file", () => {
  const xmlOf = (d: typeof draft) =>
    strFromU8(unzipSync(draftToDocx(d))["word/document.xml"] as Uint8Array);

  it("holds every line, with nothing hiring software trips over", () => {
    const xml = xmlOf(draft);
    for (const line of scoredLines(draft)) expect(xml).toContain(line.text);
    expect(xml).toContain("Kavya Raman");
    expect(readDocxLayout(draftToDocx(draft))).toEqual({
      headerText: "",
      textBoxes: 0,
      tables: 0,
      pictures: 0,
    });
  });

  it("escapes symbols and drops characters Word refuses", () => {
    const xml = xmlOf({ ...draft, name: 'A & B <script> "x"\u0007' });
    expect(xml).toContain("A &amp; B &lt;script&gt; &quot;x&quot;<");
  });
});

describe("PDF", () => {
  it("holds every line as text that can be read back, rupee sign included", async () => {
    const { text, pages } = await pdfText(await draftToPdf(draft, fonts));
    expect(pages).toBe(1);
    for (const word of DEMO_CV.match(/[\p{L}\p{N}%₹]+/gu) ?? [])
      expect(text.toLowerCase()).toContain(word.toLowerCase());
  });

  it("runs on to a second page and breaks words that are too long", async () => {
    const line = (i: number) => ({
      id: `l${i}`,
      bullet: true,
      text: `${"x".repeat(200)} item ${i}`,
    });
    const long = {
      ...draft,
      sections: [
        {
          id: "s",
          kind: "other" as const,
          heading: "Notes",
          roles: [],
          lines: Array.from({ length: 40 }, (_, i) => line(i)),
        },
      ],
    };
    const { text, pages } = await pdfText(await draftToPdf(long, fonts));
    expect(pages).toBeGreaterThan(1);
    expect(text).toContain("item 39");
  });

  it("leaves out emoji, and says so when it cannot show the letters", async () => {
    const { text } = await pdfText(await draftToPdf({ ...draft, name: "Kavya 🚀 Raman" }, fonts));
    expect(text).toContain("Kavya Raman");
    await expect(draftToPdf({ ...draft, name: "काव्या" }, fonts)).rejects.toThrow(PdfLettersError);
  });
});
